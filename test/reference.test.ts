import { describe, it } from 'node:test';
import { builtinScenarios } from '../src/scenarios/builtin';
import { buildConnectivity } from '../src/connectivity';
import {
  findGroundNet,
  createGoldenBoardClone,
  getGoldenBoardData,
  getGoldenNetReference,
  compareNetToGolden,
} from '../src/spice/reference';

function assert(cond: unknown, msg = 'Assertion failed'): asserts cond {
  if (!cond) throw new Error(msg);
}

function assertEq<T>(actual: T, expected: T, msg = '') {
  if (actual !== expected) {
    throw new Error(`${msg ? msg + ': ' : ''}expected ${String(expected)}, got ${String(actual)}`);
  }
}

describe('Golden Board Reference & Diagnostic Comparison Engine', async () => {
  const scenarios = await builtinScenarios();
  const esp32Sc = scenarios.find((s) => s.id === 'builtin-esp32-ldo-short')!;
  const ecuSc = scenarios.find((s) => s.id === 'builtin-diesel-ecu')!;
  const firstLightSc = scenarios.find((s) => s.id === 'builtin-first-light')!;

  it('accurately identifies primary ground nets across boards', () => {
    const espConn = buildConnectivity(esp32Sc.board);
    const espGnd = findGroundNet(esp32Sc.board, espConn);
    assert(espGnd >= 0, 'ESP32 board should have a ground net');
    assertEq(espConn.netNames[espGnd], 'GND', 'Ground net name should be GND');

    const ecuConn = buildConnectivity(ecuSc.board);
    const ecuGnd = findGroundNet(ecuSc.board, ecuConn);
    assert(ecuGnd >= 0, 'Diesel ECU board should have a ground net');
    assertEq(ecuConn.netNames[ecuGnd], 'GND', 'Diesel ECU ground net name should be GND');

    const flConn = buildConnectivity(firstLightSc.board);
    const flGnd = findGroundNet(firstLightSc.board, flConn);
    assert(flGnd >= 0, 'First Light board should have a ground net');
    assertEq(flConn.netNames[flGnd], 'GND');
  });

  it('creates clean golden board clone with zero sabotage/fault residue', () => {
    assert(esp32Sc.board.blobs.length > 0, 'Faulted ESP32 board has solder blobs');
    assert(
      esp32Sc.board.components.some((c) => c.state.burnt),
      'Faulted ESP32 board has burnt parts',
    );

    const clean = createGoldenBoardClone(esp32Sc.board);
    assertEq(clean.blobs.length, 0, 'Golden clone should have zero solder blobs');
    assert(
      clean.components.every((c) => !c.state.burnt && c.state.cold.length === 0),
      'Golden clone should have all parts healthy with no cold joints',
    );
  });

  it('precomputes reference diode and ohm readings for golden board', () => {
    const { cleanBoard, cleanConn, refs } = getGoldenBoardData(esp32Sc.board);
    assert(cleanBoard.components.length > 0);
    assert(cleanConn.netNames.length > 0);
    assert(refs.size > 0, 'Should have reference readings for board nets');

    const ref3v3 = refs.get('3V3_SYS');
    assert(ref3v3 !== undefined, 'Should have reference for 3V3_SYS');
    assert(ref3v3.resistanceToGnd.text !== 'OL', '3V3_SYS should have finite resistance to ground');
  });

  it('detects short to ground on faulted board vs golden reference', () => {
    const conn = buildConnectivity(esp32Sc.board);
    const comparison = compareNetToGolden(esp32Sc.board, conn, '3V3_SYS');
    assert(comparison !== null, 'Comparison should be computed');
    assertEq(comparison.status, 'short', 'Faulted 3V3_SYS net should be flagged as short');
    assert(
      comparison.diagnosis.pl.includes('Wykryto zwarcie do masy'),
      'Polish diagnosis should report short to ground',
    );
    assert(
      comparison.diagnosis.en.includes('Short to ground detected'),
      'English diagnosis should report short to ground',
    );
  });

  it('detects nominal match after clearing faults', () => {
    // Clone board and remove blob & burnt fuse
    const repaired = structuredClone(esp32Sc.board);
    repaired.blobs = [];
    const f1 = repaired.components.find((c) => c.ref === 'F1')!;
    f1.state.burnt = false;

    const conn = buildConnectivity(repaired);
    const net3v3 = conn.netNames.indexOf('3V3_SYS');
    const comparison = compareNetToGolden(repaired, conn, net3v3, 3.28);
    assert(comparison !== null);
    assertEq(comparison.status, 'match', 'Repaired 3V3_SYS net should match golden reference');
    assert(comparison.diagnosis.pl.includes('zgodne'), 'Polish diagnosis should confirm match');
  });

  it('properly classifies primary ground net', () => {
    const conn = buildConnectivity(esp32Sc.board);
    const gnd = findGroundNet(esp32Sc.board, conn);
    const comparison = compareNetToGolden(esp32Sc.board, conn, gnd);
    assert(comparison !== null);
    assertEq(comparison.status, 'ground');
  });

  it('clears lifted pads, netBreak, residue, leak, drift, and jumpers in golden clones', () => {
    const dirty = structuredClone(esp32Sc.board);
    dirty.jumpers.push({ id: 'j_tmp', a: [10, 10], b: [20, 20], la: 'F', lb: 'F' });
    const c = dirty.components.find((x) => x.ref === 'R_PWR')!;
    c.state.lifted = [0];
    c.state.netBreak = [1];
    c.state.residue = { amount: 0.9, leaky: true, pads: [0, 1] };
    c.state.leak = { ohms: 25 };
    c.state.drift = 3.5;

    const clean = createGoldenBoardClone(dirty);
    assertEq(clean.jumpers.length, 0, 'Golden clone clears temporary jumpers');
    const cleanPart = clean.components.find((x) => x.ref === 'R_PWR')!;
    assertEq(cleanPart.state.lifted, undefined, 'Golden clone clears lifted pads');
    assertEq(cleanPart.state.netBreak, undefined, 'Golden clone clears netBreak');
    assertEq(cleanPart.state.residue, undefined, 'Golden clone clears liquid residue');
    assertEq(cleanPart.state.leak, undefined, 'Golden clone clears leak');
    assertEq(cleanPart.state.drift, undefined, 'Golden clone clears drift');
  });

  it('computes single-net golden references lazily before full-board sweep', () => {
    const freshBoard = structuredClone(esp32Sc.board);
    const single = getGoldenNetReference(freshBoard, '3V3_SYS');
    assert(single !== undefined, 'Single-net lookup returns 3V3_SYS reference');
    assertEq(single.netName, '3V3_SYS');
    assert(single.resistanceToGnd.text !== 'OL');

    const full = getGoldenBoardData(freshBoard);
    assert(full.refs.size > 1, 'Full data populates remaining board nets on demand');
    assertEq(full.refs.get('3V3_SYS')?.resistanceToGnd.text, single.resistanceToGnd.text);
  });
});

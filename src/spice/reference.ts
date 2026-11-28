import type { Board } from '../types';
import { buildConnectivity, type Conn } from '../connectivity';
import { measureDiodeDmm, measureOhmsDmm, type Reading } from './dmm';

export interface NetReferenceReading {
  netName: string;
  nominalVoltage?: number | null;
  /** Diode mode: Red probe on Net, Black probe on GND */
  diodeForward: Reading;
  /** Diode mode: Red probe on GND, Black probe on Net (standard ESD protection diode reading) */
  diodeReverse: Reading;
  /** Resistance to GND */
  resistanceToGnd: Reading;
}

export type NetHealthStatus = 'match' | 'short' | 'open' | 'drift' | 'ground' | 'unknown';

export interface NetComparison {
  netIndex: number;
  netName: string;
  reference: NetReferenceReading;
  live: {
    diodeForward: Reading;
    diodeReverse: Reading;
    resistanceToGnd: Reading;
    voltage?: number | null;
  };
  status: NetHealthStatus;
  diagnosis: {
    pl: string;
    en: string;
  };
}

/** Finds the primary ground net index on the board. */
export function findGroundNet(board: Board, conn: Conn): number {
  let named = conn.netNames.findIndex((n) => /^GND$/i.test(n));
  if (named >= 0) return named;
  named = conn.netNames.findIndex((n) => /(GND|GROUND|0V|VSS)/i.test(n));
  if (named >= 0) return named;
  for (const c of board.components) {
    if (c.kind === 'battery' && c.state.populated && c.pins['-']) {
      const pi = c.pads.findIndex((_, idx) => idx === 1 || c.pins['-'] === (idx + 1).toString());
      if (pi >= 0) {
        const itemIdx = conn.padItem.get(c)?.[pi];
        if (itemIdx !== undefined) {
          const n = conn.net[itemIdx];
          if (n >= 0) return n;
        }
      }
    }
  }
  return -1;
}

/** Creates a pristine copy of the board with all user/sabotage faults cleared. */
export function createGoldenBoardClone(board: Board): Board {
  const clone: Board = JSON.parse(JSON.stringify(board));
  for (const c of clone.components) {
    c.state.burnt = false;
    c.state.cold = [];
    c.state.reversed = false;
    c.state.populated = true;
    delete c.state.drift;
    delete c.state.leak;
    delete c.state.coldOhms;
    delete c.state.intermittent;
    delete c.state.lifted;
    delete c.state.netBreak;
    delete c.state.residue;
  }
  // Clear short-circuit solder blobs and temporary jumper wires
  clone.blobs = [];
  clone.jumpers = [];
  return clone;
}

interface GoldenCacheEntry {
  cleanBoard: Board;
  cleanConn: Conn;
  cleanGnd: number;
  refs: Map<string, NetReferenceReading>;
  allPopulated: boolean;
}

const goldenCache = new WeakMap<Board, GoldenCacheEntry>();
const liveCache = new WeakMap<Conn, Map<string, { diodeForward: Reading; diodeReverse: Reading; resistanceToGnd: Reading }>>();

function computeNetRef(
  cleanBoard: Board,
  cleanConn: Conn,
  cleanGnd: number,
  cleanNetIdx: number,
  name: string,
): NetReferenceReading {
  return {
    netName: name,
    diodeForward: measureDiodeDmm(cleanBoard, cleanConn, cleanNetIdx, cleanGnd, { seed: `gold-dfwd-${name}` }),
    diodeReverse: measureDiodeDmm(cleanBoard, cleanConn, cleanGnd, cleanNetIdx, { seed: `gold-drev-${name}` }),
    resistanceToGnd: measureOhmsDmm(cleanBoard, cleanConn, cleanNetIdx, cleanGnd, { seed: `gold-r-${name}` }),
  };
}

function getGoldenBoardContext(board: Board): GoldenCacheEntry {
  let cached = goldenCache.get(board);
  if (!cached) {
    const cleanBoard = createGoldenBoardClone(board);
    const cleanConn = buildConnectivity(cleanBoard);
    const cleanGnd = findGroundNet(cleanBoard, cleanConn);
    cached = { cleanBoard, cleanConn, cleanGnd, refs: new Map(), allPopulated: false };
    goldenCache.set(board, cached);
  }
  return cached;
}

/** Lazily computes and caches golden reference readings for a single named net (avoids whole-board solves). */
export function getGoldenNetReference(board: Board, netName: string): NetReferenceReading | undefined {
  const ctx = getGoldenBoardContext(board);
  let ref = ctx.refs.get(netName);
  if (ref || ctx.cleanGnd < 0 || /(GND|GROUND|0V)/i.test(netName)) return ref;
  const cleanNetIdx = ctx.cleanConn.netNames.indexOf(netName);
  if (cleanNetIdx < 0 || cleanNetIdx === ctx.cleanGnd) return undefined;
  ref = computeNetRef(ctx.cleanBoard, ctx.cleanConn, ctx.cleanGnd, cleanNetIdx, netName);
  ctx.refs.set(netName, ref);
  return ref;
}

/** Retrieves or computes golden reference values for all nets on a board (cached per board). */
export function getGoldenBoardData(board: Board): {
  cleanBoard: Board;
  cleanConn: Conn;
  refs: Map<string, NetReferenceReading>;
} {
  const ctx = getGoldenBoardContext(board);
  if (!ctx.allPopulated && ctx.cleanGnd >= 0) {
    for (let i = 0; i < ctx.cleanConn.netNames.length; i++) {
      const name = ctx.cleanConn.netNames[i];
      if (i === ctx.cleanGnd || /(GND|GROUND|0V)/i.test(name) || ctx.refs.has(name)) continue;
      ctx.refs.set(name, computeNetRef(ctx.cleanBoard, ctx.cleanConn, ctx.cleanGnd, i, name));
    }
    ctx.allPopulated = true;
  }
  return { cleanBoard: ctx.cleanBoard, cleanConn: ctx.cleanConn, refs: ctx.refs };
}

/** Compares the live measurements of a given net to the golden reference board.
 * Accepts either a live net index or a reference net name (e.g. '3V3_SYS').
 */
export function compareNetToGolden(
  board: Board,
  conn: Conn,
  target: number | string,
  liveVoltage: number | null = null,
): NetComparison | null {
  const gndNet = findGroundNet(board, conn);
  if (gndNet < 0) return null;

  const { cleanConn } = getGoldenBoardContext(board);

  let netName: string;
  let liveNetIndex: number;

  if (typeof target === 'string') {
    netName = target;
    liveNetIndex = -1;
    const cleanIdx = cleanConn.netNames.indexOf(netName);
    if (cleanIdx >= 0) {
      for (const [comp, padIndices] of cleanConn.padItem.entries()) {
        const liveComp = board.components.find((c) => c.ref === comp.ref);
        if (!liveComp) continue;
        const livePadIdx = conn.padItem.get(liveComp);
        if (!livePadIdx) continue;
        for (let pi = 0; pi < padIndices.length; pi++) {
          const itemIdx = padIndices[pi];
          if (cleanConn.net[itemIdx] === cleanIdx) {
            const liveItemIdx = livePadIdx[pi];
            if (liveItemIdx !== undefined) {
              liveNetIndex = conn.net[liveItemIdx];
              break;
            }
          }
        }
        if (liveNetIndex >= 0) break;
      }
    }
    if (liveNetIndex < 0) {
      liveNetIndex = conn.netNames.indexOf(netName);
    }
  } else {
    liveNetIndex = target;
    if (liveNetIndex < 0 || liveNetIndex >= conn.netNames.length) return null;
    netName = conn.netNames[liveNetIndex];
  }

  // If the target is the legitimate primary ground rail
  if (
    (liveNetIndex === gndNet && /(GND|GROUND|0V)/i.test(netName)) ||
    (typeof target === 'string' && /(GND|GROUND|0V)/i.test(target))
  ) {
    return {
      netIndex: liveNetIndex >= 0 ? liveNetIndex : gndNet,
      netName: 'GND',
      reference: {
        netName: 'GND',
        nominalVoltage: 0,
        diodeForward: { text: '0.000 V', value: 0 },
        diodeReverse: { text: '0.000 V', value: 0 },
        resistanceToGnd: { text: '0.0 Ω', value: 0 },
      },
      live: {
        diodeForward: { text: '0.000 V', value: 0 },
        diodeReverse: { text: '0.000 V', value: 0 },
        resistanceToGnd: { text: '0.0 Ω', value: 0 },
        voltage: 0,
      },
      status: 'ground',
      diagnosis: {
        pl: 'Główna linia masy (GND). Potencjał odniesienia 0 V.',
        en: 'Primary ground rail (GND). 0 V reference potential.',
      },
    };
  }

  // Retrieve golden reference values on demand for just this net
  const ref = getGoldenNetReference(board, netName);
  if (!ref) return null;

  // Check if liveNetIndex is merged into ground on the live board (dead short to ground!)
  const isMergedWithGnd = liveNetIndex === gndNet;

  // Measure live values on the current board (memoised per connectivity snapshot)
  let liveByNet = liveCache.get(conn);
  if (!liveByNet) {
    liveByNet = new Map();
    liveCache.set(conn, liveByNet);
  }
  const cacheKey = `${liveNetIndex}|${netName}`;
  let liveMeas = liveByNet.get(cacheKey);
  if (!liveMeas) {
    liveMeas = {
      diodeReverse: isMergedWithGnd
        ? { text: '0.000 V', value: 0, beep: true }
        : measureDiodeDmm(board, conn, gndNet, liveNetIndex, { seed: `live-drev-${netName}` }),
      diodeForward: isMergedWithGnd
        ? { text: '0.000 V', value: 0, beep: true }
        : measureDiodeDmm(board, conn, liveNetIndex, gndNet, { seed: `live-dfwd-${netName}` }),
      resistanceToGnd: isMergedWithGnd
        ? { text: '0.2 Ω', value: 0.2, beep: true }
        : measureOhmsDmm(board, conn, liveNetIndex, gndNet, { seed: `live-r-${netName}` }),
    };
    liveByNet.set(cacheKey, liveMeas);
  }
  const { diodeReverse: liveDRev, diodeForward: liveDFwd, resistanceToGnd: liveRGnd } = liveMeas;

  // Evaluate health
  let status: NetHealthStatus = 'match';
  let pl = 'Parametry linii zgodne ze sprawnym wzorcem płyty.';
  let en = 'Rail parameters match the golden reference board.';

  const refR = ref.resistanceToGnd.value;
  const liveR = liveRGnd.value;
  const refDRev = ref.diodeReverse.value;
  const liveDRevVal = liveDRev.value;

  const isRefNotGnd = refR === null || refR > 25 || (refDRev !== null && refDRev > 0.15);
  const isLiveDeadShort = isMergedWithGnd || (liveR !== null && liveR < 10);
  const isLiveDiodeShort = isMergedWithGnd || (liveDRevVal !== null && liveDRevVal < 0.05);

  if (isRefNotGnd && (isLiveDeadShort || isLiveDiodeShort)) {
    status = 'short';
    pl = `Wykryto zwarcie do masy! Rezystancja: ${liveRGnd.text} (wzorzec: ${ref.resistanceToGnd.text}), spadek diody: ${liveDRev.text}. Sprawdź kondensatory odsprzęgające i półprzewodniki.`;
    en = `Short to ground detected! Resistance: ${liveRGnd.text} (reference: ${ref.resistanceToGnd.text}), diode drop: ${liveDRev.text}. Check decoupling capacitors and semiconductors.`;
  } else if (
    (refDRev !== null || (refR !== null && refR < 1e6)) &&
    liveDRevVal === null &&
    liveR === null
  ) {
    status = 'open';
    pl = `Przerwa w obwodzie (odczyt OL). Na sprawnej płycie spadek wynosi ${ref.diodeReverse.text}. Sprawdź ciągłość ścieżek i połączenia lutowane.`;
    en = `Open circuit (OL reading). Golden board reference is ${ref.diodeReverse.text}. Check trace continuity and solder joints.`;
  } else if (refR !== null && liveR !== null && Math.abs(liveR - refR) / refR > 0.6 && !isLiveDeadShort) {
    status = 'drift';
    pl = `Odchyłka rezystancji od wzorca (${liveRGnd.text} vs wzorzec ${ref.resistanceToGnd.text}). Możliwa upływność lub uszkodzenie elementu.`;
    en = `Resistance drift detected (${liveRGnd.text} vs reference ${ref.resistanceToGnd.text}). Possible leakage or degraded component.`;
  }

  return {
    netIndex: liveNetIndex,
    netName,
    reference: ref,
    live: {
      diodeForward: liveDFwd,
      diodeReverse: liveDRev,
      resistanceToGnd: liveRGnd,
      voltage: liveVoltage,
    },
    status,
    diagnosis: { pl, en },
  };
}

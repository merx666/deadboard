import type { Board, LedColor, Objective, Scenario, ScenarioMeta } from '../types';
import { buildConnectivity } from '../connectivity';
import { lockFlag, topology } from '../crypto';
import { addBlob, cutTrace, removePart } from '../ops';
import { Builder } from './builder';
import { realisticScenarios } from './realistic';

async function finalize(id: string, meta: ScenarioMeta, b: Board, objectives: Objective[], flag: string, sabotage: (b: Board) => void): Promise<Scenario> {
  const lock = await lockFlag(flag, topology(b, buildConnectivity(b), id));
  sabotage(b);
  return { format: 'pcbfix/1', id, meta, board: b, objectives, lock };
}

const on = (ref: string, sw?: Record<string, boolean>): Objective => ({ type: 'led', ref, on: true, switches: sw });
const off = (ref: string, sw?: Record<string, boolean>): Objective => ({ type: 'led', ref, on: false, switches: sw });

/** Minimal 3-part coin-cell + resistor + LED board used across beginner lessons 2–4. */
function coinLedBoard(color: LedColor, label: string): Builder {
  const k = new Builder(58, 36);
  const bt = k.coin('BT1', 3, [16, 18]);
  const r1 = k.resistor('R1', 100, [38, 26]);
  const d1 = k.led('D1', color, [48, 14]);
  k.track('F', [k.pad(bt, '1'), [4, 30], [32.92, 30], k.pad(r1, '1')], 0.8, '+3V');
  k.track('F', [k.pad(r1, '2'), [49.27, 26], k.pad(d1, '2')], 0.8, 'LED_A');
  k.track('F', [k.pad(d1, '1'), [46.73, 6], [28, 6], k.pad(bt, '2')], 0.8, 'GND');
  k.text([29, 2.5], label, 1.4);
  return k;
}

function firstLight() {
  const k = new Builder(66, 36);
  const bt = k.coin('BT1', 3, [17, 18]);
  k.tactile('SW1', [40, 27]);
  const r1 = k.resistor('R1', 100, [52, 27]);
  const d1 = k.led('D1', 'red', [56, 11]);
  k.track('F', [k.pad(bt, '1'), [5, 32], [36.75, 32], [36.75, 29.25]], 0.8, '+3V');
  k.track('F', [[43.25, 29.25], [46.92, 29.25], k.pad(r1, '1')], 0.8, 'SW_OUT');
  const t3 = k.track('F', [k.pad(r1, '2'), [62, 27], [62, 11], k.pad(d1, '2')], 0.8, 'LED_A');
  k.track('F', [k.pad(d1, '1'), [54.73, 5], [29, 5], k.pad(bt, '2')], 0.8, 'GND');
  k.text([14, 2.2], 'FIRST LIGHT  rev A', 1.4);
  return finalize('builtin-first-light', {
    title: 'First Light',
    author: 'OpenBreadboard',
    difficulty: 1,
    description: 'A tiny flashlight: coin cell, push button, resistor, red LED. Pressing SW1 should light D1 — but nothing happens. Find the fault, repair it, then run the test bench.',
    hints: [
      'Power OFF and use the multimeter (Ω mode) to check continuity from R1 to D1.',
      'Look closely along the long vertical trace on the right edge.',
      'Use the soldering iron on the gap to drop a solder blob across it — or bridge it with a jumper wire.',
    ],
    par: 1,
  }, k.b, [on('D1', { SW1: true }), off('D1', { SW1: false })], 'PCB{f1rst_l1ght_s0ld3r_br1dg3d}',
  (b) => cutTrace(b, b.traces.find((t) => t.id === t3[1])!, [62, 19], 0.9));
}

function tutColdJoint() {
  const k = coinLedBoard('green', 'TUTORIAL 2  COLD JOINT');
  return finalize('builtin-tut-cold-joint', {
    title: 'Cold Joint 101',
    author: 'OpenBreadboard Academy',
    difficulty: 1,
    description: 'Beginner Tutorial 2: Only three parts — coin cell BT1, 100 Ω resistor R1, and green LED D1. Every trace on top is intact, yet no current flows and D1 is dark. Flip the board to inspect how through-hole parts are soldered underneath.',
    hints: [
      'Press F (or click Bottom) to flip the board and inspect the solder joints.',
      'Pad R1.1 on the bottom is dull and grainy — a cold solder joint that never bonded.',
      'Select the Soldering iron (3) and click pad R1.1 on the Bottom side to reflow it.',
    ],
    par: 1,
  }, k.b, [on('D1')], 'PCB{c0ld_j01nt_r3fl0w3d_ok}',
  (b) => { b.components.find((c) => c.ref === 'R1')!.state.cold = [0]; });
}

function tutSolderBridge() {
  const k = coinLedBoard('red', 'TUTORIAL 3  SOLDER BRIDGE');
  return finalize('builtin-tut-solder-bridge', {
    title: 'Solder Bridge 101',
    author: 'OpenBreadboard Academy',
    difficulty: 1,
    description: 'Beginner Tutorial 3: The battery is delivering ~28 mA, yet red LED D1 is completely dark! Learn the difference between an open circuit and a short circuit, and clean up excess solder with Desolder wick.',
    hints: [
      'Look at the Bench supply: ~28 mA is flowing, so electricity is taking a shortcut around D1.',
      'Flip to the Bottom side (F) and look between D1\'s two closely spaced pads.',
      'Use Desolder wick (4) to click and remove the solder blob bridging D1\'s legs.',
    ],
    par: 1,
  }, k.b, [on('D1')], 'PCB{s0ld3r_br1dg3_w1ck3d_cl34n}',
  (b) => { addBlob(b, [48, 14], 'B', 1.05); });
}

function tutPolarity() {
  const k = coinLedBoard('yellow', 'TUTORIAL 4  POLARITY');
  return finalize('builtin-tut-polarity', {
    title: 'One-Way LED',
    author: 'OpenBreadboard Academy',
    difficulty: 1,
    description: 'Beginner Tutorial 4: Resistors work either way round, but diodes and LEDs are one-way valves (Anode + to Cathode K). Use the silkscreen markings and Multimeter Diode mode to spot and fix a reversed LED.',
    hints: [
      'Compare the flat cathode rim of D1 with the white silkscreen K marking.',
      'Turn Power OFF, switch the Multimeter (2) to Diode mode, and probe across D1 both ways.',
      'Use Rotate 180° (5) and click D1 to orient its cathode with the K mark.',
    ],
    par: 1,
  }, k.b, [on('D1')], 'PCB{4n0d3_t0_c4th0d3_fl1pp3d}',
  (b) => { b.components.find((c) => c.ref === 'D1')!.state.reversed = true; });
}

function tutResistor() {
  const k = new Builder(58, 36);
  const j1 = k.header('J1', 5, [8, 18], 0, 'USB 5V');
  const r1 = k.resistor('R1', 150, [29, 26]);
  const d1 = k.led('D1', 'blue', [46, 18]);
  k.track('F', [k.pad(j1, '1'), [14, 16.73], [14, 26], k.pad(r1, '1')], 0.8, '+5V');
  k.track('F', [k.pad(r1, '2'), [47.27, 26], k.pad(d1, '2')], 0.8, 'LED_A');
  k.track('F', [k.pad(d1, '1'), [44.73, 8], [14, 8], [14, 19.27], k.pad(j1, '2')], 0.8, 'GND');
  k.text([29, 2.5], 'TUTORIAL 5  OHMS LAW', 1.4);
  return finalize('builtin-tut-resistor', {
    title: 'Resistor & Ohm\'s Law',
    author: 'OpenBreadboard Academy',
    difficulty: 1,
    description: 'Beginner Tutorial 5: A 5 V USB supply feeds blue LED D1 through resistor R1. The design calls for R1 = 150 Ω (~12 mA), but someone fitted a 100 kΩ resistor from the wrong bin, starving D1 to 0.02 mA.',
    hints: [
      'Select R1 to read its colour bands in the Inspector: brown-black-yellow is 100 kΩ!',
      'By Ohm\'s Law, I = (5 V − 3 V) / 150 Ω ≈ 13 mA is needed to light the blue LED.',
      'In the Inspector (or Parts bin 8), set R1\'s resistance to 150 Ω and click Apply.',
    ],
    par: 1,
  }, k.b, [on('D1')], 'PCB{0hms_l4w_curr3nt_l1m1t3r}',
  (b) => { b.components.find((c) => c.ref === 'R1')!.value = 100000; });
}

function tutDivider() {
  const k = new Builder(58, 36);
  const j1 = k.header('J1', 5, [8, 18], 0, '5V IN');
  const r1 = k.resistor('R1', 10000, [28, 26]);
  const r2 = k.resistor('R2', 10000, [28, 12]);
  const tp1 = k.testpoint('TP1', [46, 19], 'VOUT');
  const tp2 = k.testpoint('TP2', [46, 6], 'GND');
  k.track('F', [k.pad(j1, '1'), [14, 16.73], [14, 26], k.pad(r1, '1')], 0.8, '+5V');
  k.track('F', [k.pad(r1, '2'), [38, 26], [38, 19], k.pad(tp1, '1')], 0.8, 'VOUT');
  k.track('F', [[38, 19], [38, 12], k.pad(r2, '2')], 0.8, 'VOUT');
  k.track('F', [k.pad(j1, '2'), [14, 19.27], [14, 6], k.pad(tp2, '1')], 0.8, 'GND');
  k.track('F', [[22.92, 6], k.pad(r2, '1')], 0.8, 'GND');
  k.text([29, 32.5], 'TUTORIAL 6  2.5V DIVIDER', 1.4);
  return finalize('builtin-tut-divider', {
    title: 'Voltage Divider 101',
    author: 'OpenBreadboard Academy',
    difficulty: 1,
    description: 'Beginner Tutorial 6: Not every circuit lights an LED — many split a supply rail to create a reference voltage on a Test Point (TP1). Learn how two 10 kΩ resistors divide 5.0 V in half to 2.50 V, and populate the missing R2 footprint.',
    hints: [
      'Probe TP1 in V⎓ mode with Power ON: it reads 5.00 V instead of 2.50 V.',
      'Vout = 5 V × R2 / (R1 + R2). Since R2 is unpopulated (missing), nothing pulls VOUT down toward GND.',
      'Select the empty R2 footprint and fit a 10 kΩ resistor (matching R1) to get 2.50 V on TP1.',
    ],
    par: 1,
  }, k.b, [{ type: 'voltage', a: 'TP1', min: 2.3, max: 2.7 }], 'PCB{v0lt4g3_d1v1d3r_h4lf_r41l}',
  (b) => {
    const r = b.components.find((c) => c.ref === 'R2')!;
    removePart(r);
    r.value = 0;
  });
}

function bridgeTroll() {
  const k = new Builder(68, 40);
  const bt = k.coin('BT1', 3, [17, 20]);
  const sw = k.tactile('SW1', [40, 32]);
  const r1 = k.resistor('R1', 100, [52, 26]);
  const r2 = k.resistor('R2', 100, [52, 14]);
  const d1 = k.led('D1', 'red', [40, 26]);
  const d2 = k.led('D2', 'green', [40, 14]);
  k.track('F', [k.pad(bt, '1'), [5, 37], [36.75, 37], [36.75, 34.25]], 0.8, '+3V');
  k.track('F', [[43.25, 34.25], [62, 34.25], [62, 14]], 0.8, 'BUS');
  k.track('F', [[62, 26], k.pad(r1, '2')], 0.8, 'BUS');
  k.track('F', [[62, 14], k.pad(r2, '2')], 0.8, 'BUS');
  k.track('F', [k.pad(r1, '1'), k.pad(d1, '2')], 0.6);
  k.track('F', [k.pad(r2, '1'), k.pad(d2, '2')], 0.6);
  k.track('F', [k.pad(d1, '1'), [33, 26], [33, 14], k.pad(d2, '1')], 0.8, 'GND');
  k.track('F', [k.pad(bt, '2'), [33, 20]], 0.8, 'GND');
  k.text([52, 3], 'BRIDGE TROLL  2xLED', 1.4);
  void sw;
  return finalize('builtin-bridge-troll', {
    title: 'Bridge Troll',
    author: 'OpenBreadboard',
    difficulty: 2,
    description: 'Two indicator LEDs share one button. Hand-soldered in a hurry: D1 stays dark and D2 never lights. There is more than one fault. Hint: the interesting side of a through-hole board is the bottom.',
    hints: [
      'Flip the board (F key or the Flip button) and look at the solder joints.',
      'One joint is dull and grainy — reflow it with the iron.',
      'A blob of solder is shorting the two legs of an LED. Use the desoldering wick.',
    ],
    par: 2,
  }, k.b, [on('D1', { SW1: true }), on('D2', { SW1: true }), off('D1', { SW1: false }), off('D2', { SW1: false })],
  'PCB{tr0ll_br1dg3_w1ck3d_4w4y}',
  (b) => {
    addBlob(b, [40, 14], 'B', 1.05);
    b.components.find((c) => c.ref === 'R1')!.state.cold = [0];
  });
}

function backwardsDay() {
  const k = new Builder(56, 40);
  const j1 = k.header('J1', 5, [6, 20], 0, 'USB 5V');
  const r1 = k.resistor('R1', 330, [24, 10]);
  const d1 = k.led('D1', 'yellow', [40, 10], 180);
  const r2 = k.resistor('R2', 150, [24, 24]);
  const d2 = k.led('D2', 'blue', [40, 24], 180);
  k.track('F', [k.pad(j1, '1'), [12, 18.73], [12, 10], k.pad(r1, '1')], 0.8, '+5V');
  k.track('F', [[12, 18.73], [16, 18.73]], 0.8, '+5V');
  k.via([16, 18.73], '+5V');
  k.track('B', [[16, 18.73], [16, 24], k.pad(r2, '1')], 0.8, '+5V');
  k.track('F', [k.pad(r1, '2'), k.pad(d1, '2')], 0.6);
  const blue = k.track('B', [k.pad(r2, '2'), k.pad(d2, '2')], 0.6, 'BLUE_A');
  k.track('F', [k.pad(d1, '1'), [48, 10], [48, 34]], 0.8, 'GND');
  k.track('F', [k.pad(d2, '1'), [44, 24], [44, 34]], 0.8, 'GND');
  k.track('F', [k.pad(j1, '2'), [6, 34], [48, 34]], 0.8, 'GND');
  k.text([30, 37.5], 'BACKWARDS DAY', 1.4);
  return finalize('builtin-backwards-day', {
    title: 'Backwards Day',
    author: 'OpenBreadboard',
    difficulty: 3,
    description: 'A USB-powered status light with a yellow and a blue LED. The intern assembled it from the wrong reel and was not careful with orientation. Both LEDs must light when 5 V is applied.',
    hints: [
      'Read R1\'s colour bands, or measure it with power off. 330 Ω is what the design calls for.',
      'LEDs conduct one way only. Compare the cathode flat of each LED with the silkscreen mark.',
      'Not every trace lives on top. Flip the board and follow D2\'s anode.',
    ],
    par: 3,
  }, k.b, [on('D1'), on('D2')], 'PCB{p0l4r1ty_m4tt3rs_bl1nk}',
  (b) => {
    b.components.find((c) => c.ref === 'R1')!.value = 47000;
    b.components.find((c) => c.ref === 'D1')!.state.reversed = true;
    cutTrace(b, b.traces.find((t) => t.id === blue[0])!, [34, 24], 0.7);
  });
}

function ghostShort() {
  const k = new Builder(64, 44);
  const j1 = k.header('J1', 5, [6, 22], 0, '5V IN');
  const f1 = k.fuse('F1', 0.5, [18, 12]);
  const r3 = k.resistor('R3', 470, [30, 22], 90);
  const d1 = k.led('D1', 'green', [30, 33], -90);
  const r1 = k.resistor('R1', 10000, [44, 20], 90);
  const r2 = k.resistor('R2', 10000, [44, 33], 90);
  const tp1 = k.testpoint('TP1', [52, 26.5], 'VOUT');
  const tp2 = k.testpoint('TP2', [56, 40], 'GND');
  k.track('F', [k.pad(j1, '1'), [11.65, 20.73], k.pad(f1, '1')], 0.8, '+5V_RAW');
  k.track('F', [k.pad(f1, '2'), [44, 12], k.pad(r1, '1')], 1.0, '+5V');
  k.track('F', [[30, 12], k.pad(r3, '1')], 0.8, '+5V');
  k.track('F', [k.pad(r3, '2'), k.pad(d1, '2')], 0.6);
  k.track('F', [k.pad(r1, '2'), k.pad(r2, '1')], 0.6, 'VOUT');
  k.track('F', [[44, 26.5], k.pad(tp1, '1')], 0.6, 'VOUT');
  k.track('F', [k.pad(j1, '2'), [10, 23.27], [10, 40], k.pad(tp2, '1')], 1.0, 'GND');
  k.track('F', [k.pad(d1, '1'), [30, 40]], 0.8, 'GND');
  k.track('F', [k.pad(r2, '2'), [44, 40]], 0.8, 'GND');
  k.text([36, 2.5], 'GHOST SHORT  5V REF', 1.4);
  return finalize('builtin-ghost-short', {
    title: 'Ghost Short',
    author: 'OpenBreadboard',
    difficulty: 4,
    description: 'A 5 V reference board: power LED D1 plus a divider that must put 2.5 V (±0.2 V) on TP1. It came back from the field dead with a blown fuse and a missing part. Replace the fuse without finding the cause and it will just blow again.',
    hints: [
      'With power OFF, measure between TP2 (GND) and the + pin of J1. Should that be 0 Ω?',
      'Zoom in near J1: a hairline sliver of copper connects two different nets. Cut it with the knife.',
      'Vout = 5 V × R2 / (R1 + R2). R1 is 10 kΩ.',
    ],
    par: 3,
  }, k.b, [on('D1'), { type: 'voltage', a: 'TP1', min: 2.3, max: 2.7 }], 'PCB{gh0st_sl1v3r_exorc1s3d}',
  (b) => {
    b.traces.push({ id: 'sliver', layer: 'F', a: [8.5, 20.6], b: [8.5, 23.4], w: 0.15 });
    b.components.find((c) => c.ref === 'F1')!.state.burnt = true;
    const r = b.components.find((c) => c.ref === 'R2')!;
    removePart(r);
    r.value = 0;
  });
}

function dieselEcu() {
  const k = new Builder(100, 60);
  k.b.color = '#1b3b2b';

  // 1. KL30 Battery Power Terminal Header (5.0V regulated test harness supply)
  const j1 = k.header('J1_BAT', 5.0, [10, 30], 0, 'KL30 5V');

  // 2. Automotive Blade Fuse 1.0A
  const f1 = k.fuse('F1', 1.0, [22, 30], 0);

  // 3. TVS Overvoltage & Reverse Protection Diode (SMBJ14A)
  // Cathode (pad 1) at [22, 10.92] on 5V_PROT, Anode (pad 2) at [22, 21.08] on GND
  const d1 = k.diode('D1_TVS', [22, 16], 90);

  // 4. Reservoir Filter Capacitor (470uF 25V)
  const c1 = k.resistor('C1_RES', 10e6, [34, 16]);

  // 5. Ignition Switch (Terminal 15)
  const swIgn = k.tactile('SW1_IGN', [34, 30]);
  swIgn.state.closed = true;

  // 6. Automotive 5V Logic Stage (TLE4275)
  const uLdo = k.resistor('U1_LDO', 0.05, [48, 30]);
  const rPwr = k.resistor('R1_PWR', 330, [48, 40]);
  const dPwr = k.led('D2_PWR', 'green', [48, 48]);

  // 7. Protected 5V Sensor Rail Tracking Buffer & 10uF Decoupling Capacitor
  const uSens = k.resistor('U2_SENS', 0.5, [62, 30]);
  const rSens = k.resistor('R2_SENS', 330, [62, 40]);
  const dSens = k.led('D3_SENS', 'blue', [62, 48]);
  const cSens = k.resistor('C2_SENS', 10e6, [62, 22]);

  // 8. Analog MAP Sensor Reference Voltage Divider
  const rTop = k.resistor('R3_MAP', 4700, [74, 18]);
  const rBot = k.resistor('R4_MAP', 2200, [74, 30]);

  // Test Points
  const tpBat = k.testpoint('TP_BAT', [10, 42], 'KL30_5V');
  const tpIgn = k.testpoint('TP_IGN', [34, 46], 'KL15_IGN');
  const tp5v = k.testpoint('TP_5V', [48, 16], '5V_VCC');
  const tpSens = k.testpoint('TP_SENS', [62, 16], '5V_SENS');
  const tpMap = k.testpoint('TP_MAP', [74, 42], 'MAP_SIG');
  const tpGnd = k.testpoint('TP_GND', [10, 16], 'GND');

  // Silkscreen text
  k.text([50, 4], 'AUTOMOTIVE POWERTRAIN ECU (EDC DIESEL BENCH)', 1.5);
  k.text([50, 58], 'KL30 BAT 5V · F1 FUSE · KL15 IGN · 5V VCC LOGIC · 5V SENS RAIL · MAP SENSOR', 0.95);
  k.text([10, 22], 'KL30 5V', 0.9);
  k.text([22, 24], '1A BLADE', 0.9);
  k.text([22, 9], 'SMBJ14A TVS', 0.8);
  k.text([34, 9], '470uF 25V', 0.8);
  k.text([34, 37], 'KL15 IGN', 0.9);
  k.text([48, 24], 'TLE4275 5V', 0.9);
  k.text([48, 54], 'ECU PWR', 0.9);
  k.text([62, 37], '5V SENSOR RAIL', 0.8);
  k.text([62, 54], 'SENS 5V', 0.9);
  k.text([62, 25], '10uF SENS CAP', 0.8);
  k.text([74, 11], '4.7k PULLUP', 0.8);
  k.text([74, 37], '2.2k MAP', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [6, 28.73], [6, 42], k.pad(tpBat, '1')], 1.5, '5V_BAT');
  k.track('F', [[6, 28.73], [15.65, 28.73], k.pad(f1, '1')], 1.5, '5V_BAT');

  k.track('F', [k.pad(f1, '2'), [28.35, 27.75], k.pad(swIgn, '1')], 1.5, '5V_PROT');
  k.track('F', [[28.35, 27.75], [28.92, 20], k.pad(c1, '1')], 1.2, '5V_PROT');
  k.track('F', [k.pad(c1, '1'), [22, 16], k.pad(d1, '1')], 1.2, '5V_PROT');

  k.track('F', [k.pad(swIgn, '2'), [37.25, 30], k.pad(uLdo, '1')], 1.2, 'KL15_IGN');
  k.track('F', [k.pad(swIgn, '2'), [34, 27.75], k.pad(tpIgn, '1')], 1.0, 'KL15_IGN');

  k.track('F', [k.pad(uLdo, '2'), [48, 30], k.pad(tp5v, '1')], 1.0, '5V_VCC');
  k.track('F', [k.pad(uLdo, '2'), [53.08, 36], [42.92, 36], k.pad(rPwr, '1')], 0.8, '5V_VCC');
  k.track('F', [k.pad(uLdo, '2'), k.pad(uSens, '1')], 1.0, '5V_VCC');

  k.track('F', [k.pad(rPwr, '2'), [49.27, 40], k.pad(dPwr, '2')], 0.6, 'PWR_LED');

  k.track('F', [k.pad(uSens, '2'), [62, 30], k.pad(tpSens, '1')], 1.0, '5V_SENS');
  k.track('F', [k.pad(uSens, '2'), [67.08, 36], [56.92, 36], k.pad(rSens, '1')], 0.8, '5V_SENS');
  k.track('F', [k.pad(tpSens, '1'), [56.92, 16], k.pad(cSens, '1')], 0.8, '5V_SENS');
  k.track('F', [k.pad(tpSens, '1'), [62, 12], [68.92, 12], k.pad(rTop, '1')], 0.8, '5V_SENS');

  k.track('F', [k.pad(rSens, '2'), [63.27, 40], k.pad(dSens, '2')], 0.6, 'SENS_LED');

  k.track('F', [k.pad(rTop, '2'), [84, 18], [84, 26], [68.92, 26], k.pad(rBot, '1')], 0.6, 'MAP_SIG');
  k.track('F', [[68.92, 26], [68.92, 42], k.pad(tpMap, '1')], 0.6, 'MAP_SIG');

  // Bottom copper routing (GND bus and test tracks)
  k.track('B', [
    k.pad(j1, '2'), [4, 31.27], [4, 6], [10, 6], k.pad(tpGnd, '1')
  ], 1.2, 'GND');
  k.track('B', [[10, 6], [18, 6], [18, 21.08], k.pad(d1, '2')], 1.2, 'GND');
  k.track('B', [[10, 6], [39.08, 6], k.pad(c1, '2')], 1.2, 'GND');
  k.track('B', [[39.08, 6], [67.08, 6], k.pad(cSens, '2')], 1.2, 'GND');
  k.track('B', [[67.08, 6], [88, 6], [88, 30], k.pad(rBot, '2')], 1.2, 'GND');
  k.track('B', [[88, 6], [94, 6], [94, 54], [60.73, 54], k.pad(dSens, '1')], 1.2, 'GND');
  k.track('B', [[60.73, 54], [46.73, 54], k.pad(dPwr, '1')], 1.2, 'GND');

  // Target pads on Back for authentic MLCC short-circuit solder bridge
  k.track('B', [k.pad(cSens, '1'), [60.8, 22]], 0.8, '5V_SENS');
  k.track('B', [k.pad(cSens, '2'), [63.2, 22]], 0.8, 'GND');

  return finalize(
    'builtin-diesel-ecu',
    {
      title: 'Diesel ECU: No 5V Sensor Supply',
      author: 'OpenBreadboard Automotive Lab',
      difficulty: 4,
      description:
        'A Common Rail diesel powertrain ECU (Bosch EDC architecture). Vehicle diagnostics report DTC P0641 / P0651 (Sensor Reference Voltage A/B Circuit Open/Short). The engine cranks but will not start. The 5V logic rail powers the microcontroller, but the protected 5V sensor reference rail feeding the rail pressure and MAP sensors is dead. Find the short, repair the sensor rail, and restore both 5V logic and sensor supplies.',
      hints: [
        'Turn power ON and measure TP_5V (Logic 5V) and TP_SENS (Sensor 5V) with the multimeter in V⎓ mode: TP_5V is alive (~5.0 V), but TP_SENS reads 0.0 V!',
        'Turn power OFF and switch the multimeter to Resistance (Ω) mode. Probe between TP_SENS and TP_GND: it reads ~0 Ω, revealing a short-circuit to ground.',
        'Inspect sensor rail filter capacitor C2_SENS and the solder pads on the bottom layer. Remove the short with desoldering wick, replace damaged parts, and ensure fuse F1 is intact.',
      ],
      par: 3,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_5V', min: 4.80, max: 5.25 },
      { type: 'voltage', a: 'TP_SENS', min: 4.80, max: 5.25 },
      { type: 'led', ref: 'D2_PWR', on: true },
      { type: 'led', ref: 'D3_SENS', on: true },
    ],
    'PCB{d13s3l_3cu_5v_s3ns0r_r41l_r3st0r3d}',
    (b) => {
      b.components.find((c) => c.ref === 'F1')!.state.burnt = true;
      addBlob(b, [62, 22], 'B', 1.6);
      b.components.find((c) => c.ref === 'C2_SENS')!.state.burnt = true;
    },
  );
}

function esp32LdoShort() {
  const k = new Builder(76, 44);
  const j1 = k.header('J1_USB', 5.0, [6, 22], 0, 'USB 5V');
  const f1 = k.fuse('F1', 0.5, [18, 22]);
  const cIn = k.resistor('C1_IN', 10e6, [28, 14]);
  const rLdoTop = k.resistor('R_LDO_TOP', 140, [38, 22]);
  const rLdoBot = k.resistor('R_LDO_BOT', 330, [50, 14]);
  const cOut = k.resistor('C2_OUT', 10e6, [50, 30]);
  const rPwr = k.resistor('R_PWR', 680, [62, 22]);
  const dPwr = k.led('D1_PWR', 'red', [62, 32]);

  const tp5v = k.testpoint('TP_5V', [18, 34], '5V_USB');
  const tp3v3 = k.testpoint('TP_3V3', [50, 22], '3V3_SYS');
  const tpGnd = k.testpoint('TP_GND', [34, 34], 'GND');

  k.text([38, 4], 'ESP32 DEVKIT V1  3.3V POWER TRAIN', 1.4);
  k.text([38, 41], '5V USB · PTC FUSE · AMS1117-3.3 · 10uF MLCC · PWR LED', 0.85);
  k.text([18, 14], 'F1 0.5A', 0.8);
  k.text([38, 14], 'AMS1117', 0.8);
  k.text([50, 38], 'C2 10uF', 0.8);
  k.text([62, 39], 'PWR RED', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [11.65, 20.73], k.pad(f1, '1')], 1.2, '5V_RAW');
  k.track('F', [k.pad(f1, '2'), [24.35, 22], [32.92, 22], k.pad(rLdoTop, '1')], 1.0, '5V_PROT');
  k.track('F', [[24.35, 22], [24.35, 30], [18, 30], k.pad(tp5v, '1')], 0.8, '5V_PROT');
  k.track('F', [[24.35, 22], [24.35, 14], k.pad(cIn, '1')], 0.8, '5V_PROT');

  k.track('F', [k.pad(rLdoTop, '2'), k.pad(tp3v3, '1'), k.pad(rPwr, '1')], 1.0, '3V3_SYS');
  k.track('F', [k.pad(tp3v3, '1'), [44.92, 22], k.pad(rLdoBot, '1')], 0.8, '3V3_SYS');
  k.track('F', [k.pad(tp3v3, '1'), [44.92, 22], k.pad(cOut, '1')], 0.8, '3V3_SYS');
  k.track('F', [k.pad(rPwr, '2'), [67.08, 22], [67.08, 32], k.pad(dPwr, '2')], 0.6, 'LED_ANODE');

  // Bottom GND bus: bypass J1 pad 1 safely via x=2 and run along y=6 and y=38
  k.track('B', [k.pad(j1, '2'), [6, 26], [2, 26], [2, 6], [33.08, 6], k.pad(cIn, '2')], 1.0, 'GND');
  k.track('B', [[33.08, 6], [55.08, 6], k.pad(rLdoBot, '2')], 1.0, 'GND');

  k.track('B', [k.pad(j1, '2'), [6, 38], [34, 38], k.pad(tpGnd, '1')], 1.0, 'GND');
  k.track('B', [[34, 38], [55.08, 38], k.pad(cOut, '2')], 1.0, 'GND');
  k.track('B', [[55.08, 38], [60.73, 38], k.pad(dPwr, '1')], 1.0, 'GND');

  // Fault stubs on Back for authentic MLCC short-circuit solder bridge
  k.track('B', [k.pad(cOut, '1'), [49, 30]], 0.8, '3V3_SYS');
  k.track('B', [k.pad(cOut, '2'), [51, 30]], 0.8, 'GND');

  return finalize(
    'builtin-esp32-ldo-short',
    {
      title: 'ESP32: 3.3V Rail Short Circuit',
      author: 'OpenBreadboard Academy',
      difficulty: 3,
      description:
        'An ESP32 DevKit V1 board powered via 5V USB. The board does not power up, the red power LED D1_PWR remains dark, and the 3.3V system rail is dead (0.0 V). Use the Multimeter in Diode/Ω mode or Golden Board Reference to trace the short, wick away the solder bridge on the 3.3V capacitor C2, replace the blown polyfuse F1, and restore 3.3V system power.',
      hints: [
        'Probe TP_5V (USB 5V) and TP_3V3 (System 3.3V) with the multimeter in V⎓ mode: TP_3V3 reads 0.0 V, and power LED D1_PWR is unlit.',
        'Turn Power OFF and switch the DMM to Ω mode. Probe between TP_3V3 and TP_GND: it reads ~0 Ω, revealing a dead short to ground on the 3.3V rail.',
        'Flip the board (F) to inspect the solder pads of C2_OUT on the bottom layer. Use Desoldering wick (4) to clear the solder bridge, replace blown fuse F1 (0.5 A), and power ON.',
      ],
      par: 2,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_3V3', min: 3.10, max: 3.45 },
      { type: 'led', ref: 'D1_PWR', on: true },
    ],
    'PCB{3sp32_3v3_sh0rt_c4p_f1x3d_ok}',
    (b) => {
      b.components.find((c) => c.ref === 'F1')!.state.burnt = true;
      addBlob(b, [50, 30], 'B', 1.5);
    },
  );
}

function arduinoUnoPolyfuse() {
  const k = new Builder(76, 48);
  const j1 = k.header('J1_USB_B', 5.0, [6, 24], 0, 'USB 5V');
  const f1 = k.fuse('F1_500MA', 0.5, [16, 24]);
  const d1 = k.diode('D1_M7', [30, 24], 180);
  const c1 = k.resistor('C1_47U', 10e6, [44, 14]);
  const tp5v = k.testpoint('TP_5V', [44, 24], '5V_SYS');
  const rPwr = k.resistor('R_PWR', 1000, [56, 24]);
  const ledOn = k.led('LED_ON', 'green', [56, 36]);
  const r3v3Top = k.resistor('R_3V3_TOP', 170, [68, 14]);
  const r3v3Bot = k.resistor('R_3V3_BOT', 330, [68, 30]);
  const tp3v3 = k.testpoint('TP_3V3', [73.08, 22], '3V3_SYS');
  const tpGnd = k.testpoint('TP_GND', [18, 38], 'GND');

  k.text([38, 4], 'ARDUINO UNO R3  POWER DISTRIBUTION', 1.4);
  k.text([38, 45], 'USB TYPE-B · 500mA POLYFUSE · 1N4007 · 5V SYS · 3V3 REG · ON LED', 0.85);
  k.text([16, 16], 'PTC 500mA', 0.8);
  k.text([30, 16], '1N4007', 0.8);
  k.text([56, 16], '1k ON', 0.8);
  k.text([56, 42], 'ON GREEN', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [9.65, 22.73], k.pad(f1, '1')], 1.2, '5V_USB');
  k.track('F', [k.pad(f1, '2'), k.pad(d1, '2')], 1.0, 'FUSED_VBUS');
  k.track('F', [k.pad(d1, '1'), k.pad(tp5v, '1')], 1.0, '5V_SYS');
  k.track('F', [k.pad(tp5v, '1'), [38.92, 24], k.pad(c1, '1')], 0.8, '5V_SYS');
  k.track('F', [k.pad(tp5v, '1'), k.pad(rPwr, '1')], 0.8, '5V_SYS');
  k.track('F', [k.pad(rPwr, '2'), [61.08, 36], k.pad(ledOn, '2')], 0.6, 'LED_ANODE');
  k.track('F', [k.pad(tp5v, '1'), [50.92, 14], k.pad(r3v3Top, '1')], 0.8, '5V_SYS');
  k.track('F', [k.pad(r3v3Top, '2'), k.pad(tp3v3, '1'), k.pad(r3v3Bot, '1')], 0.8, '3V3_SYS');

  // Bottom GND bus: clear of through-hole pads
  k.track('B', [k.pad(j1, '2'), [6, 42], [18, 42], k.pad(tpGnd, '1')], 1.2, 'GND');
  k.track('B', [[18, 42], [54.73, 42], k.pad(ledOn, '1')], 1.0, 'GND');
  k.track('B', [[54.73, 42], [62.92, 42], k.pad(r3v3Bot, '2')], 1.0, 'GND');
  k.track('B', [k.pad(j1, '2'), [6, 28], [2, 28], [2, 6], [49.08, 6], k.pad(c1, '2')], 1.0, 'GND');

  return finalize(
    'builtin-arduino-polyfuse',
    {
      title: 'Arduino Uno: Dead Over USB',
      author: 'OpenBreadboard Academy',
      difficulty: 2,
      description:
        'An Arduino Uno R3 board connected via USB Type-B cable. The green ON power LED is dark, and the 5V and 3.3V rails read 0.0 V. Check continuity from the USB connector through the PTC polyfuse F1 and protection diode D1, reflow the cold joint, replace the blown polyfuse, and restore Arduino power.',
      hints: [
        'Measure voltage at J1_USB_B pin 1 with the DMM in V⎓ mode: 5.0 V is present from the USB cable.',
        'Check voltage before and after polyfuse F1: 5.0 V is present at pin 1, but 0.0 V at pin 2. Turn power OFF and check resistance across F1 (reads OL instead of ~0.2 Ω).',
        'Inspect protection diode D1_M7 on the bottom layer: reflow the dull cold solder joint with the soldering iron (3), replace F1 with a fresh 0.5 A fuse, and power ON.',
      ],
      par: 2,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_5V', min: 4.10, max: 4.60 },
      { type: 'voltage', a: 'TP_3V3', min: 2.70, max: 3.10 },
      { type: 'led', ref: 'LED_ON', on: true },
    ],
    'PCB{4rdu1n0_un0_usb_p0lyfus3_r3st0r3d}',
    (b) => {
      b.components.find((c) => c.ref === 'F1_500MA')!.state.burnt = true;
      b.components.find((c) => c.ref === 'D1_M7')!.state.cold = [0];
    },
  );
}

function laptopPpbusShort() {
  const k = new Builder(86, 50);
  k.b.color = '#111827';

  // Components on main rail Y = 24
  const j1 = k.header('J_USBC', 12.6, [6, 24], 0, 'USB-C 20V');
  const f1 = k.fuse('F7000', 3.0, [18, 24]);
  const rSense = k.resistor('R7020', 0.01, [36, 24]);
  const rTop = k.resistor('R_BUCK_TOP', 300, [52, 24]);
  const rPwr = k.resistor('R_PWR', 390, [68, 24]);
  const dPwr = k.led('D_SYS_OK', 'green', [80, 24]);

  // Components on top row Y = 12
  const cIn = k.resistor('C7001', 10e6, [28, 12]);
  const cPpbus = k.resistor('C7050', 10e6, [44, 12]);
  const rBot = k.resistor('R_BUCK_BOT', 110, [60, 12]);

  // Components on bottom row Y = 34
  const tpGnd = k.testpoint('TP_GND', [18, 34], 'GND');
  const tpPpbus = k.testpoint('TP_PPBUS', [36, 34], 'PPBUS_G3H');
  const tp3v3 = k.testpoint('TP_3V3_S5', [60, 34], '3V3_S5');
  const cOut = k.resistor('C7700', 10e6, [72, 34]);

  k.text([43, 4], 'LAPTOP LOGIC BOARD: PPBUS_G3H POWER ARCHITECTURE', 1.4);
  k.text([43, 47], 'ISL9239 CHARGER · F7000 · R7020 SENSE · C7050 MLCC · 3V3_S5 POWER STAGE', 0.82);
  k.text([18, 17], 'F7000 3A', 0.8);
  k.text([36, 17], 'R7020 10mΩ', 0.8);
  k.text([44, 6], 'C7050 MLCC', 0.8);
  k.text([80, 17], 'SYS OK', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [8, 22.73], [8, 24], k.pad(f1, '1')], 1.5, '12V6_RAW');
  k.track('F', [k.pad(f1, '2'), k.pad(rSense, '1')], 1.5, 'PPBUS_G3H');
  k.track('F', [[24.35, 24], [24.35, 18], [22.92, 18], k.pad(cIn, '1')], 1.0, 'PPBUS_G3H');

  k.track('F', [k.pad(rSense, '2'), k.pad(rTop, '1')], 1.5, 'PPBUS_G3H');
  k.track('F', [[41.08, 24], [41.08, 18], [38.92, 18], k.pad(cPpbus, '1')], 1.0, 'PPBUS_G3H');
  k.track('F', [[41.08, 24], [41.08, 30], [36, 30], k.pad(tpPpbus, '1')], 1.0, 'PPBUS_G3H');

  k.track('F', [k.pad(rTop, '2'), k.pad(rPwr, '1')], 1.2, '3V3_S5');
  k.track('F', [[57.08, 24], [57.08, 18], [54.92, 18], k.pad(rBot, '1')], 1.0, '3V3_S5');
  k.track('F', [[60, 24], k.pad(tp3v3, '1')], 1.0, '3V3_S5');
  k.track('F', [k.pad(tp3v3, '1'), [60, 30], [66.92, 30], k.pad(cOut, '1')], 1.0, '3V3_S5');

  // LED Anode (avoid cathode at [78.73, 24] by routing via Y = 20)
  k.track('F', [k.pad(rPwr, '2'), [75, 24], [75, 20], [81.27, 20], k.pad(dPwr, '2')], 0.6, 'LED_ANODE');

  // Bottom copper GND (safe busses at Y=44 and Y=6)
  k.track('B', [k.pad(j1, '2'), [6, 44], [80, 44]], 1.5, 'GND');
  k.track('B', [k.pad(tpGnd, '1'), [18, 44]], 1.2, 'GND');
  k.track('B', [[18, 44], [18, 6], [70, 6]], 1.2, 'GND');
  k.track('B', [k.pad(cIn, '2'), [33.08, 6]], 1.0, 'GND');
  k.track('B', [k.pad(cPpbus, '2'), [49.08, 6]], 1.0, 'GND');
  k.track('B', [k.pad(rBot, '2'), [65.08, 6]], 1.0, 'GND');
  k.track('B', [k.pad(cOut, '2'), [77.08, 44]], 1.0, 'GND');
  k.track('B', [k.pad(dPwr, '1'), [78.73, 28], [78.73, 44]], 1.0, 'GND');

  // Stubs for MLCC fault on Back
  k.track('B', [k.pad(cPpbus, '1'), [43, 12]], 0.8, 'PPBUS_G3H');
  k.track('B', [k.pad(cPpbus, '2'), [45, 12]], 0.8, 'GND');

  return finalize(
    'builtin-laptop-ppbus-short',
    {
      title: 'MacBook Pro: PPBUS_G3H Short Circuit',
      author: 'OpenBreadboard Logic Lab',
      difficulty: 4,
      description:
        'MacBook Pro logic board A1708 (820-00840) completely dead: draws 5V 0.03A from USB-C amp meter, PPBUS_G3H reads 0.00 V and has 0.2 Ω short to ground. Polyfuse F7000 is open. Locate the cracked MLCC capacitor C7050 heating up on thermal IR, remove the short, replace the blown fuse, and restore 12.6V system power.',
      hints: [
        'Turn Power ON and watch the Thermal IR camera view (or switch to 1V voltage injection): capacitor C7050 glows hot under current!',
        'Turn Power OFF and check resistance from TP_PPBUS to TP_GND with the DMM (0.2 Ω short).',
        'Use Desolder Wick (4) to remove the solder bridge / cracked capacitor under C7050, replace fuse F7000, and power ON.',
      ],
      par: 2,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_PPBUS', min: 12.0, max: 13.2 },
      { type: 'voltage', a: 'TP_3V3_S5', min: 3.10, max: 3.50 },
      { type: 'led', ref: 'D_SYS_OK', on: true },
    ],
    'PCB{ppbus_g3h_cr4ck3d_mlcc_r3pl4c3d}',
    (b) => {
      b.components.find((c) => c.ref === 'F7000')!.state.burnt = true;
      addBlob(b, [44, 12], 'B', 1.6);
      b.components.find((c) => c.ref === 'C7050')!.state.burnt = true;
    },
  );
}

function gpuVcoreShort() {
  const k = new Builder(90, 52);
  k.b.color = '#1f2937';

  // Y = 24 main line
  const j1 = k.header('J_PCIE_8P', 12.0, [6, 24], 0, '12V PCIe');
  const f1 = k.fuse('F_PCIE', 10.0, [18, 24]);
  const qHigh = k.resistor('Q_DRMOS_TOP', 1050, [40, 24]);
  qHigh.rating = 2.0;
  const lPhase = k.resistor('L_VCORE', 0.05, [54, 24]);
  const rLoad = k.resistor('R_GPU_LOAD', 100, [68, 24]);
  const dGpu = k.led('D_GPU_OK', 'blue', [82, 24]);

  // Y = 12 top line
  const cIn = k.resistor('C_PCIE_IN', 10e6, [28, 12]);
  const cCore = k.resistor('C_VCORE_OUT', 10e6, [54, 12]);
  const rLed = k.resistor('R_LED', 1000, [82, 12]);

  // Y = 36 test points
  const tpGnd = k.testpoint('TP_GND', [18, 36], 'GND');
  const tp12v = k.testpoint('TP_12V_PCIE', [28, 36], '12V_PCIE');
  const tpVcore = k.testpoint('TP_VCORE', [68, 36], 'VCORE_1V');

  k.text([45, 4], 'DESKTOP GPU VRM: 12V PCIE HIGH-SIDE DRMOS SHORT', 1.4);
  k.text([45, 48], '8-PIN PCIE · 10A FUSE · DRMOS POWER STAGE · R15 CHOKE · VCORE OUTPUT', 0.82);
  k.text([18, 17], '10A BLADE', 0.8);
  k.text([40, 17], 'DrMOS Q1', 0.8);
  k.text([54, 17], 'R15 CHOKE', 0.8);
  k.text([82, 34], 'GPU OK', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [8, 22.73], [8, 24], k.pad(f1, '1')], 1.8, '12V_RAW');
  k.track('F', [k.pad(f1, '2'), k.pad(qHigh, '1')], 1.8, '12V_PCIE');
  k.track('F', [[24.35, 24], [24.35, 18], [22.92, 18], k.pad(cIn, '1')], 1.2, '12V_PCIE');
  k.track('F', [[24.35, 24], [24.35, 30], [28, 30], k.pad(tp12v, '1')], 1.2, '12V_PCIE');
  // Power Blue LED from 12V_PCIE rail
  k.track('F', [[24.35, 18], [24.35, 8], [76.92, 8], [76.92, 12], k.pad(rLed, '1')], 1.0, '12V_PCIE');

  // PHASE_SW: Q_DRMOS.2 -> L_VCORE.1
  k.track('F', [k.pad(qHigh, '2'), k.pad(lPhase, '1')], 1.8, 'PHASE_SW');

  // VCORE: L_VCORE.2 -> R_GPU_LOAD.1, C_VCORE_OUT.1, TP_VCORE
  k.track('F', [k.pad(lPhase, '2'), k.pad(rLoad, '1')], 1.8, 'VCORE');
  k.track('F', [[59.08, 24], [59.08, 18], [48.92, 18], k.pad(cCore, '1')], 1.2, 'VCORE');
  k.track('F', [[62.92, 24], [62.92, 30], [68, 30], k.pad(tpVcore, '1')], 1.2, 'VCORE');

  // Blue LED drive: R_LED.2 [87.08, 12] -> D_GPU_OK.2 (A) [83.27, 24]
  k.track('F', [k.pad(rLed, '2'), [87.08, 20], [83.27, 20], k.pad(dGpu, '2')], 0.8, 'LED_ANODE');

  // Bottom copper GND (safe busses at Y=46 and Y=6)
  k.track('B', [k.pad(j1, '2'), [6, 46], [84, 46]], 1.8, 'GND');
  k.track('B', [k.pad(tpGnd, '1'), [18, 46]], 1.2, 'GND');
  k.track('B', [[18, 46], [18, 6], [65, 6]], 1.4, 'GND');
  k.track('B', [k.pad(cIn, '2'), [33.08, 6]], 1.2, 'GND');
  k.track('B', [k.pad(cCore, '2'), [59.08, 6]], 1.2, 'GND');
  k.track('B', [k.pad(rLoad, '2'), [73.08, 46]], 1.5, 'GND');
  k.track('B', [k.pad(dGpu, '1'), [80.73, 28], [80.73, 46]], 1.0, 'GND');

  // DrMOS short stubs on Back
  k.track('B', [k.pad(qHigh, '1'), [38, 24]], 1.0, '12V_PCIE');
  k.track('B', [[38, 6], [38, 22]], 1.0, 'GND');

  return finalize(
    'builtin-gpu-vcore-short',
    {
      title: 'GPU Desktop: 12V PCIe High-Side MOSFET Short',
      author: 'OpenBreadboard Hardware Lab',
      difficulty: 4,
      description:
        'GeForce RTX graphics card trips ATX power supply immediately on boot (SCP shutdown). Resistance on the 8-pin 12V PCIe connector is 0.05 Ω to ground. Use Bench OCP or voltage injection to detect the shorted DrMOS power stage Q1 under the Thermal camera, wick the short, replace the fuse, and restore GPU rail operation.',
      hints: [
        'Turn Power ON with Bench OCP (100 mA) or use 1V injection: the shorted power stage Q1 heats up rapidly on Thermal IR view.',
        'With Power OFF, measure from TP_12V_PCIE to TP_GND in Ω mode: it confirms a dead short to ground.',
        'Wick away the short bridge on the DrMOS stage, replace fuse F_PCIE with a fresh fuse, and verify that blue D_GPU_OK lights up.',
      ],
      par: 2,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_12V_PCIE', min: 11.4, max: 12.6 },
      { type: 'voltage', a: 'TP_VCORE', min: 0.90, max: 1.25 },
      { type: 'led', ref: 'D_GPU_OK', on: true },
    ],
    'PCB{gpu_drm0s_vrm_sh0rt_c1rcu1t_s0lv3d}',
    (b) => {
      b.components.find((c) => c.ref === 'F_PCIE')!.state.burnt = true;
      addBlob(b, [38, 23], 'B', 1.6);
      b.components.find((c) => c.ref === 'Q_DRMOS_TOP')!.state.burnt = true;
    },
  );
}

function phoneRecovery() {
  const k = new Builder(80, 48);
  k.b.color = '#1e1b4b';

  // Y = 24 main line
  const j1 = k.header('J_BAT', 3.8, [6, 24], 0, 'BAT 3.8V');
  const f1 = k.fuse('F0500', 2.0, [18, 24]);
  const rSense = k.resistor('R0500_SENSE', 0.01, [36, 24]);
  const rPmic = k.resistor('U_PMIC', 68, [50, 24]);
  const rLed = k.resistor('R_LED_STAT', 150, [64, 24]);
  const dStat = k.led('D_RECOVERY_OK', 'green', [74, 24]);

  // Y = 12 top line
  const cBat = k.resistor('C0501', 100e3, [28, 12]);
  const cMain = k.resistor('C0520', 100e3, [50, 12]);

  // Y = 34 test points
  const tpGnd = k.testpoint('TP_GND', [18, 34], 'GND');
  const tpBat = k.testpoint('TP_BAT_VCC', [28, 34], 'BAT_VCC');
  const tpMain = k.testpoint('TP_VDD_MAIN', [42, 34], 'VDD_MAIN');

  k.text([40, 4], 'SMARTPHONE DATA RECOVERY: VDD_MAIN CORROSION', 1.4);
  k.text([40, 44], 'J_BAT · F0500 · R0500 CURRENT SENSE · PMIC · 1V8 NAND STORAGE RAIL', 0.82);
  k.text([18, 17], 'F0500 2A', 0.8);
  k.text([36, 17], 'R0500 SENSE', 0.8);
  k.text([50, 17], 'PMIC U1', 0.8);
  k.text([74, 17], 'NAND OK', 0.8);

  // Front copper routing
  k.track('F', [k.pad(j1, '1'), [8, 22.73], [8, 24], k.pad(f1, '1')], 1.5, 'VBAT_RAW');
  k.track('F', [k.pad(f1, '2'), k.pad(rSense, '1')], 1.5, 'VBAT_PROT');
  k.track('F', [[24.35, 24], [24.35, 18], [22.92, 18], k.pad(cBat, '1')], 1.0, 'VBAT_PROT');
  k.track('F', [[24.35, 24], [24.35, 30], [28, 30], k.pad(tpBat, '1')], 1.0, 'VBAT_PROT');

  // VDD_MAIN: R_SENSE.2 -> U_PMIC.1 (severable track)
  const mainTrack = k.track('F', [k.pad(rSense, '2'), [42, 24], k.pad(rPmic, '1')], 1.5, 'VDD_MAIN');
  k.track('F', [[42, 24], [42, 18], [44.92, 18], k.pad(cMain, '1')], 1.2, 'VDD_MAIN');
  k.track('F', [[42, 24], [42, 30], k.pad(tpMain, '1')], 1.2, 'VDD_MAIN');

  // 1V8 / LED: U_PMIC.2 -> R_LED_STAT.1
  k.track('F', [k.pad(rPmic, '2'), k.pad(rLed, '1')], 1.0, '1V8_SYS');

  // LED Anode (avoid cathode at [72.73, 24] by routing via Y = 20)
  k.track('F', [k.pad(rLed, '2'), [70.5, 24], [70.5, 20], [75.27, 20], k.pad(dStat, '2')], 0.6, 'LED_ANODE');

  // Bottom copper GND (safe busses at Y=44 and Y=6)
  k.track('B', [k.pad(j1, '2'), [6, 44], [76, 44]], 1.5, 'GND');
  k.track('B', [k.pad(tpGnd, '1'), [18, 44]], 1.2, 'GND');
  k.track('B', [[18, 44], [18, 6], [58, 6]], 1.2, 'GND');
  k.track('B', [k.pad(cBat, '2'), [33.08, 6]], 1.0, 'GND');
  k.track('B', [k.pad(cMain, '2'), [55.08, 6]], 1.0, 'GND');
  k.track('B', [k.pad(dStat, '1'), [72.73, 28], [72.73, 44]], 1.0, 'GND');

  return finalize(
    'builtin-phone-recovery',
    {
      title: 'Smartphone Data Recovery: Corroded VDD_MAIN',
      author: 'OpenBreadboard Mobile Forensics',
      difficulty: 3,
      description:
        'A water-damaged smartphone logic board cannot boot or charge. Family photos and vital records are stored on the encrypted NAND flash. Liquid corrosion severed the main power trace and created a cold joint on battery sense resistor R0500. Restore VDD_MAIN line continuity, reflow the corroded solder joint, and recover client data.',
      hints: [
        'Measure voltage at TP_BAT_VCC: 3.8 V battery voltage is present.',
        'Probe TP_VDD_MAIN: it reads 0.0 V. Check continuity across current sense resistor R0500 on the top copper layer.',
        'Inspect the corroded cut along trace VDD_MAIN and pad R0500. Reflow the joint or bridge the gap with solder / jumper wire (6).',
      ],
      par: 2,
    },
    k.b,
    [
      { type: 'voltage', a: 'TP_BAT_VCC', min: 3.60, max: 4.00 },
      { type: 'voltage', a: 'TP_VDD_MAIN', min: 3.60, max: 4.00 },
      { type: 'led', ref: 'D_RECOVERY_OK', on: true },
    ],
    'PCB{sm4rtph0n3_d4t4_r3c0v3ry_succ3ss}',
    (b) => {
      b.components.find((c) => c.ref === 'R0500_SENSE')!.state.cold = [0];
      cutTrace(b, b.traces.find((t) => t.id === mainTrack[0])!, [42, 24], 0.9);
    },
  );
}

export async function builtinScenarios(): Promise<Scenario[]> {
  const [base, extra] = await Promise.all([
    Promise.all([
      firstLight(),
      tutColdJoint(),
      tutSolderBridge(),
      tutPolarity(),
      tutResistor(),
      tutDivider(),
      bridgeTroll(),
      backwardsDay(),
      ghostShort(),
      dieselEcu(),
      esp32LdoShort(),
      arduinoUnoPolyfuse(),
      laptopPpbusShort(),
      gpuVcoreShort(),
      phoneRecovery(),
    ]),
    realisticScenarios(),
  ]);
  return [...base, ...extra];
}

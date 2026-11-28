// The shipped open-hardware demos (public/demos, built by scripts/build-demos.ts): every board in
// the index loads, carries its attribution and licence, arrives broken, discovers its power tree
// and golden reference signatures, rejects partial fixes, and unlocks the flag once fully repaired.
import { buildConnectivity } from '../src/connectivity';
import { parseScenario } from '../src/io/format';
import { installPart, toggleCold } from '../src/ops';
import { cleanWithIpa } from '../src/residue';
import { discoverPowerTree } from '../src/spice/powertree';
import { compareNetToGolden, findGroundNet } from '../src/spice/reference';
import { verifyScenario } from '../src/verify';

function assert(c: unknown, m: string): asserts c { if (!c) throw new Error(m); }

interface Fs { readFileSync(p: string, enc: 'utf8'): string; existsSync(p: string): boolean }

async function run() {
  const modName = 'node:fs';
  const { readFileSync, existsSync } = (await import(/* @vite-ignore */ modName)) as Fs;
  const index = JSON.parse(readFileSync('public/demos/index.json', 'utf8')) as { id: string; file: string; license: string; credits: string }[];
  assert(index.length >= 2, 'demo index lists the boards');
  for (const d of index) {
    const sc = parseScenario(readFileSync(`public/demos/${d.file}`, 'utf8'));
    assert(sc.id === d.id, `${d.id}: id matches the index`);
    assert(sc.meta.credits && sc.meta.license === d.license && sc.meta.source?.startsWith('https://'), `${d.id}: attribution, licence and source`);
    assert(existsSync(`public/demos/licenses/${d.id}.LICENSE.txt`), `${d.id}: licence text shipped`);
    assert(sc.solver === 'spice-power' && sc.lock, `${d.id}: needs the regulator models and has a flag`);
    assert(sc.board.components.some((c) => c.ref === 'J_BENCH'), `${d.id}: bench supply placed`);
    const conn = buildConnectivity(sc.board);
    assert(findGroundNet(sc.board, conn) >= 0, `${d.id}: GND net resolved`);
    const tree = discoverPowerTree(sc.board, conn);
    assert(tree.sources.length >= 5, `${d.id}: power tree discovers regulators/rails (got ${tree.sources.length})`);
    const res = await verifyScenario(sc, sc.board, 'spice-power');
    assert(!res.allPassed && res.flag === null, `${d.id}: arrives broken`);

    if (sc.id === 'demo-mnt-reform2-mb30') {
      assert(compareNetToGolden(sc.board, conn, '+3V3')?.status === 'short', 'Reform2: +3V3 diagnosed as short');
      assert(compareNetToGolden(sc.board, conn, '+5V')?.status === 'drift', 'Reform2: +5V diagnosed as leakage drift');

      // Partial fix (short cleared, liquid residue still present on C97) must still fail topology lock
      const partial = structuredClone(sc);
      installPart(partial.board.components.find((c) => c.ref === 'C173')!, { value: 22e-6 });
      const partialRes = await verifyScenario(partial, partial.board, 'spice-power');
      assert(partialRes.flag === null, 'Reform2: partial repair must not unlock flag');

      // Full fix: scrub C97 residue with IPA
      const c97 = partial.board.components.find((c) => c.ref === 'C97')!;
      for (let k = 0; k < 6 && c97.state.residue; k++) cleanWithIpa(partial.board, c97.at[0], c97.at[1], 2);
      assert(!c97.state.residue, 'Reform2: IPA scrub clears residue');
      const repairedConn = buildConnectivity(partial.board);
      assert(compareNetToGolden(partial.board, repairedConn, '+3V3')?.status === 'match', 'Reform2: +3V3 matches golden after repair');
      assert(compareNetToGolden(partial.board, repairedConn, '+5V')?.status === 'match', 'Reform2: +5V matches golden after IPA scrub');

      const fullRes = await verifyScenario(partial, partial.board, 'spice-power');
      assert(fullRes.allPassed && fullRes.flag === 'DEAD{r3f0rm_3v3_sh0rt_g0n3}', `Reform2: expected flag, got ${fullRes.flag}`);
    }

    if (sc.id === 'demo-antmicro-jetson-nano-bb') {
      // Partial fix (only U2 replaced, FB1 flex joint still bad) must fail
      const partial = structuredClone(sc);
      installPart(partial.board.components.find((c) => c.ref === 'U2')!, {});
      const partialRes = await verifyScenario(partial, partial.board, 'spice-power');
      assert(partialRes.flag === null, 'Jetson: replacing U2 alone must not unlock flag');

      // Full fix: reflow FB1 cold joint as well
      toggleCold(partial.board.components.find((c) => c.ref === 'FB1')!, 0);
      const fullRes = await verifyScenario(partial, partial.board, 'spice-power');
      assert(fullRes.allPassed && fullRes.flag === 'DEAD{b4s3b0ard_3v3_b4ck}', `Jetson: expected flag, got ${fullRes.flag}`);
    }
  }
  console.log(`DEMOS TESTS PASSED (${index.map((d) => d.id).join(', ')}: attribution, licence, power tree, golden ref, partial & full repair unlock)`);
}

run().catch((e) => { console.error(e); (globalThis as unknown as { process: { exitCode: number } }).process.exitCode = 1; });

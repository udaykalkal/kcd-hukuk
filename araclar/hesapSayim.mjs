// The count of release 2.20 (docs/denetim/plan/2.20.md section 7). Prints one line per feature, "<feature>: n / 74", and exits 1
// when any line is short. The counts come from the real code: a vitest run of src/servis/hesapSayim.test.ts writes them.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const klasor = mkdtempSync(join(tmpdir(), "hesap-sayim-"));
const dosya = join(klasor, "sayim.json");
const r = spawnSync("npx", ["vitest", "run", "src/servis/hesapSayim.test.ts"], { env: { ...process.env, HESAP_SAYIM_CIKTI: dosya }, encoding: "utf8" });
// 20-DS-01 (written exception, lane DS): the result component's loop over all 74 goldens
const cetvel = join(klasor, "cetvel.json");
spawnSync("npx", ["vitest", "run", "src/ui/ds/HesapCetveli.test.tsx"], { env: { ...process.env, HESAP_CETVEL_CIKTI: cetvel }, encoding: "utf8" });
const c = (() => { try { return JSON.parse(readFileSync(cetvel, "utf8")); } catch { return { n: 0, toplam: 74, eksik: ["not run"] }; } })();
console.log(c.eksik.length ? `cetvel-bilesen: ${c.n} / ${c.toplam}  missing: ${c.eksik.join(", ")}` : `cetvel-bilesen: ${c.n} / ${c.toplam}`);

let sayimlar;
try {
  sayimlar = JSON.parse(readFileSync(dosya, "utf8"));
} catch {
  process.stderr.write(`${r.stdout ?? ""}${r.stderr ?? ""}\nThe count could not be made.\n`);
  rmSync(klasor, { recursive: true, force: true });
  process.exit(1);
}
rmSync(klasor, { recursive: true, force: true });

let kisa = c.eksik.length > 0;
for (const s of sayimlar) {
  const ad = s.ozellik;
  if (!s.yapildi) {
    kisa = true;
    console.log(`${ad}: 0 / ${s.toplam} (not built)`);
  } else if (s.eksik.length > 0) {
    kisa = true;
    console.log(`${ad}: ${s.n} / ${s.toplam}  missing: ${s.eksik.join(", ")}`);
  } else console.log(`${ad}: ${s.n} / ${s.toplam}`);
}
process.exit(kisa ? 1 : 0);

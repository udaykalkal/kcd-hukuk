// The count of release 2.20 (docs/denetim/plan/2.20.md section 7). Prints one line per feature, "<feature>: n / 74", and exits 1
// when any line is short. The counts come from the real code: a vitest run of src/alan/hesap/hesapSayim.test.ts writes them.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const klasor = mkdtempSync(join(tmpdir(), "hesap-sayim-"));
const dosya = join(klasor, "sayim.json");
const r = spawnSync("npx", ["vitest", "run", "src/alan/hesap/hesapSayim.test.ts"], { env: { ...process.env, HESAP_SAYIM_CIKTI: dosya }, encoding: "utf8" });
let sayimlar;
try {
  sayimlar = JSON.parse(readFileSync(dosya, "utf8"));
} catch {
  process.stderr.write(`${r.stdout ?? ""}${r.stderr ?? ""}\nThe count could not be made.\n`);
  rmSync(klasor, { recursive: true, force: true });
  process.exit(1);
}
rmSync(klasor, { recursive: true, force: true });

let kisa = false;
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

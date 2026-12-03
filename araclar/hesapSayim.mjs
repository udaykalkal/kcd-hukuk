// The count of release 2.20 (release 2.20; see docs/MIMARI.md §15). Prints one line per feature, "<feature>: n / 74", and exits 1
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

// 20-UB-01 (lane UB): the screens' own count, from a loop that opens all 74 calculators from a file of the made-up office
const yolculuk = join(klasor, "yolculuk.json");
spawnSync("npx", ["vitest", "run", "src/ui/ekranlar/hukuk/HesapDosyaYolculugu.test.tsx"], { env: { ...process.env, HESAP_YOLCULUK_CIKTI: yolculuk }, encoding: "utf8" });
const y = (() => { try { return JSON.parse(readFileSync(yolculuk, "utf8")); } catch { return { n: 0, toplam: 74, eksik: ["not run"] }; } })();

// 20-UB-02 (lane UB): the 74 through the one calculator page, from the golden inputs
const ekran = join(klasor, "ekran.json");
spawnSync("npx", ["vitest", "run", "src/ui/ekranlar/hukuk/HesapCetveliDongusu.test.tsx"], { env: { ...process.env, HESAP_CETVEL_EKRAN_CIKTI: ekran }, encoding: "utf8" });
const e = (() => { try { return JSON.parse(readFileSync(ekran, "utf8")); } catch { return { n: 0, toplam: 74, eksik: ["not run"] }; } })();

let sayimlar;
try {
  sayimlar = JSON.parse(readFileSync(dosya, "utf8"));
} catch {
  process.stderr.write(`${r.stdout ?? ""}${r.stderr ?? ""}\nThe count could not be made.\n`);
  rmSync(klasor, { recursive: true, force: true });
  process.exit(1);
}
rmSync(klasor, { recursive: true, force: true });

let kisa = c.eksik.length > 0 || y.eksik.length > 0 || e.eksik.length > 0;
for (const s of sayimlar) {
  const ad = s.ozellik;
  if (ad === "cetvel") {
    console.log(e.eksik.length ? `cetvel: ${e.n} / ${e.toplam}  missing: ${e.eksik.join(", ")}` : `cetvel: ${e.n} / ${e.toplam}`);
    continue;
  }
  if (ad === "paket") {
    console.log(`paket: ${s.n} / ${s.toplam}${s.eksik.length ? "  missing: " + s.eksik.join(", ") : ""}`);
    console.log(`paket-ekrani: ${y.paket?.n ?? 0} / ${y.paket?.toplam ?? 3}${(y.paket?.eksik ?? []).length ? "  missing: " + y.paket.eksik.join(", ") : ""}`);
    if ((y.paket?.n ?? 0) < 3) kisa = true;
    if (s.eksik.length) kisa = true;
    continue;
  }
  if (ad === "dosya-yolculugu") {
    console.log(y.eksik.length ? `dosya-yolculugu: ${y.n} / ${y.toplam}  missing: ${y.eksik.join(", ")}` : `dosya-yolculugu: ${y.n} / ${y.toplam}`);
    continue;
  }
  if (!s.yapildi) {
    kisa = true;
    console.log(`${ad}: 0 / ${s.toplam} (not built)`);
  } else if (s.eksik.length > 0) {
    kisa = true;
    console.log(`${ad}: ${s.n} / ${s.toplam}  missing: ${s.eksik.join(", ")}`);
  } else console.log(`${ad}: ${s.n} / ${s.toplam}`);
}
process.exit(kisa ? 1 : 0);

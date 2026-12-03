// node --test hizmet/aktarici/satirAdlari.test.mjs
// 20-S-04: the relay's proposals speak the new row keys of contract C-tablo. ASSUMED (lane K's task 20-K-04 was not merged when this
// was written): yearly `<yıl> · <ad>`; dated `<başlangıç> – <bitiş> · <ad>` (a value name after the period, because these tables hold
// several values per period). The two forms live in ONE function (`yeniSatirAdi`) so a change of K's final form is one line.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { YILLIK_TABLOLAR, TARIHLI_TABLOLAR, yeniSatirAdi } from "./resmiOran.mjs";
import { arabuluculukOnerileri, gibTarifeOnerileri } from "./hesapDayanaklari.mjs";

test("20-S-04: the 22 moved tables are named (13 yearly + 2 gelir-vergisi already yearly, 7 dated) and each gives its key form", () => {
  assert.deepEqual([...YILLIK_TABLOLAR].sort(), ["damga-vergisi", "deger-artis-istisna", "gecikme-zammi", "gelir-vergisi", "gelir-vergisi-ucret-disi", "harclar", "icra-harclari", "kdv-oranlari", "sermaye-giderleri", "sinai-mulkiyet-ucretleri", "stopaj-oranlari", "tapu-harci", "trafik-sigorta-limitleri", "veraset-tarifesi"]);
  assert.deepEqual([...TARIHLI_TABLOLAR].sort(), ["aaut", "aaut-dilim", "aaut-maktu", "arabuluculuk", "arabuluculuk-dilim", "gider-avansi", "tanik-ucreti"]);
  for (const t of YILLIK_TABLOLAR) assert.equal(yeniSatirAdi(t, "Değer", "2027-01-01", "2027-12-31"), "2027 · Değer", t);
  for (const t of TARIHLI_TABLOLAR) assert.equal(yeniSatirAdi(t, "Değer", "2027-03-01", "2027-12-31"), "2027-03-01 – 2027-12-31 · Değer", t);
  // 2.22 (R-4): sgk-parametreleri takes both forms: a whole year is the yearly row, a July ceiling is a dated row
  assert.equal(yeniSatirAdi("sgk-parametreleri", "SGK aylık prim tavanı", "2027-01-01", "2027-12-31"), "2027 · SGK aylık prim tavanı");
  assert.equal(yeniSatirAdi("sgk-parametreleri", "SGK aylık prim tavanı", "2027-07-01", "2027-12-31"), "2027-07-01 – 2027-12-31 · SGK aylık prim tavanı");
  assert.equal(yeniSatirAdi("yasal-faiz", "x", "2027-01-01", "2027-12-31"), null, "a table that is not moved keeps its own key");
});

test("20-S-04: the gazette reader of arabuluculuk-dilim proposes dated rows; the income-tax proposals carry their yearly row name", () => {
  const metin = readFileSync(fileURLToPath(new URL("./ornekler/rg-arabuluculuk.txt", import.meta.url)), "utf8").split("\n").slice(1).join("\n");
  const r = arabuluculukOnerileri(metin, "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-3.htm", 2026);
  assert.deepEqual(r.map((x) => x.satir.a), [
    "2026-01-01 – 2026-12-31 · Anlaşma halinde asgari ücret",
    "2026-01-01 – 2026-12-31 · Anlaşma halinde asgari ücret · ticari ve ortaklığın giderilmesi",
  ]);
  const tarife = `2027 Yılı Gelir Vergisi Tarifesi
Ücret gelirleri
190.000 TL'ye kadar %15
400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20
1.500.000 TL'nin 400.000 TL'si için 70.500 TL, fazlası %27
5.300.000 TL'nin 1.500.000 TL'si için 400.500 TL, fazlası %35
5.300.000 TL'den fazlası %40
Ücret dışı gelirler
190.000 TL'ye kadar %15
400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20
1.000.000 TL'nin 400.000 TL'si için 70.500 TL, fazlası %27
5.300.000 TL'nin 1.000.000 TL'si için 232.500 TL, fazlası %35
5.300.000 TL'den fazlası %40`;
  const g = gibTarifeOnerileri({ tablo: "gib-tarife-2027", hata: false, surum: "s", adres: "https://cdn.gib.gov.tr", metin: tarife });
  assert.ok(g.length > 0, "the fixture of the existing test reads");
  for (const x of g) assert.equal(x.satir, `2027 · ${x.alan}`);
});

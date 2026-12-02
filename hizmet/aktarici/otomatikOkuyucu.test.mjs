// node --test hizmet/aktarici/otomatikOkuyucu.test.mjs
// 20-S-02: the readers that already exist (kıdem tavanı, arabuluculuk, bilirkişi) run inside the daily check, each on its REAL saved
// fixture (hizmet/aktarici/ornekler/). A reader proposes only what it read literally; a changed layout proposes nothing; the ids carry
// no year, so a later year needs no code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { kur } from "./oranSahte.mjs";
import { DAYANAKLAR, adresiEksikKaynaklar } from "./hesapDayanaklari.mjs";

const govde = (ad) => readFileSync(fileURLToPath(new URL(`./ornekler/${ad}`, import.meta.url)), "utf8").split("\n").slice(1).join("\n");
const ARB = "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-3.htm";
const BIL = "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-4.htm";
const KIDEM = DAYANAKLAR.find((d) => d.tablo === "belge-kidem").adres;
const CP1254 = { "ş": 0xfe, "Ş": 0xde, "ğ": 0xf0, "Ğ": 0xd0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "Ü": 0xdc, "ö": 0xf6, "Ö": 0xd6, "ç": 0xe7, "Ç": 0xc7, "’": 0x92, "–": 0x96, "î": 0xee };
const sayfa = (metin) => Buffer.from([...`<html><body>${metin.split("\n").filter(Boolean).map((s) => `<p>${s.replaceAll("&", "&amp;")}</p>`).join("\n")}</body></html>`].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP1254[c] ?? 63))));
const pdf = (metin) => Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n"),
  deflateSync(Buffer.from("BT\n" + metin.split("\n").map((x) => "<" + Buffer.from(x, "utf16le").swap16().toString("hex") + "> Tj\n").join("") + "ET\n", "latin1")), Buffer.from("\nendstream\nendobj\n%%EOF")]);

/** The three real fixtures behind their real addresses; `degis` replaces one page. */
const kaynaklar = (degis = {}) => async (adres) => {
  if (adres in degis) return degis[adres]();
  if (adres === ARB) return new Response(sayfa(govde("rg-arabuluculuk.txt")), { status: 200 });
  if (adres === BIL) return new Response(sayfa(govde("rg-bilirkisi.txt")), { status: 200 });
  if (adres === KIDEM) return new Response(pdf(govde("csgb-kidem-tavani.txt")), { status: 200, headers: { "content-type": "application/pdf" } });
  return new Response("", { status: 404 });
};
const kontrol = async (getir, saat) => {
  const k = kur(getir);
  if (saat) k.saat.an = saat;
  const a = k.yeni();
  return { k, a, durum: (await a("otomatik-kontrol", "sahip")).govde };
};
const ozet = (adaylar) => adaylar.map((x) => [x.kaynak, x.tablo, x.satir.b]);

test("20-S-02: the three readers run in the daily check on their real fixtures; each candidate quotes the page and names its address", async () => {
  const { durum } = await kontrol(kaynaklar());
  assert.deepEqual(ozet(durum.adaylar.filter((x) => x.kaynak !== "belge-kidem")), [
    ["belge-bilirkisi", "bilirkisi", 5900],
    ["belge-arabuluculuk", "arabuluculuk-dilim", 9000],
    ["belge-arabuluculuk", "arabuluculuk-dilim", 13000],
  ]);
  const kidem = durum.adaylar.filter((x) => x.kaynak === "belge-kidem");
  assert.ok(kidem.length >= 1 && kidem.every((x) => x.tablo === "kidem-tavani"), "the severance ceiling rows of the real list");
  for (const x of durum.adaylar) {
    assert.ok(x.kaynakMetni.length > 10 && /^https:\/\/(www\.)?(resmigazete|csgb)\.gov\.tr\//.test(x.kaynakAdresi));
    assert.equal(typeof x.anahtar, "string");
  }
  assert.ok(durum.bekleyen >= durum.adaylar.length);
});

test("20-S-02: a changed layout proposes nothing, and a page that cannot be read keeps what was proposed before", async () => {
  const k = kur(kaynaklar());
  const a = k.yeni();
  assert.equal((await a("otomatik-kontrol", "sahip")).govde.adaylar.length > 3, true);
  // six hours later: the notice's sentence changed (layout changed) -> its candidates go; the bilirkişi page is down -> its candidate stays
  const degis = {
    [ARB]: () => new Response(sayfa(govde("rg-arabuluculuk.txt").replace("9.000,00 TL’den az", "9.000 TL civarı")), { status: 200 }),
    [BIL]: () => new Response("", { status: 503 }),
  };
  k.saat.an += 7 * 3600 * 1000;
  const d = (await k.yeni(kaynaklar(degis))("otomatik-kontrol", "sahip")).govde;
  const arb = d.adaylar.filter((x) => x.kaynak === "belge-arabuluculuk").map((x) => x.satir.b);
  assert.deepEqual(arb, [13000], "the sentence that changed proposes nothing; the other is still read literally");
  assert.deepEqual(d.adaylar.filter((x) => x.kaynak === "belge-bilirkisi").map((x) => x.satir.b), [5900], "an unreadable source keeps its earlier candidates");
});

test("20-S-02: a member never receives candidates; the source ids carry no year; a new year shows which address is missing", async () => {
  const k = kur(kaynaklar()), a = k.yeni();
  const uye = (await a("otomatik-kontrol", "uye")).govde;
  assert.deepEqual(Object.keys(uye).sort(), ["bekleyen", "sonKontrol"]);
  for (const d of DAYANAKLAR) if (d.tablo.startsWith("belge-")) assert.equal(/\d{4}/.test(d.tablo), false, d.tablo);
  const yonetici = (await a("durum", "sahip", "GET")).govde;
  assert.deepEqual(yonetici.adresiEksik, []);
  // in January 2027 the listed addresses are those of 2026: the status says so, and the readers propose nothing for pages of the old year
  const yeni = await kontrol(kaynaklar(), Date.parse("2027-01-15T08:00:00Z"));
  assert.deepEqual(yeni.durum.adresiEksik.map((x) => x.tablo).sort(), ["belge-arabuluculuk", "belge-bilirkisi", "belge-damga", "belge-kidem", "belge-tanik", "belge-veraset"]);
  assert.deepEqual(yeni.durum.adaylar.filter((x) => x.kaynak !== "belge-kidem"), []);
  assert.deepEqual(adresiEksikKaynaklar(2026), []);
});

test("20-S-02: a candidate can be rejected for the office, like a figure", async () => {
  const k = kur(kaynaklar()), a = k.yeni();
  const d = (await a("otomatik-kontrol", "sahip")).govde;
  const x = d.adaylar.find((y) => y.kaynak === "belge-bilirkisi");
  const r = await a("reddet", "sahip", "POST", { anahtar: x.anahtar, neden: "Bu yıl başka tarife" });
  assert.equal(r.durum, 200);
  assert.equal(r.govde.reddedilenler[0].anahtar, x.anahtar);
  assert.equal(r.govde.bekleyen ?? (await a("otomatik-kontrol", "uye")).govde.bekleyen, d.bekleyen - 1);
});

test("20-S-02: a review already accepted under the old id with a year is carried to the new id (no second first-sight baseline)", async () => {
  const { hesapDayanaklariniKontrol } = await import("./hesapDayanaklari.mjs");
  const eski = { "belge-kidem-2026": { tablo: "belge-kidem-2026", adres: KIDEM, kabul: "kabul-edilen-pasaj", surum: "eski" } };
  const sonuc = await hesapDayanaklariniKontrol(eski, kaynaklar(), 2026, DAYANAKLAR.filter((d) => d.tablo === "belge-kidem"));
  assert.equal(sonuc["belge-kidem"].kabul, "kabul-edilen-pasaj");
  assert.equal("belge-kidem-2026" in sonuc, false);
});

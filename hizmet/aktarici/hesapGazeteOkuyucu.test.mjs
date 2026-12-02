// node --test hizmet/aktarici/hesapGazeteOkuyucu.test.mjs
// 19-S-07: readers for the fee and tariff notices, each tested against a REAL excerpt saved under `ornekler/` (the first line of each file
// says date, number and address). A reader proposes only what it reads literally, quoted exactly, only for a table row the program has.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DAYANAKLAR, arabuluculukOnerileri, bilirkisiOnerileri, gazeteMetni, kidemOnerileri, kidemPdfMetniDuzelt, metindenOneriler } from "./hesapDayanaklari.mjs";

const ornek = (ad) => readFileSync(fileURLToPath(new URL(`./ornekler/${ad}`, import.meta.url)), "utf8");
/** The fixture: its first line (date, number, address) and the excerpt after it. */
const ayir = (ad) => {
  const t = ornek(ad);
  const i = t.indexOf("\n");
  return { baslik: t.slice(0, i), metin: t.slice(i + 1) };
};
/** An HTML page in the Turkish Windows code page (what the gazette serves), made from text lines. */
const CP1254 = { "ş": 0xfe, "Ş": 0xde, "ğ": 0xf0, "Ğ": 0xd0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "Ü": 0xdc, "ö": 0xf6, "Ö": 0xd6, "ç": 0xe7, "Ç": 0xc7, "’": 0x92, "–": 0x96, "î": 0xee };
const sayfa = (satirlar) => Buffer.from([...`<html><head><meta charset="windows-1254"><style>p {color:red}</style></head><body><!--[if gte mso 9]><xml>gizli</xml><![endif]-->${satirlar.map((s) => `<p>${s.replaceAll("&", "&amp;")}</p>`).join("\n")}</body></html>`].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP1254[c] ?? 63))));

const ARB = "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-3.htm";
const BIL = "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-4.htm";

test("19-S-07: the fixtures are real excerpts: the first line says the date, the number and the address of the notice", () => {
  assert.match(ayir("rg-arabuluculuk.txt").baslik, /^# 26\.12\.2025 · Resmî Gazete 33119 · https:\/\/www\.resmigazete\.gov\.tr\/eskiler\/2025\/12\/20251226-3\.htm/);
  assert.match(ayir("rg-bilirkisi.txt").baslik, /^# 26\.12\.2025 · Resmî Gazete 33119 · https:\/\/www\.resmigazete\.gov\.tr\/eskiler\/2025\/12\/20251226-4\.htm/);
  assert.match(ayir("csgb-kidem-tavani.txt").baslik, /^# 01\.12\.2026 · https:\/\/csgb\.gov\.tr\//);
});

test("19-S-07 Arabuluculuk: the two minimum amounts of article 7 of the tariff, quoted exactly, for the two fields the program's table has", () => {
  const { metin } = ayir("rg-arabuluculuk.txt");
  const r = arabuluculukOnerileri(metin, ARB, 2026);
  assert.deepEqual(r.map((x) => [x.tablo, x.satir.a, x.satir.b]), [
    ["arabuluculuk-dilim", "2026-01-01 – 2026-12-31 · Anlaşma halinde asgari ücret", 9000], // 20-S-04: dated row key (was the bare value name)
    ["arabuluculuk-dilim", "2026-01-01 – 2026-12-31 · Anlaşma halinde asgari ücret · ticari ve ortaklığın giderilmesi", 13000],
  ]);
  for (const x of r) {
    assert.equal(x.kaynakAdresi, ARB);
    assert.ok(metin.replace(/\n/g, " ").includes(x.kaynakMetni), "the quoted line is in the notice, word for word");
  }
  assert.equal(r[0].kaynakMetni, "anlaşma bedeline bakılmaksızın arabuluculuk ücreti 9.000,00 TL’den az olamaz.");
  assert.match(r[1].kaynakMetni, /Ancak bu ücret 13\.000,00 TL’den az olamaz\.$/);
  // not this year's tariff, not in force from the first day, a sentence changed or said twice: no row
  assert.deepEqual(arabuluculukOnerileri(metin, ARB, 2027), []);
  assert.deepEqual(arabuluculukOnerileri(metin.replace("Bu Tarife 1/1/2026", "Bu Tarife 1/7/2026"), ARB, 2026), []);
  assert.deepEqual(arabuluculukOnerileri(metin.replace("9.000,00 TL’den az olamaz.", "9.000,00 TL’den fazla olamaz."), ARB, 2026).map((x) => x.satir.b), [13000]);
  assert.deepEqual(arabuluculukOnerileri(metin.replace("9.000,00 TL’den az", "9.000 TL’den az"), ARB, 2026).map((x) => x.satir.b), [13000]);
  assert.deepEqual(arabuluculukOnerileri(`${metin} ${metin.split("\n")[2]}`, ARB, 2026).map((x) => x.satir.b), [13000], "a sentence that stands twice is not read");
  assert.deepEqual(arabuluculukOnerileri("", ARB, 2026), []);
  assert.deepEqual(arabuluculukOnerileri(undefined, ARB, 2026), []);
});

test("19-S-07 Bilirkişi: the one figure that stands in the text (private-law legal persons), named the way the program's table names its rows; the courts' fees are a picture and are not read", () => {
  const { metin } = ayir("rg-bilirkisi.txt");
  const r = bilirkisiOnerileri(metin, BIL, 2026);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].tablo, r[0].satir, r[0].kaynakAdresi], ["bilirkisi", { a: "Özel hukuk tüzel kişisi | 2026-01-01 – 2026-12-31 | RG 26.12.2025 / 33119", b: 5900 }, BIL]);
  assert.equal(r[0].kaynakMetni, "Bu Tarifeye göre özel hukuk tüzel kişilerine 6 ncı maddede belirtilen dava ve işler için 5900,00 TL bilirkişi ücreti verilir.");
  assert.ok(metin.replace(/\n/g, " ").includes(r[0].kaynakMetni));
  // the same shape the program's own parser accepts: category | start – end | source
  assert.match(r[0].satir.a, /^Özel hukuk tüzel kişisi \| \d{4}-\d{2}-\d{2} – \d{4}-\d{2}-\d{2} \| \S.+$/);
  assert.deepEqual(bilirkisiOnerileri(metin, BIL, 2027), []);
  assert.deepEqual(bilirkisiOnerileri(metin.replace("Sayı : 33119", ""), BIL, 2026), [], "without the gazette's number there is no source to cite");
  assert.deepEqual(bilirkisiOnerileri(metin.replace("5900,00 TL", "5900 TL"), BIL, 2026), []);
  assert.deepEqual(bilirkisiOnerileri(metin.replace("Bu Tarife 1/1/2026", "Bu Tarife 1/2/2026"), BIL, 2026), []);
});

test("19-S-07 Kıdem tavanı: the reader reads the REAL Ministry list (a PDF whose newer amounts are in a numbered-glyph font) and proposes the periods of this year and the one before", () => {
  const { metin } = ayir("csgb-kidem-tavani.txt");
  const r = kidemOnerileri(metin, "https://csgb.gov.tr/x.pdf", 2026);
  assert.deepEqual(r.map((x) => [x.satir.a, x.satir.b]), [
    ["2025-01-01 – 2025-06-30", 46655.43],
    ["2025-07-01 – 2025-12-31", 53919.68],
    ["2026-01-01 – 2026-06-30", 64948.77],
    ["2026-07-01 – 2026-12-31", 73729.87],
  ]);
  assert.ok(r.every((x) => x.tablo === "kidem-tavani" && /^\d{2}\.\d{2}\.\d{4} - \d{2}\.\d{2}\.\d{4} : [\d.]+,\d{2}$/.test(x.kaynakMetni)));
  // only an amount that decodes to an amount is turned into text: a changed line is left alone and the whole list is withheld by the old rules
  assert.equal(kidemPdfMetniDuzelt("01.01.2026 - 30.06.2026\n(**)\nabc").includes(" : "), false);
  assert.deepEqual(kidemOnerileri(metin.replace("\u0014\u001c\u0011\u001c\u001b\u0015\u000f\u001b\u0016", "xyz"), "x", 2026).length, 4, "an unrelated row is not part of the years asked for");
  assert.deepEqual(kidemOnerileri("başka bir belge: 01.01.2026 - 30.06.2026 : 64.948,77", "x", 2026), [], "a text that does not speak of the severance ceiling gives nothing");
});

test("19-S-07: the gazette's own page: read in the Turkish Windows code page, comments and styles dropped, one line of text", () => {
  const t = gazeteMetni(sayfa(["26 Aralık 2025 CUMA", "Resmî Gazete", "Sayı : 33119", "Bu Tarife 1/1/2026 tarihinde yürürlüğe girer. & ’ – ş ğ ı İ"]));
  assert.equal(t, "26 Aralık 2025 CUMA Resmî Gazete Sayı : 33119 Bu Tarife 1/1/2026 tarihinde yürürlüğe girer. & ’ – ş ğ ı İ");
  assert.equal(t.includes("gizli") || t.includes("color"), false);
});

test("19-S-07: through the proposal function: the notice is fetched ONCE from its public page with a plain GET (no key, no account), and its rows come back", async () => {
  const cagrilar = [];
  const sayfalar = { [ARB]: ayir("rg-arabuluculuk.txt").metin.split("\n").filter(Boolean), [BIL]: ayir("rg-bilirkisi.txt").metin.split("\n").filter(Boolean) };
  const getir = async (adres, init = {}) => {
    cagrilar.push({ adres, init });
    return sayfalar[adres] ? new Response(sayfa(sayfalar[adres]), { status: 200 }) : new Response("", { status: 404 });
  };
  const a = await metindenOneriler("belge-arabuluculuk", getir, 2026);
  assert.deepEqual([a.ok, a.satirlar.map((x) => x.satir.b)], [true, [9000, 13000]]);
  const b = await metindenOneriler("belge-bilirkisi", getir, 2026);
  assert.deepEqual([b.ok, b.satirlar.map((x) => x.satir.b)], [true, [5900]]);
  assert.deepEqual(cagrilar.map((c) => c.adres), [ARB, BIL], "one fetch each, from the gazette's own address");
  for (const c of cagrilar) assert.deepEqual(Object.keys(c.init).sort(), ["redirect", "signal"], "no header, no key, no account");
  // a page that cannot be had is "could not be reached", never an empty success
  assert.deepEqual(await metindenOneriler("belge-bilirkisi", async () => new Response("", { status: 503 }), 2026), { ok: false, kod: "ulasilamadi" });
  assert.deepEqual(await metindenOneriler("belge-bilirkisi", getir, 2027), { ok: true, satirlar: [] }, "next year's tariff is not this notice");
});

test("19-S-07: the families with no reader say so: nothing is proposed for them, and an unknown source is refused", async () => {
  const getir = async () => { throw new Error("no call may leave for a source without a reader"); };
  for (const id of ["belge-veraset", "belge-damga", "belge-spk-kar-payi"]) {
    assert.ok(DAYANAKLAR.some((d) => d.tablo === id), id);
    assert.deepEqual(await metindenOneriler(id, getir, 2026), { ok: true, satirlar: [] }, id);
  }
  assert.deepEqual(await metindenOneriler("belge-aaut-2026", getir, 2026), { ok: false, kod: "kaynak_yok" });
  assert.deepEqual(await metindenOneriler("belge-harc-2026", getir, 2026), { ok: false, kod: "kaynak_yok" });
});

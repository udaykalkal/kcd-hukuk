// node --test hizmet/aktarici/gazeteGercek.test.mjs
// 20-S-07: the family matchers against REAL daily index pages of the gazette (saved trimmed under ornekler/rg-fihrist-*.htm, first line:
// day and address). Every entry of the five pages is either announced as the family listed here or matches nothing; the Mükerrer pages of
// a day are read too.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TARIFE_AILELERI, gazeteEtki, hesapGazeteleri, tarifeAilesi } from "./hesapGazete.mjs";
import { IZLENEN_KANUNLAR } from "./hesapDayanaklari.mjs";

const bayt = (ad) => readFileSync(fileURLToPath(new URL(`./ornekler/rg-fihrist-${ad}.htm`, import.meta.url)));
const html = (ad) => new TextDecoder("windows-1254").decode(bayt(ad));
const etki = (ad, gun, ek) => gazeteEtki(html(ad), gun, IZLENEN_KANUNLAR, ek)?.ilanlar ?? [];
const kisa = (l) => l.map((i) => [i.aile, i.adres.split("/").at(-1)]);

const AAUT = "Avukatlık Asgari Ücret Tarifesi", ARB = "Arabuluculuk Asgari Ücret Tarifesi", BIL = "Bilirkişilik Asgari Ücret Tarifesi", TANIK = "Tanıklık Ücret Tarifesi";
const VER = "Veraset ve İntikal Vergisi Kanunu Genel Tebliği", DAM = "Damga Vergisi Kanunu Genel Tebliği", HARC = "Harçlar Kanunu Genel Tebliği", GV = "Gelir Vergisi Genel Tebliği";
const PAT = "Türk Patent ve Marka Kurumu Ücret Tarifesi", MAKTU = "Maktu Damga Vergisi ve Harç Tutarları Kararı";

test("20-S-07: the first line of each real page says the day and the address", () => {
  for (const [ad, adres] of [["20251104", "2025/11/20251104.htm"], ["20251226", "2025/12/20251226.htm"], ["20251230", "2025/12/20251230.htm"], ["20251231", "2025/12/20251231.htm"], ["20251231M5", "2025/12/20251231M5.htm"]])
    assert.ok(bayt(ad).toString("latin1").split("\n")[0].includes("https://www.resmigazete.gov.tr/eskiler/" + adres), ad);
});

test("20-S-07: on the real pages exactly the tariff notices are announced, each with the page's own link, nothing else", () => {
  assert.deepEqual(kisa(etki("20251104", "2025-11-04")), [[AAUT, "20251104-9.htm"]]);
  assert.deepEqual(kisa(etki("20251226", "2025-12-26")), [[ARB, "20251226-3.htm"], [BIL, "20251226-4.htm"], [TANIK, "20251226-5.htm"]]);
  assert.deepEqual(kisa(etki("20251230", "2025-12-30")), []);
  assert.deepEqual(kisa(etki("20251231", "2025-12-31")), [[MAKTU, "20251231-30.pdf"]]);
  assert.deepEqual(kisa(etki("20251231M5", "2025-12-31", "M5")), [[VER, "20251231M5-22.pdf"], [DAM, "20251231M5-25.pdf"], [HARC, "20251231M5-28.pdf"], [HARC, "20251231M5-29.pdf"], [GV, "20251231M5-30.pdf"], [PAT, "20251231M5-37.pdf"]]);
  const adres = etki("20251231M5", "2025-12-31", "M5")[0].adres;
  assert.equal(adres, "https://www.resmigazete.gov.tr/eskiler/2025/12/20251231M5-22.pdf");
});

test("20-S-07: titles that look close but are not our tariffs match nothing (taken from the real pages)", () => {
  const sayfalar = ["20251104", "20251226", "20251230", "20251231", "20251231M5"].map(html).join("\n").replace(/<[^>]*>/g, " ").replaceAll("&nbsp;", " ").replace(/\s+/g, " ");
  for (const parca of ["Yurt Dışına Çıkış Harcı Uygulama Genel Tebliğinde Değişiklik", "Gümrük Müşavirliği ve Yetkilendirilmiş Gümrük Müşavirliği Asgari Ücret Tarifesine İlişkin Tebliğde Değişiklik", "2026 Yılı Uzlaştırmacı Asgari Ücret Tarifesi", "Emlak Vergisi Kanunu Genel Tebliği", "Belediye Gelirleri Kanunu Genel Tebliği", "Motorlu Taşıtlar Vergisi Genel Tebliği", "Vergi Usul Kanunu Genel Tebliği"]) {
    assert.ok(sayfalar.includes(parca), "it is on a real page: " + parca);
    assert.deepEqual(tarifeAilesi(parca), [], parca);
  }
  // not on the five pages: made up, as a negative only
  assert.deepEqual(tarifeAilesi("Gelir Vergisi Stopajı Teşvikine İlişkin Karar"), []);
});

test("20-S-07: the family list has the new families; each family says where its title was seen", () => {
  assert.equal(TARIFE_AILELERI.length, 11);
  assert.deepEqual(TARIFE_AILELERI.filter((f) => f.tablolar.includes("sinai-mulkiyet-ucretleri")).map((f) => f.aile), [PAT]);
  assert.deepEqual(TARIFE_AILELERI.filter((f) => f.tablolar.includes("damga-vergisi")).map((f) => f.aile).sort(), [DAM, MAKTU].sort());
  assert.deepEqual(TARIFE_AILELERI.filter((f) => !f.gorulen).map((f) => f.aile), ["Gider Avansı Tarifesi"], "not found in the days read");
});

/** The relay's own walk: the day's page, then the Mükerrer pages (the index's own links and M1, M2… until one does not exist). */
test("20-S-07: the check reads the Mükerrer pages of a day; a missing page is not an error", async () => {
  const RG = "https://www.resmigazete.gov.tr/eskiler/2025/12/";
  const sayfa = { [RG + "20251231.htm"]: bayt("20251231"), [RG + "20251230.htm"]: bayt("20251230"), [RG + "20251231M5.htm"]: bayt("20251231M5") };
  const istenen = [];
  const getir = async (adres) => { istenen.push(adres); return sayfa[adres] ? new Response(sayfa[adres], { status: 200 }) : new Response("", { status: 404 }); };
  const s = await hesapGazeteleri({}, getir, "2025-12-31", IZLENEN_KANUNLAR);
  const gun = s["rg-2025-12-31"];
  assert.equal(gun.hata, false, "the missing M3, M4, M6 pages are no error");
  assert.deepEqual(gun.ilanlar.map((i) => i.aile), [MAKTU, VER, DAM, HARC, HARC, GV, PAT]);
  // every Mükerrer page the index itself links is asked (M1 to M6 of the 31st, M1 of the 30th); a missing one is only skipped
  for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(istenen.includes(RG + `20251231M${n}.htm`), "linked by the index: M" + n);
  assert.ok(istenen.includes(RG + "20251230M1.htm"));
  // a day whose index links none: the pages M1, M2… are probed until the first that does not exist
  const gelen = [];
  const CP = { "ş": 0xfe, "ğ": 0xf0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "ö": 0xf6, "ç": 0xe7 };
  const ham = (t) => Buffer.from([...`<html><head><meta charset="windows-1254"></head><body>${t}</body></html>`].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP[c] ?? 63))));
  const sade = async (adres) => { gelen.push(adres); return adres === RG + "20251229.htm" ? new Response(ham('<a href="20251229-3.htm">Bir Yönetmelik Değişikliği</a>'), { status: 200 }) : adres === RG + "20251229M1.htm" ? new Response(ham('<a href="20251229M1-1.pdf">Harçlar Kanunu Genel Tebliği (Seri No: 1)</a>'), { status: 200 }) : new Response("", { status: 404 }); };
  const g29 = await hesapGazeteleri({}, sade, "2025-12-29", IZLENEN_KANUNLAR);
  assert.ok(gelen.includes(RG + "20251229M1.htm") && gelen.includes(RG + "20251229M2.htm") && !gelen.includes(RG + "20251229M3.htm"));
  assert.deepEqual(g29["rg-2025-12-29"].ilanlar.map((i) => i.aile), [HARC]);
});

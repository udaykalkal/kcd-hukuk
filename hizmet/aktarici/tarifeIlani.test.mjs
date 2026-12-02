// node --test hizmet/aktarici/tarifeIlani.test.mjs
// 20-S-05: a new tariff announces itself. The daily check reads the gazette's daily index; a title that names a tariff family the tables
// depend on is recorded with the link the index gives, raised once as a review item, and (arabuluculuk, bilirkişi) its notice is read the
// same day. Nothing writes a table; a title never proposes a figure. The index pages here are MADE UP from the shape the relay already
// parses (no real index page is saved yet); the two notice pages are the real fixtures with the year moved to the next one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TARIFE_AILELERI, gazeteEtki, tarifeAilesi } from "./hesapGazete.mjs";
import { adresiEksikKaynaklar } from "./hesapDayanaklari.mjs";
import { kur } from "./oranSahte.mjs";

const govde = (ad) => readFileSync(fileURLToPath(new URL(`./ornekler/${ad}`, import.meta.url)), "utf8").split("\n").slice(1).join("\n");
const CP1254 = { "ş": 0xfe, "Ş": 0xde, "ğ": 0xf0, "Ğ": 0xd0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "Ü": 0xdc, "ö": 0xf6, "Ö": 0xd6, "ç": 0xe7, "Ç": 0xc7, "’": 0x92, "–": 0x96, "î": 0xee };
const ham = (html) => Buffer.from([...html].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP1254[c] ?? 63))));
const sayfa = (metin) => ham(`<html><body>${metin.split("\n").filter(Boolean).map((s) => `<p>${s}</p>`).join("\n")}</body></html>`);
const indeks = (gun, maddeler) => ham(`<html><head><meta charset="windows-1254"></head><body>${maddeler.map(([n, b]) => `<a href="/eskiler/${gun.slice(0, 4)}/${gun.slice(4, 6)}/${gun}-${n}.htm">${b}</a>`).join("\n")}</body></html>`);
const RG = "https://www.resmigazete.gov.tr/eskiler/";

const BASLIKLAR = {
  "Avukatlık Asgari Ücret Tarifesi": "2027 YILI AVUKATLIK ASGARİ ÜCRET TARİFESİ",
  "Arabuluculuk Asgari Ücret Tarifesi": "2027 YILI ARABULUCULUK ASGARİ ÜCRET TARİFESİ",
  "Bilirkişilik Asgari Ücret Tarifesi": "2027 YILI BİLİRKİŞİLİK ASGARİ ÜCRET TARİFESİ",
  "Harçlar Kanunu Genel Tebliği": "Harçlar Kanunu Genel Tebliği (Seri No: 90)",
  "Damga Vergisi Kanunu Genel Tebliği": "Damga Vergisi Kanunu Genel Tebliği (Seri No: 80)",
  "Veraset ve İntikal Vergisi Kanunu Genel Tebliği": "Veraset ve İntikal Vergisi Kanunu Genel Tebliği (Sıra No: 70)",
  "Gider Avansı Tarifesi": "Gider Avansı Tarifesi",
  "Tanıklık Ücret Tarifesi": "Tanıklık Ücret Tarifesi",
  "Gelir Vergisi Genel Tebliği": "Gelir Vergisi Genel Tebliği (Seri No:332)",
  "Maktu Damga Vergisi ve Harç Tutarları Kararı": "2026 Yılında Motorlu Taşıtlar Vergisi Tutarlarına Uygulanacak Yeniden Değerleme Oranı, Her Bir Kağıttan Alınacak Damga Vergisine İlişkin Üst Sınıra Uygulanacak Yeniden Değerleme Oranı ile Maktu Damga Vergisi ve Harç Tutarlarının Yeniden Belirlenmesi Hakkında Karar",
  "Türk Patent ve Marka Kurumu Ücret Tarifesi": "Türk Patent ve Marka Kurumunca 2026 Yılında Uygulanacak Ücret Tarifesine İlişkin Tebliğ (BİK/TÜRKPATENT: 2026/1)",
};

test("20-S-05: every family of the list is matched by its title and by nothing close to it", () => {
  assert.equal(TARIFE_AILELERI.length, 11);
  for (const f of TARIFE_AILELERI) {
    assert.deepEqual(tarifeAilesi(BASLIKLAR[f.aile]).map((x) => x.aile), [f.aile], f.aile);
  }
  for (const yok of ["Bazı Kanunlarda Değişiklik", "Avukatlık Kanununda Değişiklik", "Harçlar Kanunu Hakkında Duyuru", "Damga Vergisi Kanunu Hakkında Karar", "Arabuluculuk Yönetmeliği", "Veraset Vergisi Genel Tebliği"]) assert.deepEqual(tarifeAilesi(yok), [], yok);
});

test("20-S-05: the index entry gives the real link of the notice (one per day and address), never a guessed one", () => {
  const html = new TextDecoder("windows-1254").decode(indeks("20261201", [[3, BASLIKLAR["Arabuluculuk Asgari Ücret Tarifesi"]], [4, "Bir Yönetmelik Değişikliği"]]));
  const e = gazeteEtki(html, "2026-12-01");
  assert.deepEqual(e.ilanlar, [{ gun: "2026-12-01", aile: "Arabuluculuk Asgari Ücret Tarifesi", baslik: e.ilanlar[0].baslik, adres: RG + "2026/12/20261201-3.htm" }]);
  assert.equal(gazeteEtki(indeks("20261201", [[4, "Bir Yönetmelik Değişikliği"]]).toString("latin1"), "2026-12-01").ilanlar, undefined);
});

/** A relay whose gazette index of 01.12.2026 announces the given notices; the arabuluculuk notice page is the real fixture, year moved. */
const gazeteSunucu = (maddeler, ek = {}) => async (adres) => {
  if (adres === RG + "2026/12/20261201.htm") return new Response(indeks("20261201", maddeler), { status: 200 });
  if (adres === RG + "2026/12/20261201-3.htm") return new Response(sayfa(govde("rg-arabuluculuk.txt").replaceAll("2026", "2027")), { status: 200 });
  if (adres in ek) return ek[adres]();
  return new Response("", { status: 404 });
};
const ilanlar = (d) => Object.values(d.yayinlar ?? []).filter((y) => y.ilan);

test("20-S-05: an announced tariff is raised once as a review item with its link; its reader runs the same day; nothing is written", async () => {
  const k = kur(gazeteSunucu([[3, BASLIKLAR["Arabuluculuk Asgari Ücret Tarifesi"]], [5, BASLIKLAR["Harçlar Kanunu Genel Tebliği"]]]));
  const a = k.yeni();
  const d = (await a("otomatik-kontrol", "sahip")).govde;
  const l = ilanlar(d);
  assert.equal(l.length, 2);
  const arb = l.find((y) => y.ilan.aile.startsWith("Arabuluculuk"));
  assert.match(arb.ad, /^Arabuluculuk Asgari Ücret Tarifesi yayımlandı: .+ \(01\.12\.2026\)$/);
  assert.equal(arb.adres, RG + "2026/12/20261201-3.htm");
  assert.deepEqual(arb.ilan.tablolar, ["arabuluculuk", "arabuluculuk-dilim"]);
  assert.equal(arb.ilan.rakamlar, "onerildi");
  assert.deepEqual(d.adaylar.filter((x) => x.kaynak === "belge-arabuluculuk").map((x) => x.satir.b), [9000, 13000], "its reader proposed the rows that day");
  const harc = l.find((y) => y.ilan.aile.startsWith("Harçlar"));
  assert.equal(harc.ilan.rakamlar, "elle");
  assert.match(harc.pasaj, /rakamlar elle girilecek: harclar, icra-harclari, tapu-harci/);
  assert.equal(d.adaylar.some((x) => x.tablo === "harclar"), false, "a title alone never proposes a figure");
  // announced once: six hours later nothing new is raised
  k.saat.an += 7 * 3600 * 1000;
  const d2 = (await a("otomatik-kontrol", "sahip")).govde;
  assert.equal(ilanlar(d2).length, 2);
  assert.deepEqual(ilanlar(d2).map((y) => y.tablo).sort(), l.map((y) => y.tablo).sort());
});

test("20-S-05: a wrong match is dismissed with the existing review decision and does not come back", async () => {
  const k = kur(gazeteSunucu([[5, BASLIKLAR["Harçlar Kanunu Genel Tebliği"]]]));
  const a = k.yeni();
  const y = ilanlar((await a("otomatik-kontrol", "sahip")).govde)[0];
  const r = await a("yayin-incele", "sahip", "POST", { tablo: y.tablo, surum: y.surum, eylem: "incele" });
  assert.equal(r.durum, 200);
  k.saat.an += 7 * 3600 * 1000;
  const sonra = ilanlar((await a("otomatik-kontrol", "sahip")).govde);
  assert.equal(sonra.length, 1);
  assert.equal(sonra[0].kabul, sonra[0].pasaj, "still dismissed");
});

test("20-S-05: a member never sees the items; the year address is missing only when neither the index nor the list knows the notice", () => {
  assert.deepEqual(adresiEksikKaynaklar(2027).map((x) => x.tablo).includes("belge-arabuluculuk"), true);
  const bilinen = [{ gun: "2026-12-01", aile: "Arabuluculuk Asgari Ücret Tarifesi", baslik: "x", adres: RG + "2026/12/20261201-3.htm" }];
  const e = adresiEksikKaynaklar(2027, bilinen).map((x) => x.tablo);
  assert.equal(e.includes("belge-arabuluculuk"), false);
  assert.equal(e.includes("belge-bilirkisi"), true);
  // an announcement older than the list's own year says nothing new
  assert.equal(adresiEksikKaynaklar(2027, [{ ...bilinen[0], gun: "2025-12-26" }]).some((x) => x.tablo === "belge-arabuluculuk"), true);
});

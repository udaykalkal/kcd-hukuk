// node --test hizmet/aktarici/gundem14.test.mjs
// 20-S-06: only what concerns the office, only two weeks. The status carries gazette items only when they matched a tariff family or a
// watched law (never a day's whole index), items older than 14 Istanbul days are neither served nor kept, past-period rate rows are
// one group per table, and a table missing a figure is never aged out.
import test from "node:test";
import assert from "node:assert/strict";
import { oranDeposu } from "./oranDeposu.mjs";
import { kur } from "./oranSahte.mjs";
import { oneriAnahtari } from "./resmiOran.mjs";

const CP1254 = { "ş": 0xfe, "Ş": 0xde, "ğ": 0xf0, "Ğ": 0xd0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "Ü": 0xdc, "ö": 0xf6, "Ö": 0xd6, "ç": 0xe7, "Ç": 0xc7, "’": 0x92, "–": 0x96, "î": 0xee };
const ham = (html) => Buffer.from([...html].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP1254[c] ?? 63))));
const indeks = (gun, maddeler) => ham(`<html><head><meta charset="windows-1254"></head><body>${maddeler.map(([n, b]) => `<a href="/eskiler/${gun.slice(0, 4)}/${gun.slice(4, 6)}/${gun}-${n}.htm">${b}</a>`).join("\n")}</body></html>`);
const RG = "https://www.resmigazete.gov.tr/eskiler/";
const KIRK = Array.from({ length: 40 }, (_, i) => [i + 10, `Orman sınırları ve kamulaştırma kararı numara ${i} Kızılay`]);
const sunucu = (maddeler) => async (adres) => adres === RG + "2026/12/20261201.htm" ? new Response(indeks("20261201", maddeler), { status: 200 }) : new Response("", { status: 404 });
const GUN = 86_400_000;

test("20-S-06: an index day with 40 entries and one tariff serves one item, in a lawyer's words; the raw index is not served", async () => {
  const k = kur(sunucu([...KIRK, [3, "2027 YILI AVUKATLIK ASGARİ ÜCRET TARİFESİ"]]));
  const d = (await k.yeni()("otomatik-kontrol", "sahip")).govde;
  assert.equal(d.gazeteOgeleri.length, 1);
  const o = d.gazeteOgeleri[0];
  assert.deepEqual(Object.keys(o).sort(), ["adres", "aile", "baslik", "gun", "neAnlama", "tablolar"]);
  assert.deepEqual([o.aile, o.gun, o.adres, o.tablolar], ["Avukatlık Asgari Ücret Tarifesi", "2026-12-01", RG + "2026/12/20261201-3.htm", ["aaut-maktu", "aaut-dilim", "aaut"]]);
  assert.match(o.neAnlama, /Vekâlet ücreti hesapları yeni tarifeyi bekliyor/);
  assert.equal(d.yayinlar.some((y) => y.tablo.startsWith("rg-")), false);
  assert.equal(JSON.stringify(d).includes("Kızılay"), false, "no entry of the day's index reaches the page");
});

test("20-S-06: a watched law in the index is one item; the other 40 entries are not", async () => {
  const k = kur(sunucu([...KIRK, [4, "4857 Sayılı İş Kanununda Değişiklik Yapılmasına Dair Kanun"]]));
  const d = (await k.yeni()("otomatik-kontrol", "sahip")).govde;
  assert.deepEqual(d.gazeteOgeleri.map((x) => [x.aile, x.tablolar]), [["Kanun", []]]);
  assert.match(d.gazeteOgeleri[0].neAnlama, /kanun/i);
  assert.equal(d.yayinlar.some((y) => y.tablo.startsWith("ilan-")), false, "a law item is not a figure review");
});

const tohum = async (k, veri) => oranDeposu(k.db, "deneme").yaz({ surum: 3, yayinlar: {}, eksikKaynaklar: [], sonKontrol: new Date(k.saat.an).toISOString(), ...veri }, null);
const ilan = (gunOnce, k, no) => {
  const gun = new Date(k.saat.an - gunOnce * GUN).toISOString().slice(0, 10);
  return { gun, aile: "Harçlar Kanunu Genel Tebliği", baslik: "Harçlar Kanunu Genel Tebliği (Seri No: " + no + ")", adres: RG + gun.replaceAll("-", "/").slice(0, 7) + "/" + gun.replaceAll("-", "") + "-5.htm" };
};

test("20-S-06: an item 15 days old is not served and is not in the store after a check or a restart; a decision already taken is kept", async () => {
  const k = kur(async () => new Response("", { status: 404 }));
  const eski = ilan(15, k, 1), yeni = ilan(3, k, 2);
  await tohum(k, { ilanlar: [eski, yeni], sonKontrol: new Date(k.saat.an - 2 * GUN).toISOString() });
  const a = k.yeni();
  const d1 = (await a("durum", "sahip", "GET")).govde;
  assert.deepEqual(d1.gazeteOgeleri.map((x) => x.gun), [yeni.gun], "not served even before any check prunes it");
  // the recent one is dismissed with the existing review decision
  await a("otomatik-kontrol", "sahip");
  const y = (await a("durum", "sahip", "GET")).govde.yayinlar.find((z) => z.tablo.startsWith("ilan-"));
  assert.ok(y);
  assert.equal((await a("yayin-incele", "sahip", "POST", { tablo: y.tablo, surum: y.surum, eylem: "incele" })).durum, 200);
  // 16 days later (restart: a new copy): the old items are gone from the store; nothing of them returns
  k.saat.an += 16 * GUN;
  const b = k.yeni();
  await b("otomatik-kontrol", "sahip");
  const d2 = (await k.yeni()("durum", "sahip", "GET")).govde;
  assert.deepEqual(d2.gazeteOgeleri, []);
  assert.deepEqual(d2.yayinlar.filter((z) => z.tablo.startsWith("ilan-")), []);
  assert.equal(JSON.stringify(d2).includes(eski.adres), false);
});

test("20-S-06: a dismissed item stays dismissed through later checks", async () => {
  const k = kur(sunucu([[3, "2027 YILI AVUKATLIK ASGARİ ÜCRET TARİFESİ"]]));
  const a = k.yeni();
  const y = (await a("otomatik-kontrol", "sahip")).govde.yayinlar.find((z) => z.tablo.startsWith("ilan-"));
  await a("yayin-incele", "sahip", "POST", { tablo: y.tablo, surum: y.surum, eylem: "incele" });
  k.saat.an += 7 * 3600 * 1000;
  const z = (await a("otomatik-kontrol", "sahip")).govde.yayinlar.find((q) => q.tablo === y.tablo);
  assert.equal(z.kabul, z.pasaj);
});

test("20-S-06: past-period rows of a rate table are one group per table; the current period stays a proposal; nothing ages out", async () => {
  const k = kur(async () => new Response("", { status: 404 }));
  const gecmis = ["2023-01-01", "2023-07-01", "2024-01-01", "2024-07-01", "2025-01-01", "2025-07-01"].map((a, i) => ({ tablo: "ticari-avans", a, b: 10 + i, kaynak: "TCMB" }));
  const simdiki = { tablo: "ticari-avans", a: "2026-07-01", b: 41, kaynak: "TCMB" };
  const faiz = { tablo: "yasal-faiz", a: "2026-07-01", b: 33, kaynak: "TCMB" };
  const eskiAsgari = { tablo: "asgari-ucret", a: "2025-01-01", bitis: "2025-12-31", b: 22104, alinti: "22.104", kaynak: "ÇSGB" };
  await tohum(k, { oneriler: [...gecmis, simdiki, faiz, eskiAsgari], sonKontrol: new Date(k.saat.an - 400 * GUN).toISOString() });
  const d = (await k.yeni()("durum", "sahip", "GET")).govde;
  assert.deepEqual(d.oneriler.map((o) => [o.tablo, o.a]), [["ticari-avans", "2026-07-01"], ["yasal-faiz", "2026-07-01"]]);
  const g = Object.fromEntries(d.gecmisDonemler.map((x) => [x.tablo, x]));
  assert.deepEqual(Object.keys(g).sort(), ["asgari-ucret", "ticari-avans"]);
  assert.equal(g["ticari-avans"].adet, 6);
  assert.equal(g["ticari-avans"].satirlar.length, 6);
  assert.equal(g["asgari-ucret"].adet, 1);
  // a rejected past row is no longer counted
  const r = await k.yeni()("reddet", "sahip", "POST", { anahtar: oneriAnahtari(gecmis[0]) });
  assert.equal(r.govde.gecmisDonemler.find((x) => x.tablo === "ticari-avans").adet, 5);
});

test("20-S-06: the member's summary is unchanged; the Gündem route serves at most the last 14 days", async () => {
  const gelen = [];
  const k = kur(async (adres) => { gelen.push(adres); return new Response("<html>gun</html>", { status: 200 }); });
  const a = k.yeni();
  const uye = (await a("durum", "uye", "GET")).govde;
  assert.deepEqual(Object.keys(uye), ["ozet"]);
  assert.deepEqual(Object.keys(uye.ozet).sort(), ["sonKontrol", "tablolar"]);
  const gun = (n) => new Date(k.saat.an - n * GUN).toISOString().slice(0, 10);
  assert.equal((await a("/aktarici/gazete?gun=" + gun(2), "uye", "GET")).durum, 200);
  gelen.length = 0;
  const eski = await a("/aktarici/gazete?gun=" + gun(15), "uye", "GET");
  assert.deepEqual([eski.durum, eski.govde.kod], [404, "gazete_yok"]);
  assert.equal(gelen.length, 0, "nothing was fetched for a day older than two weeks");
});

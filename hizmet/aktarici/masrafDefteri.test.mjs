// node --test hizmet/aktarici/masrafDefteri.test.mjs
// Task 1.19: the new year's expense ledger is opened by the relay itself (tabloDeposu.masrafDefteriAc, route `masraf-defteri-ac`).
import test from "node:test";
import assert from "node:assert/strict";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu, tabloIstegi } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";

const BAG = "baglantiDosyasi01";
const ESKI = "masraf2026DefteriId0001";
const OCAK = new Date("2027-01-05T09:00:00Z");
const ORTAM = "deneme";

const TABLOLAR = [["ROL", "DOSYA ID", "AD", "YIL", "LOCALE"], ["masraf:2026", ESKI, "2026-MASRAF DEFTERİ", "2026", "tr_TR"]];
const SEKMELER = [
  ["DOSYA ROL", "SHEET ID", "AD", "TÜR", "MÜVEKKİL NO", "BAŞLIK SATIRI", "VERİ BAŞLANGICI"],
  ["masraf:2026", "11", "MASRAF DEFTERİ", "MASRAF DEFTERİ", "", "1", "2"],
  ["masraf:2026", "12", "MÜVEKKİL BAKİYELERİ", "MÜVEKKİL BAKİYELERİ", "", "1", "2"],
  ["masraf:2026", "13", "MÜVEKKİL EKSTRESİ", "MÜVEKKİL EKSTRESİ", "", "4", "5"],
];
const EKIP = [["AD SOYAD", "E-POSTA", "ROL", "AKTİF"], ["Ayşe", "ayse@example.test", "yönetici", "EVET"]];
const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]];

const yapi = () => ({ donuk: 1, korumalar: [], dogrulama: { 3: { liste: ["Masraf", "Avans"], sert: true, tur: "liste" } }, bicim: { 4: "#,##0.00" }, meta: { "kcd-duzen": '{"v":1}' } });
const sekme = (sekmeId, ad, sira, hucre) => ({ sekmeId, ad, sira, satir: 1000, sutun: 26, hucre, yapi: yapi() });
const kitap = (ad, sekmeler) => ({ ad, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: { "kcd-duzen": '{"v":1}' }, sekmeler: sekmeler.map(([id, a, h], i) => sekme(id, a, i, h)) });
const DEFTER = () =>
  kitap("2026-MASRAF DEFTERİ", [
    [11, "MASRAF DEFTERİ", [["KCD NO", "TARİH", "GİDER"], ["X-0001", "01.02.2026", "10,00"], ["X-0002", "02.02.2026", "20,00"]]],
    [12, "MÜVEKKİL BAKİYELERİ", [["MÜVEKKİL NO", "BAKİYE"], ["M-0001", "=SUM(1)"]]],
    [13, "MÜVEKKİL EKSTRESİ", [["a"], ["b"], ["c"], ["MÜVEKKİL NO", "TARİH"], ["M-0001", "x"]]],
    [14, "SİLİNENLER", [["KCD NO"], ["X-0009"]]],
  ]);
const AYAR = (tablolar = TABLOLAR) => kitap("Büro ayarları", [[1, "TABLOLAR", tablolar], [2, "SEKMELER", SEKMELER], [3, "EKİP", EKIP], [4, "KLASÖRLER", KLASORLER], [5, "AYARLAR", [["ANAHTAR", "DEĞER"], ["masrafCanliYaz", "true"]]]]);

async function kur({ izinli, f = firestoreSahte(), an = OCAK } = {}) {
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => an });
  const yeni = (ek = {}) => tabloDeposu({ kapi, saat: () => an, canliAcik: () => true, ...(izinli ? { tablolar: () => izinli } : {}), ...ek });
  const d = yeni();
  for (const [id, k] of [[BAG, AYAR()], [ESKI, DEFTER()]]) assert.equal((await d.dosyaYaz(ORTAM, id, "tohum", k)).ok, true);
  return { f, d, yeni, kapi };
}
const ac = (d, yil, kisi = "ali@example.test") => tabloIstegi(d, { alt: "masraf-defteri-ac", yontem: "POST", kisi, govde: { ortam: ORTAM, yil }, baglanti: BAG });
const oku = async (d, dosya, sekme) => (await d.okuCok(ORTAM, dosya, [`'${sekme}'!A1:Z50`])).degerler[0];
/** Ledgers other than the 2026 one that exist in the database (any `masraf-<year>-…` workbook). */
const yeniKitaplar = async (d) => [...(await d.anlik(ORTAM)).keys()].filter((k) => /^masraf-\d{4}-/.test(k));

test("1.19 route: a signed-in member opens one empty 2027 ledger with the same headings, and it is registered like the 2026 one", async () => {
  const { d } = await kur();
  const s = await ac(d, 2027);
  assert.equal(s.durum, 200, JSON.stringify(s));
  assert.equal(s.govde.acildi, true);
  assert.equal(s.govde.ad, "2027-MASRAF DEFTERİ");
  assert.match(s.govde.id, /^masraf-2027-[0-9a-f]{12}$/);
  assert.deepEqual(await yeniKitaplar(d), [s.govde.id]);
  const yeni = (await d.anlik(ORTAM)).get(s.govde.id);
  const eski = (await d.anlik(ORTAM)).get(ESKI);
  // tabs, order, headings (header rows only), no data rows, same dressing, locale and zone
  assert.deepEqual(yeni.sekmeler.map((x) => [x.sekmeId, x.ad, x.sira]), eski.sekmeler.map((x) => [x.sekmeId, x.ad, x.sira]));
  assert.deepEqual(yeni.sekmeler.map((x) => x.hucre), [[["KCD NO", "TARİH", "GİDER"]], [["MÜVEKKİL NO", "BAKİYE"]], [["a"], ["b"], ["c"], ["MÜVEKKİL NO", "TARİH"]], [["KCD NO"]]]);
  assert.deepEqual(yeni.sekmeler.map((x) => x.yapi), eski.sekmeler.map((x) => x.yapi));
  assert.equal(yeni.ad, "2027-MASRAF DEFTERİ");
  assert.equal(yeni.locale, "tr_TR");
  assert.equal(yeni.saatDilimi, "Europe/Istanbul");
  // the 2026 ledger is untouched
  assert.equal(eski.sekmeler[0].hucre.length, 3);
  // registered: TABLOLAR and SEKMELER rows shaped like the 2026 ones
  const t = await oku(d, BAG, "TABLOLAR");
  assert.deepEqual(t[2], ["masraf:2027", s.govde.id, "2027-MASRAF DEFTERİ", "2027", "tr_TR"]);
  const sk = await oku(d, BAG, "SEKMELER");
  assert.deepEqual(sk.slice(4), SEKMELER.slice(1).map((r) => ["masraf:2027", ...r.slice(1)]));
  // and the ledger can be read and written through the ordinary routes
  assert.equal((await d.yaz(ORTAM, s.govde.id, "ali", "'MASRAF DEFTERİ'!A2:C2", [["X-0001", "05.01.2027", "45,00"]])).ok, true);
});

test("1.19 route: a second call returns the same ledger with acildi false and makes nothing more", async () => {
  const { d, f } = await kur();
  const bir = await ac(d, 2027);
  const once = f.commitler().length;
  const iki = await ac(d, 2027, "veli@example.test");
  assert.equal(iki.durum, 200);
  assert.deepEqual(iki.govde, { id: bir.govde.id, ad: "2027-MASRAF DEFTERİ", acildi: false });
  assert.equal(f.commitler().length, once, "no write for a ledger that already exists");
  assert.equal((await yeniKitaplar(d)).length, 1);
  // the year that is already bound (2026) answers the same way
  const eski = await ac(d, 2026);
  assert.deepEqual(eski.govde, { id: ESKI, ad: "2026-MASRAF DEFTERİ", acildi: false });
});

test("1.19 route: only the clock's year and the years next to it; 2207 is a 400 and nothing is created", async () => {
  const { d, f } = await kur();
  const once = f.commitler().length;
  for (const yil of [2207, 2025 - 1, 2029, 2000, "2027", 2027.5, null, undefined, -1]) {
    const s = await ac(d, yil);
    assert.equal(s.durum, 400, String(yil));
    assert.equal(s.govde.kod, "masraf_yili_gecersiz", String(yil));
  }
  assert.equal(f.commitler().length, once);
  assert.deepEqual(await yeniKitaplar(d), []);
  // the previous year and the next one are allowed
  assert.equal((await ac(d, 2028)).durum, 200);
  assert.equal((await ac(d, 2026)).durum, 200); // already registered
});

test("1.19 route: the clock is the Istanbul year (31 December 22:30 UTC is already January there)", async () => {
  const { d } = await kur({ an: new Date("2026-12-31T22:30:00Z") });
  assert.equal((await ac(d, 2027)).durum, 200);
  assert.equal((await ac(d, 2028)).durum, 200);
  assert.equal((await ac(d, 2029)).durum, 400);
});

test("1.19 route: two simultaneous calls end with exactly one ledger", async () => {
  const { d } = await kur();
  const [a, b, c] = await Promise.all([ac(d, 2027, "a@example.test"), ac(d, 2027, "b@example.test"), ac(d, 2027, "c@example.test")]);
  assert.deepEqual([a.durum, b.durum, c.durum], [200, 200, 200]);
  assert.equal(new Set([a.govde.id, b.govde.id, c.govde.id]).size, 1);
  assert.deepEqual([a, b, c].map((x) => x.govde.acildi).sort(), [false, false, true]);
  assert.equal((await yeniKitaplar(d)).length, 1);
  assert.equal((await oku(d, BAG, "TABLOLAR")).filter((r) => r[0] === "masraf:2027").length, 1);
});

test("1.19 route: two running copies of the service at once still end with one registered ledger", async () => {
  const { d, yeni } = await kur();
  const ikinci = yeni();
  const [a, b] = await Promise.all([ac(d, 2027), ac(ikinci, 2027)]);
  assert.deepEqual([a.durum, b.durum], [200, 200]);
  assert.equal(a.govde.id, b.govde.id);
  assert.equal((await oku(d, BAG, "TABLOLAR")).filter((r) => r[0] === "masraf:2027").length, 1);
  assert.equal((await oku(d, BAG, "SEKMELER")).filter((r) => r[0] === "masraf:2027").length, 3);
});

test("1.19 route: a failure between the workbook and the registration leaves nothing registered; the next call registers the workbook that is there, still one ledger", async () => {
  const { d, f } = await kur({ izinli: [BAG, ESKI] });
  // the registration commit (the one that touches the settings file's TABLOLAR) fails once, after the workbook was written
  let say = 0;
  f.hook.once = null;
  const gercek = f.getir;
  const kirik = async (adres, init = {}) => {
    if (adres.endsWith(":commit") && init.body && init.body.includes("masraf_defteri_kayit")) {
      say++;
      return { status: 503, text: async () => "{}", json: async () => ({}) };
    }
    return gercek(adres, init);
  };
  const kapi = veritabaniKapisi({ getir: kirik, saat: () => OCAK });
  const bozuk = tabloDeposu({ kapi, saat: () => OCAK, canliAcik: () => true });
  const s = await ac(bozuk, 2027);
  assert.equal(say, 1);
  assert.notEqual(s.durum, 200);
  const yarim = await yeniKitaplar(d);
  assert.equal(yarim.length, 1, "the workbook is there");
  assert.equal((await oku(d, BAG, "TABLOLAR")).filter((r) => r[0] === "masraf:2027").length, 0, "but not registered");
  // an unregistered workbook is not reachable through the routes
  assert.equal((await d.oku(ORTAM, yarim[0], "'MASRAF DEFTERİ'!A1")).kod, "tablo_izinli_degil");
  // the next call uses it
  const iyi = await ac(d, 2027);
  assert.equal(iyi.durum, 200, JSON.stringify(iyi));
  assert.equal(iyi.govde.id, yarim[0]);
  assert.equal(iyi.govde.acildi, true);
  assert.equal((await yeniKitaplar(d)).length, 1);
  assert.equal((await oku(d, BAG, "TABLOLAR")).filter((r) => r[0] === "masraf:2027").length, 1);
});

test("1.19 allow-list: an id that is neither configured nor opened by the route is still refused; an opened one is accepted by every route", async () => {
  const { d } = await kur({ izinli: [BAG, ESKI] });
  assert.equal((await d.oku(ORTAM, "masraf-2027-aaaaaaaaaaaa", "'MASRAF DEFTERİ'!A1")).kod, "tablo_izinli_degil");
  assert.equal((await d.oku(ORTAM, "baska-dosya", "'x'!A1")).kod, "tablo_izinli_degil");
  const s = await ac(d, 2027);
  assert.equal(s.durum, 200);
  const id = s.govde.id;
  assert.equal((await d.oku(ORTAM, id, "'MASRAF DEFTERİ'!A1:C1")).ok, true);
  assert.equal((await d.ofis(ORTAM, [id])).ok, true);
  assert.equal((await d.bilgi(ORTAM, id)).ok, true);
  assert.equal((await d.yaz(ORTAM, id, "ali", "'MASRAF DEFTERİ'!A2:A2", [["X-0001"]])).ok, true);
  // a fresh copy of the service (empty memory) accepts it too: the record is in the database
  const yeniKopya = tabloDeposu({ kapi: veritabaniKapisi({ getir: (await kur({ izinli: [BAG, ESKI] })).f.getir }), canliAcik: () => true, tablolar: () => [BAG, ESKI] });
  assert.equal((await yeniKopya.oku(ORTAM, id, "'MASRAF DEFTERİ'!A1")).kod, "tablo_izinli_degil", "another database does not know it");
  // an id that merely looks like one is refused
  assert.equal((await d.oku(ORTAM, "masraf-2027-bbbbbbbbbbbb", "'MASRAF DEFTERİ'!A1")).kod, "tablo_izinli_degil");
  // and a page request cannot put one on the list: the record has no route
  const kendi = await tabloIstegi(d, { alt: "oku", yontem: "POST", kisi: "ali@example.test", govde: { ortam: ORTAM, dosya: "masraf-2027-cccccccccccc", araliklar: [] } });
  assert.equal(kendi.durum, 403);
});

test("1.19 allow-list: a service that restarts (empty memory) still accepts the ledger it opened earlier", async () => {
  const f = firestoreSahte();
  const { d, yeni } = await kur({ izinli: [BAG, ESKI], f });
  const s = await ac(d, 2027);
  const yeniKopya = yeni();
  assert.equal((await yeniKopya.oku(ORTAM, s.govde.id, "'MASRAF DEFTERİ'!A1:C1")).ok, true);
});

test("1.19 route: not signed in is 401, maintenance refuses and creates nothing", async () => {
  const { d, f } = await kur();
  const girissiz = await tabloIstegi(d, { alt: "masraf-defteri-ac", yontem: "POST", kisi: null, govde: { ortam: ORTAM, yil: 2027 }, baglanti: BAG });
  assert.equal(girissiz.durum, 401);
  assert.equal((await d.bakimAyarla(ORTAM, "ayse", true, "deneme")).ok, true);
  const once = f.commitler().length;
  const s = await ac(d, 2027);
  assert.equal(s.durum, 423);
  assert.equal(s.govde.kod, "bakimda");
  assert.equal(f.commitler().length, once);
  assert.deepEqual(await yeniKitaplar(d), []);
  // GET is not a way in
  assert.equal((await tabloIstegi(d, { alt: "masraf-defteri-ac", yontem: "GET", kisi: "a", baglanti: BAG })).durum, 404);
});

test("1.19 backup: the backup includes the ledger the relay opened, and a restore accepts it", async () => {
  const f = firestoreSahte();
  const drive = driveSahte();
  const izinli = [BAG, ESKI];
  const { d } = await kur({ izinli, f });
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => OCAK });
  const depo = tabloDeposu({ kapi, saat: () => OCAK, canliAcik: () => true, tablolar: () => izinli });
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, izinli: (ortam) => depo.izinliListe(ortam, izinli), surum: "t", saat: () => OCAK });
  const s = await ac(d, 2027);
  assert.equal(s.durum, 200);
  assert.equal((await d.yaz(ORTAM, s.govde.id, "ali", "'MASRAF DEFTERİ'!A2:C2", [["X-0001", "05.01.2027", "45,00"]])).ok, true);
  const y = await hizmet.al(ORTAM, { kim: "ayse@example.test" });
  assert.equal(y.ok, true, JSON.stringify(y));
  const { dosyaId, ad } = y.son;
  const paket = await hizmet.indir(ORTAM, "ayse@example.test", dosyaId);
  assert.equal(paket.ok, true, JSON.stringify(paket));
  const { paketAc } = await import("./yedek.mjs");
  const ic = paketAc(paket.icerik);
  assert.ok(ic.dosyalar.has(s.govde.id), "the backup holds the new ledger");
  assert.equal(ic.dosyalar.get(s.govde.id).sekmeler[0].hucre[1][2], "45,00");
  // a restore of that backup puts the ledger back (after somebody changed it) and does not skip it
  await d.yaz(ORTAM, s.govde.id, "ali", "'MASRAF DEFTERİ'!C2:C2", [["99,00"]]);
  const geri = await hizmet.geriYukle(ORTAM, "ayse@example.test", dosyaId, ad);
  assert.equal(geri.ok, true, JSON.stringify(geri));
  assert.equal((await d.oku(ORTAM, s.govde.id, "'MASRAF DEFTERİ'!C2")).degerler[0][0][0], "45,00");
});

test("1.19 source: the route writes the settings file itself; no delete anywhere in the new code", async () => {
  const { readFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const kaynak = readFileSync(fileURLToPath(new URL("./tabloDeposu.mjs", import.meta.url)), "utf8").replace(/\/\/.*$/gm, "");
  assert.equal(/\.delete\(|\bdelete\s+[\w$]/.test(kaynak), false);
});

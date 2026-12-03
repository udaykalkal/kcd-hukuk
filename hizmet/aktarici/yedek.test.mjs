// node --test hizmet/aktarici/yedek.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { beklenenOzeti, tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { zipAc, zipYaz } from "./zip.mjs";
import { fazlaYedekler, geriYukBirlestir, paketAc, paketKur, yedekAdi, yedekDrive, yedekHizmeti } from "./yedek.mjs";

const BAG = "baglantiDosyasi01";
const VERI = "veriDosyasi000001";
const AN = new Date("2026-11-26T07:00:00Z"); // 10:00 in Istanbul

const EKIP = [["AD SOYAD", "E-POSTA", "ROL", "AKTİF"], ["Ayşe Yönetici", "ayse@example.test", "yönetici", "EVET"], ["Eski Üye", "eski@example.test", "üye", "EVET"]];
const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]];
const NUMARALAR = [["TÜR", "TAVAN"], ["D", 10], ["M", 4]];
const DAVALAR = [["KCD NO", "KONU", "ÜCRET"], ["D-0001", "Alacak", 125000], ["D-0002", "=1+1", ""], ["D-0003", "Kira", 0]];

const sekme = (sekmeId, ad, sira, hucre) => ({ sekmeId, ad, sira, satir: 1000, sutun: 26, hucre, yapi: { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } });
const kitap = (ad, sekmeler) => ({ ad, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: sekmeler.map(([id, a, h], i) => sekme(id, a, i, h)) });
const BUYUK = () => kitap("Dosyalar", [[1, "DAVALAR", DAVALAR], [2, "İCRA", [["KCD NO"]]]]);
const AYAR = () => kitap("Büro ayarları", [[11, "EKİP", EKIP], [12, "KLASÖRLER", KLASORLER], [13, "NUMARALAR", NUMARALAR]]);

/** A store over a fake database with the office written in, the backup service over a fake Drive, and a movable clock. */
async function kur({ izinli, sinir, parti, kitaplar = [[BAG, AYAR()], [VERI, BUYUK()]], drive = driveSahte(), f = firestoreSahte(), klasor = YEDEK_KLASORU, an = AN } = {}) {
  const saat = { t: an.getTime() };
  const simdi = () => new Date(saat.t);
  const kapi = veritabaniKapisi({ getir: f.getir, saat: simdi, ...(sinir ? { sinir } : {}) });
  const yeniDepo = () => tabloDeposu({ kapi, saat: simdi, canliAcik: () => true, ...(parti ? { parti } : {}) });
  const depo = yeniDepo();
  for (const [id, k] of kitaplar) assert.equal((await depo.dosyaYaz("deneme", id, "tohum", k)).ok, true);
  const yeniHizmet = (d = depo) => yedekHizmeti({ depo: d, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => klasor, baglanti: () => BAG, ...(izinli ? { izinli: () => izinli } : {}), surum: "kcd-hukuk-00110", saat: simdi });
  return { f, drive, depo, yeniDepo, hizmet: yeniHizmet(), yeniHizmet, saat, kapi, ilerle: (ms) => { saat.t += ms; } };
}
const GUN = 86_400_000;
const al = (o, ek = {}) => o.hizmet.al("deneme", { kim: "ayse@example.test", ...ek });
const oku = async (o, dosya, aralik, depo = o.depo) => (await depo.oku("deneme", dosya, aralik)).degerler[0];
// like the page: the cells are read first and their fingerprint goes with the write (R-21)
const yaz = async (o, dosya, aralik, degerler) => {
  const oku = await o.depo.oku("deneme", dosya, aralik);
  return o.depo.yaz("deneme", dosya, "ayse@example.test", aralik, degerler, oku.ok ? { r: [aralik], h: beklenenOzeti(oku.degerler) } : undefined);
};
const sonDosya = (o) => [...o.drive.dosyalar.values()].at(-1);

// ---------- the file ----------

test("the name is by the day in Istanbul; a second one of the day and a pre-restore one say the time", () => {
  const gece = new Date("2026-11-25T21:30:05Z");
  assert.equal(yedekAdi(gece), "KCD Yedek 2026-11-26.zip");
  assert.equal(yedekAdi(gece, { mevcut: ["KCD Yedek 2026-11-26.zip"] }), "KCD Yedek 2026-11-26 00.30.05.zip");
  assert.equal(yedekAdi(gece, { once: true }), "KCD Yedek 2026-11-26 00.30.05 geri yükleme öncesi.zip");
});

test("a backup is one ZIP of plain JSON files with a note: date, program version, rows per tab; nothing else is written to Google", async () => {
  const o = await kur();
  const r = await al(o);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.son.durum, r.son.ad, r.son.tablo, r.son.satir], ["tamam", "KCD Yedek 2026-11-26 (deneme).zip", 5, 13]);
  const dosya = sonDosya(o);
  assert.deepEqual([dosya.name, dosya.parents], ["KCD Yedek 2026-11-26 (deneme).zip", [YEDEK_KLASORU]]);
  const icerik = zipAc(dosya.icerik);
  const not = JSON.parse(icerik.get("not.json").toString("utf8"));
  assert.deepEqual([not.tur, not.surum, not.tarih, not.ortam], ["kcd-yedek", "kcd-hukuk-00110", AN.toISOString(), "deneme"]);
  const davalar = not.dosyalar.find((d) => d.id === VERI).sekmeler.find((s) => s.ad === "DAVALAR");
  assert.equal(davalar.satir, 4);
  const sayfa = JSON.parse(icerik.get(davalar.yol).toString("utf8"));
  assert.deepEqual(sayfa.satirlar[2], ["D-0002", "=1+1"]);
  assert.equal(sayfa.satirlar[1][2], 125000);
  assert.equal([...icerik.keys()].length, 6);
  // the file goes up as a resumable upload: one POST opens the session, one PUT sends the bytes into it
  assert.ok(o.drive.cagrilar.every((c) => c.yontem === "GET" || c.yontem === "POST" || (c.yontem === "PUT" && /uploadType=resumable&.*upload_id=/.test(c.adres))));
  assert.equal(o.drive.cagrilar.filter((c) => c.yontem === "POST").length, 1);
  assert.equal(o.drive.cagrilar.filter((c) => c.yontem === "PUT").length, 1);
});

test("old accounts and key tabs never enter a backup, and a workbook of only such tabs is left out", async () => {
  const eski = kitap("Hesaplar", [[21, "HESAPLAR", [["ŞİFRE"], ["gizli-sifre-123"]]], [22, "ANAHTARLAR", [["ANAHTAR"], ["sk-ant-gizli-456"]]]]);
  const karisik = kitap("Karışık", [[31, "Anahtarlar", [["x"], ["sk-ant-gizli-789"]]], [32, "NOTLAR", [["n"]]]]);
  const o = await kur({ kitaplar: [[BAG, AYAR()], ["eskiHesapDosyasi01", eski], ["karisikDosya00001", karisik]] });
  assert.equal((await al(o)).ok, true);
  const icerik = zipAc(sonDosya(o).icerik);
  const hepsi = [...icerik].map(([ad, v]) => ad + v.toString("utf8")).join("\n");
  assert.equal(/gizli-|ŞİFRE|HESAPLAR|ANAHTARLAR|eskiHesapDosyasi01/.test(hepsi), false);
  assert.equal(paketAc(sonDosya(o).icerik).dosyalar.size, 2);
});

test("a tampered, cut or foreign file is not accepted as a backup", async () => {
  const o = await kur();
  await al(o);
  const zip = sonDosya(o).icerik;
  const icerik = zipAc(zip);
  const bozuk = (b) => assert.throws(() => paketAc(b), (e) => e.kod === "yedek_bozuk");
  bozuk(Buffer.from("zip değil"));
  bozuk(zipYaz([["baska.json", Buffer.from("{}")]]));
  bozuk(zipYaz([...icerik].slice(0, -1)));
  bozuk(zipYaz([...icerik].map(([ad, v]) => [ad, ad === "not.json" ? v : Buffer.from(v.toString("utf8").replace("Alacak", "Alacek"))])));
});

// ---------- taking it ----------

test("the automatic one runs once per Istanbul day; a person may take another", async () => {
  const o = await kur();
  assert.equal((await al(o, { otomatik: true })).ok, true);
  o.ilerle(3600_000);
  const ikinci = await al(o, { otomatik: true });
  assert.deepEqual([ikinci.ok, ikinci.zaten], [true, true]);
  assert.equal(o.drive.dosyalar.size, 1);
  assert.equal((await al(o)).son.ad, "KCD Yedek 2026-11-26 11.00.00 (deneme).zip");
  o.ilerle(GUN);
  assert.equal((await al(o, { otomatik: true })).son.ad, "KCD Yedek 2026-11-27 (deneme).zip");
  assert.equal(o.drive.dosyalar.size, 3);
});

test("two managers at the same moment make one backup, also from two running copies of the service", async () => {
  const o = await kur();
  const [a, b] = await Promise.all([al(o, { otomatik: true }), al(o, { otomatik: true })]);
  assert.deepEqual([a.ok, b.ok, o.drive.dosyalar.size], [true, true, 1]);
  const p = await kur();
  const diger = p.yeniHizmet(p.yeniDepo());
  const [c, d] = await Promise.all([al(p, { otomatik: true }), diger.al("deneme", { kim: "b@example.test", otomatik: true })]);
  assert.deepEqual([c.ok, d.ok, p.drive.dosyalar.size], [true, true, 1], JSON.stringify([c, d]));
  assert.ok(c.calisiyor || d.calisiyor || c.zaten || d.zaten);
});

test("a run somebody else claimed is waited for; a claim older than 15 minutes is taken over", async () => {
  const o = await kur();
  await o.depo.durumYaz("deneme", "yedek", { calisiyor: { basladi: AN.toISOString(), kim: "b" } }, null);
  assert.deepEqual(await al(o, { otomatik: true }), { ok: true, calisiyor: true });
  o.ilerle(16 * 60_000);
  assert.equal((await al(o, { otomatik: true })).son.durum, "tamam");
});

test("what Drive gives back is compared with the database: a difference is a failed backup, said openly, and tried again", async () => {
  const o = await kur();
  // Drive returns a well-formed backup with one row missing
  o.drive.durum.degistir = (zip) => {
    const { dosyalar } = paketAc(zip);
    dosyalar.get(VERI).sekmeler[0].hucre.pop();
    return paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "deneme" }).zip;
  };
  const r = await al(o, { otomatik: true });
  assert.deepEqual([r.ok, r.kod, r.son.durum, r.son.fark.sekme, r.son.fark.beklenen, r.son.fark.bulunan], [false, "yedek_dogrulanamadi", "dogrulanamadi", "DAVALAR", 4, 3]);
  let d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.son.durum, d.sonBasarili, d.bugunAlindi], ["dogrulanamadi", undefined, false]);
  // unreadable bytes
  o.drive.durum.degistir = () => Buffer.from("bozuk");
  assert.deepEqual([(await al(o, { otomatik: true })).son.durum], ["dogrulanamadi"]);
  // the download itself fails
  o.drive.durum.degistir = null;
  o.drive.durum.indir = 500;
  assert.equal((await al(o, { otomatik: true })).son.durum, "dogrulanamadi");
  o.drive.durum.indir = 200;
  o.ilerle(60_000);
  const iyi = await al(o, { otomatik: true });
  assert.equal(iyi.son.durum, "tamam");
  d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.sonBasarili.ad, d.bugunAlindi], [iyi.son.ad, true]);
  assert.equal(o.drive.dosyalar.size, 4, "a failed file stays: nothing is removed");
});

test("a changed cell with the same row count is also a failed backup", async () => {
  const o = await kur();
  o.drive.durum.degistir = (zip) => {
    const { dosyalar } = paketAc(zip);
    dosyalar.get(VERI).sekmeler[0].hucre[1] = ["D-0001", "Alacak", 1];
    return paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "deneme" }).zip;
  };
  assert.equal((await al(o)).kod, "yedek_dogrulanamadi");
});

test("Drive failures and a missing folder are recorded as failed backups; the last good one stays the last good one", async () => {
  const o = await kur();
  const iyi = await al(o);
  o.ilerle(GUN);
  for (const [alan, durum, kod] of [["yukle", 403, "yedek_yazilamadi"], ["yukle", 500, "baglanti_yok"], ["liste", 404, "yedek_klasoru_yok"], ["yukle", 429, "kota"]]) {
    o.drive.durum[alan] = durum;
    const r = await al(o, { otomatik: true });
    assert.deepEqual([r.ok, r.kod, r.son.durum], [false, kod, "basarisiz"], `${alan} ${durum}`);
    o.drive.durum[alan] = 200;
  }
  const d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.sonBasarili.ad, d.son.durum, d.bugunAlindi], [iyi.son.ad, "basarisiz", false]);
  const yok = await kur({ klasor: null });
  assert.equal((await al(yok)).kod, "yedek_klasoru_yok");
  assert.equal(yok.drive.dosyalar.size, 0);
  const bos = await kur({ kitaplar: [] });
  assert.equal((await al(bos)).kod, "yedek_bos");
});

test("16-S-07: a backup above 5 MB goes up by a resumable upload and is read back whole; one above the limit is refused aloud, never cut", async () => {
  const satirlar = Array.from({ length: 2600 }, () => [randomBytes(2400).toString("base64")]);
  const o = await kur({ kitaplar: [[BAG, AYAR()], [VERI, kitap("Büyük", [[1, "B", satirlar]])]] });
  const r = await al(o);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(sonDosya(o).icerik.length > 5_000_000, "the zip is above the old 5 MB limit");
  assert.equal(r.son.durum, "tamam");
  assert.equal(o.drive.dosyalar.size, 1);
  // the limit itself (lowered here so the test stays small): refused with its own code, nothing sent
  const kucuk = await kur({ kitaplar: [[BAG, AYAR()], [VERI, kitap("Büyük", [[1, "B", satirlar.slice(0, 300)]])]] });
  const dar = yedekHizmeti({ depo: kucuk.depo, drive: yedekDrive({ iste: kucuk.drive.iste, bekle: async () => {}, sinir: 100_000 }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, saat: () => new Date(kucuk.saat.t) });
  const red = await dar.al("deneme", { kim: "ayse@example.test" });
  assert.deepEqual([red.ok, red.kod], [false, "yedek_cok_buyuk"]);
  assert.equal(kucuk.drive.dosyalar.size, 0);
  assert.equal(kucuk.drive.cagrilar.some((c) => c.yontem === "POST" || c.yontem === "PUT"), false);
});

test("16-S-07: a resumable upload that fails says why and is never sent twice (2.19.2: a small zip then goes up in one piece, the file once)", async () => {
  const o = await kur();
  o.drive.durum.yukleBayt = 500; // the session opens, the bytes are refused with an error status: no file exists
  const r = await al(o);
  assert.equal(r.ok, true);
  assert.equal(o.drive.cagrilar.filter((c) => c.yontem === "PUT").length, 1, "no second attempt on the session");
  assert.equal(o.drive.dosyalar.size, 1, "one file, written by the single-piece route");
  assert.equal(r.son.yol, "tek-parca");
});
test("2.19.2: a zip above 5 MB has no single-piece route: the refused bytes are a failed backup that says the step and the status, nothing is sent twice", async () => {
  const o = await kur({ sinir: undefined });
  o.drive.durum.yukleBayt = 500;
  const buyuk = yedekDrive({ iste: o.drive.iste, bekle: async () => {}, sinir: 50_000_000 });
  const hizmet = yedekHizmeti({ depo: o.depo, drive: { ...buyuk, yukle: (k, ad, zip, not) => buyuk.yukle(k, ad, Buffer.concat([zip, Buffer.alloc(5_100_000, 1)]), not) }, klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "x", saat: () => AN });
  const r = await hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.deepEqual([r.ok, r.kod, r.adim, r.http], [false, "baglanti_yok", "bayt", 500]);
  assert.equal(o.drive.cagrilar.filter((c) => c.yontem === "PUT").length, 1);
  assert.equal(o.drive.cagrilar.filter((c) => /multipart/.test(c.adres)).length, 0);
  assert.equal(o.drive.dosyalar.size, 0);
});

test("a backup spends a handful of database writes, and is still taken when the day's write ceiling is reached", async () => {
  const o = await kur();
  const once = o.kapi.kota().yazilan;
  await al(o);
  assert.ok(o.kapi.kota().yazilan - once <= 4, String(o.kapi.kota().yazilan - once));
  const dar = await kur({ sinir: o.kapi.kota().yazilan - 4 });
  assert.equal(dar.kapi.kota().kalan < 3, true);
  const r = await al(dar);
  assert.deepEqual([r.ok, r.son.durum, r.durumYazilamadi, dar.drive.dosyalar.size], [true, "tamam", true, 1]);
});

// ---------- status, list, download ----------

test("status: rows per table, last write, and the monthly reminder to download a copy", async () => {
  const o = await kur();
  let d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.ok, d.sonBasarili, d.indirmeGerekli, d.bakim.acik], [true, undefined, false, false]);
  assert.ok(Date.parse(d.sonYazma) > 0);
  assert.deepEqual(d.tablolar.find((t) => t.ad === "DAVALAR"), { kitap: "Dosyalar", ad: "DAVALAR", satir: 3 });
  const r = await al(o);
  d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.indirmeGerekli, d.sonIndirme, d.gecmis], [true, undefined, undefined]);
  const i = await o.hizmet.indir("deneme", "ayse@example.test", r.son.dosyaId);
  assert.deepEqual([i.ok, i.ad], [true, r.son.ad]);
  assert.ok(i.icerik.equals(sonDosya(o).icerik));
  d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.indirmeGerekli, d.sonIndirme.kim, d.sonIndirme.ad], [false, "ayse@example.test", r.son.ad]);
  o.ilerle(30 * GUN);
  assert.equal((await o.hizmet.durum("deneme")).indirmeGerekli, false);
  o.ilerle(GUN);
  assert.equal((await o.hizmet.durum("deneme")).indirmeGerekli, true);
});

test("the list and the download know only this program's backup files in the office's backup folder", async () => {
  const o = await kur();
  const r = await al(o);
  const yabanci = o.drive.ekle("Müvekkil listesi.xlsx", "x");
  o.drive.ekle("KCD Yedek notlarım.zip", "x");
  const baskaKlasor = o.drive.ekle("KCD Yedek 2026-01-01.zip", "x", "1BaskaKlasor000001");
  const l = await o.hizmet.liste("deneme");
  assert.deepEqual(l.yedekler.map((y) => [y.id, y.durum, y.fazla]), [[r.son.dosyaId, "tamam", false]]);
  for (const id of [yabanci, baskaKlasor, "yok00000000000", undefined]) assert.equal((await o.hizmet.indir("deneme", "a", id)).kod, "yedek_yok");
  o.drive.durum.degistir = () => Buffer.from("bozuk");
  assert.equal((await o.hizmet.indir("deneme", "a", r.son.dosyaId)).kod, "yedek_bozuk");
});

test("surplus: all of 30 days stay, then one per month for a year; nothing foreign is ever listed; the newest good one stays", () => {
  const d = (id, ad, durum = "tamam") => ({ id, ad, durum });
  const dosyalar = [
    d("a", "KCD Yedek 2026-11-26.zip"),
    d("b", "KCD Yedek 2026-10-29.zip"), // 28 days
    d("c", "KCD Yedek 2026-10-20.zip"), // older: October's latest good one
    d("c2", "KCD Yedek 2026-10-21.zip", "dogrulanamadi"),
    d("c3", "KCD Yedek 2026-10-05.zip"),
    d("e", "KCD Yedek 2026-09-10.zip"),
    d("e2", "KCD Yedek 2026-09-10 18.00.00 geri yükleme öncesi.zip"),
    d("f", "KCD Yedek 2025-12-01.zip", null), // not in the history: counts
    d("g", "KCD Yedek 2025-11-01.zip"), // over a year
    d("x", "başka dosya.zip"),
  ];
  assert.deepEqual([...fazlaYedekler(dosyalar, "2026-11-26")].sort(), ["c2", "c3", "e2", "g"]);
  assert.deepEqual([...fazlaYedekler([d("g", "KCD Yedek 2024-01-01.zip")], "2026-11-26")], []);
});

// ---------- restore ----------

/** An office with one backup, then changed: records edited and added, numbers taken, the team changed, a new tab. */
async function degismis(ek) {
  const o = await kur(ek);
  const r = await al(o);
  assert.equal(r.ok, true);
  o.ilerle(3600_000);
  await yaz(o, VERI, "'DAVALAR'!B2:B4", [["SONRADAN"], ["SONRADAN"], ["SONRADAN"]]);
  await yaz(o, VERI, "'DAVALAR'!A5:B5", [["D-0011", "yedekten sonra açıldı"]]);
  assert.equal((await o.depo.numaraAl("deneme", BAG, "a", "D", 5, 0)).son, 15);
  assert.equal((await o.depo.numaraAl("deneme", BAG, "a", "T", 2, 0)).son, 2);
  await yaz(o, BAG, "'EKİP'!A3:D4", [["Eski Üye", "eski@example.test", "üye", "HAYIR"], ["Yeni Yönetici", "yeni@example.test", "yönetici", "EVET"]]);
  assert.equal((await o.depo.duzenle("deneme", VERI, "a", [{ addSheet: { properties: { sheetId: 99, title: "YENİ SEKME" } } }])).ok, true);
  await yaz(o, VERI, "'YENİ SEKME'!A1", [["sonradan sekme"]]);
  o.ilerle(3600_000);
  return { o, yedek: r.son };
}

test("restore brings the records back, keeps who may sign in and the number counters, saves what was there first", async () => {
  const { o, yedek } = await degismis();
  const oncekiYazmalar = o.f.commitler().length;
  const r = await o.hizmet.geriYukle("deneme", "ayse@example.test", yedek.dosyaId, yedek.ad);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(r.once, /^KCD Yedek 2026-11-26 \d\d\.\d\d\.\d\d \(deneme\) geri yükleme öncesi\.zip$/);
  const taze = o.yeniDepo(); // as the database holds it, not as this process remembers it
  assert.deepEqual(await oku(o, VERI, "'DAVALAR'!A1:C10", taze), [["KCD NO", "KONU", "ÜCRET"], ["D-0001", "Alacak", 125000], ["D-0002", "=1+1"], ["D-0003", "Kira", 0]]);
  assert.deepEqual(await oku(o, VERI, "'YENİ SEKME'!A1", taze), [["sonradan sekme"]], "a tab born after the backup stays");
  const ekip = await oku(o, BAG, "'EKİP'!A1:D10", taze);
  assert.deepEqual([ekip.length, ekip[2][3], ekip[3][1]], [4, "HAYIR", "yeni@example.test"]);
  assert.deepEqual(await oku(o, BAG, "'NUMARALAR'!A1:B10", taze), [["TÜR", "TAVAN"], ["D", 15], ["M", 4], ["T", 2]]);
  assert.equal((await taze.numaraAl("deneme", BAG, "a", "D", 1, 0)).son, 16);
  // the pre-restore file really holds the changed state
  const once = [...o.drive.dosyalar.values()].find((f) => f.name === r.once);
  assert.deepEqual(paketAc(once.icerik).dosyalar.get(VERI).sekmeler[0].hucre[4], ["D-0011", "yedekten sonra açıldı"]);
  // writes work again, and the history says what happened
  assert.equal((await yaz(o, VERI, "'DAVALAR'!B2", [["yeni"]])).ok, true);
  assert.ok(o.f.koleksiyon("deneme", "gecmis").some(([, a]) => a.islem?.stringValue === "geri_yukle"));
  const d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.bakim.acik, d.sonGeriYukleme.durum, d.sonGeriYukleme.ad], [false, "tamam", yedek.ad]);
  assert.ok(o.f.commitler().length > oncekiYazmalar);
  assert.ok(o.drive.cagrilar.every((c) => c.yontem === "GET" || c.yontem === "POST" || (c.yontem === "PUT" && /uploadType=resumable&.*upload_id=/.test(c.adres))));
});

test("restore of an ordinary office is one single commit: all of it or none of it", async () => {
  const { o, yedek } = await degismis();
  const bas = o.f.commitler().length;
  assert.equal((await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad)).ok, true);
  const kayitYazan = o.f.commitler().slice(bas).filter((c) => c.govde.writes.some((w) => w.update?.name.includes("/tablo/")));
  assert.equal(kayitYazan.length, 1);
});

test("restore undone by restoring the file saved just before it", async () => {
  const { o, yedek } = await degismis();
  const r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  const once = [...o.drive.dosyalar.values()].find((f) => f.name === r.once);
  o.ilerle(60_000);
  assert.equal((await o.hizmet.geriYukle("deneme", "a", once.id, once.name)).ok, true);
  assert.deepEqual((await oku(o, VERI, "'DAVALAR'!A5:B5"))[0], ["D-0011", "yedekten sonra açıldı"]);
});

test("restore into an empty database (the day the database is lost) brings everything, the team included", async () => {
  const o = await kur();
  const r = await al(o);
  const yeni = await kur({ drive: o.drive, kitaplar: [], an: new Date(AN.getTime() + GUN) });
  // nothing there to save first: an empty database has no state to lose
  const g = await yeni.hizmet.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, true, JSON.stringify(g));
  const taze = yeni.yeniDepo();
  assert.deepEqual(await oku(yeni, BAG, "'EKİP'!A1:D3", taze), EKIP);
  assert.deepEqual(await oku(yeni, VERI, "'DAVALAR'!A4:C4", taze), [["D-0003", "Kira", 0]]);
});

test("restore asks for the exact name, the right environment and an undamaged file; otherwise nothing at all changes", async () => {
  const { o, yedek } = await degismis();
  const commit = o.f.commitler().length;
  const dene = (id, onay, ortam = "deneme") => o.hizmet.geriYukle(ortam, "a", id, onay);
  assert.equal((await dene(yedek.dosyaId, "evet")).kod, "onay_gerekli");
  assert.equal((await dene(yedek.dosyaId, undefined)).kod, "onay_gerekli");
  assert.equal((await dene("yok00000000000", yedek.ad)).kod, "yedek_yok");
  o.drive.durum.degistir = () => Buffer.from("bozuk");
  assert.equal((await dene(yedek.dosyaId, yedek.ad)).kod, "yedek_bozuk");
  o.drive.durum.degistir = null;
  const { dosyalar } = paketAc(sonDosya(o).icerik);
  const canli = o.drive.ekle("KCD Yedek 2026-11-20.zip", paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "canli" }).zip);
  assert.equal((await dene(canli, "KCD Yedek 2026-11-20.zip")).kod, "yedek_ortam");
  assert.equal(o.f.commitler().length, commit);
});

test("if the state before the restore cannot be saved, nothing is restored and writing opens again", async () => {
  const { o, yedek } = await degismis();
  o.drive.durum.yukle = 403;
  const r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([r.ok, r.kod, r.neden, r.yarim], [false, "yedek_once_alinamadi", "yedek_yazilamadi", undefined]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "SONRADAN");
  assert.equal((await yaz(o, VERI, "'DAVALAR'!B2", [["açık"]])).ok, true);
});

test("16-S-07: a current office too big for the pre-restore copy no longer blocks a restore: the administrator is told and must accept", async () => {
  const { o, yedek } = await degismis();
  // the copy of what is there now would be above the limit of this door (lowered here so the test stays small)
  const dar = (a) => yedekHizmeti({ depo: o.depo, drive: yedekDrive({ iste: o.drive.iste, bekle: async () => {}, sinir: 1500 }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, saat: () => new Date(o.saat.t), ...a });
  const once = o.drive.dosyalar.size;
  // without the acceptance: nothing is restored, the reason is plain, writing is open again
  const red = await dar().geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([red.ok, red.kod, red.neden, red.yarim], [false, "yedek_once_alinamadi", "yedek_cok_buyuk", undefined]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "SONRADAN");
  assert.equal((await o.depo.bakimOku("deneme")).acik, false);
  assert.equal(o.drive.dosyalar.size, once);
  // another reason for a failed pre-restore copy is never skipped, even when the administrator accepted
  o.drive.durum.yukle = 403;
  const baska = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad, { onceYedeksiz: true });
  assert.deepEqual([baska.ok, baska.kod, baska.neden], [false, "yedek_once_alinamadi", "yedek_yazilamadi"]);
  o.drive.durum.yukle = 200;
  // with it: the pre-restore copy is skipped, the restore is done and checked, and the answer says so
  const ok = await dar().geriYukle("deneme", "a", yedek.dosyaId, yedek.ad, { onceYedeksiz: true });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual([ok.onceYedekAtlandi, ok.once], [true, undefined]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "Alacak");
  assert.equal(o.drive.dosyalar.size, once);
  assert.equal((await o.depo.bakimOku("deneme")).acik, false);
});

test("a restore the day's write ceiling cannot carry is refused before the first write", async () => {
  const a = await degismis();
  const { o, yedek } = await degismis({ sinir: a.o.kapi.kota().yazilan + 12 });
  const r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([r.ok, r.kod], [false, "gunluk_sinir"]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "SONRADAN");
  assert.equal((await o.depo.bakimOku("deneme")).acik, false);
});

test("a restore that writes nothing leaves the office open; one that stops half-way keeps writing frozen and says so; repeating it finishes", async () => {
  // small commits, so that a restore is more than one
  const { o, yedek } = await degismis({ parti: { yazma: 2 } });
  const kirik = (kacinci) => {
    let n = 0;
    const asil = o.kapi.yazdir.bind(o.kapi);
    o.kapi.yazdir = async (yap) => {
      let kayit = false;
      yap("k").forEach((w) => { if (w.update?.name.includes("/tablo/")) kayit = true; });
      if (kayit && ++n === kacinci) return { ok: false, kod: "baglanti_yok" };
      return asil(yap);
    };
    return () => { o.kapi.yazdir = asil; };
  };
  let duzelt = kirik(1);
  let r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([r.ok, r.kod, r.yarim], [false, "baglanti_yok", undefined]);
  assert.equal((await o.depo.bakimOku("deneme")).acik, false);
  duzelt();
  o.ilerle(60_000);
  // 19-S-04 (replaces "stops half-way keeps writing frozen"): a restore that stops before its LAST commit has written only unpointed versions,
  // which no reader sees: nothing changed, the office stays open, and the same restore can simply be run again
  duzelt = kirik(3);
  r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([r.ok, r.kod, r.yarim], [false, "baglanti_yok", undefined], JSON.stringify(r));
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "SONRADAN");
  assert.equal((await o.depo.bakimOku("deneme")).acik, false);
  duzelt();
  o.ilerle(60_000);
  // the last commit goes through but its answer is lost: what is there is not known, so writing stays frozen and it is said (the old test's case)
  duzelt = (() => {
    const asil = o.kapi.yazdir.bind(o.kapi);
    o.kapi.yazdir = async (yap) => {
      const y = await asil(yap);
      return y.ok && yap("k").some((w) => w.update?.name.includes("/tabloDurum/surum") && w.update.fields.parcaSurumu) ? { ok: false, kod: "baglanti_yok" } : y;
    };
    return () => { o.kapi.yazdir = asil; };
  })();
  r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.deepEqual([r.ok, r.yarim], [false, true], JSON.stringify(r));
  assert.match(r.once, /geri yükleme öncesi/);
  assert.equal((await yaz(o, VERI, "'DAVALAR'!B2", [["x"]])).kod, "bakimda");
  let d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.bakim.acik, d.bakim.neden, d.sonGeriYukleme.durum], [true, "geri_yukleme", "yarim"]);
  duzelt();
  o.ilerle(60_000);
  r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.equal(r.ok, true, JSON.stringify(r));
  d = await o.hizmet.durum("deneme");
  assert.deepEqual([d.bakim.acik, d.sonGeriYukleme.durum], [false, "tamam"]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2"))[0][0], "Alacak");
});

test("maintenance a person switched on stays on after a restore", async () => {
  const { o, yedek } = await degismis();
  assert.equal((await o.hizmet.bakim("deneme", "a", true)).ok, true);
  assert.equal((await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad)).ok, true);
  assert.deepEqual([(await o.depo.bakimOku("deneme")).acik, (await o.depo.bakimOku("deneme")).neden], [true, "elle"]);
});

test("merge: an empty or missing team today does not lock anyone out; sheet numbers never collide", () => {
  const simdi = new Map([[BAG, kitap("A", [[11, "EKİP", [["E-POSTA", "AKTİF"], ["a@x.test", "HAYIR"]]], [1, "YENİ", [["y"]]]])]]);
  const yedek = new Map([[BAG, kitap("A", [[1, "EKİP", [["E-POSTA", "AKTİF"], ["geri@x.test", "EVET"]]]])]]);
  const s = geriYukBirlestir(simdi, yedek, BAG).get(BAG).sekmeler;
  assert.equal(s.find((x) => x.ad === "EKİP").hucre[1][0], "geri@x.test");
  assert.equal(new Set(s.map((x) => x.sekmeId)).size, 2);
});

test("GÜVENLİK: the backup writer has no way to delete, rename or overwrite a Drive file", () => {
  const kaynak = readFileSync(fileURLToPath(new URL("./yedek.mjs", import.meta.url)), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(/DELETE|PATCH|\.delete\(|\bdelete\s+[\w$]|trashed:\s*true|trash\(|\/trash/.test(kaynak), false);
  // 16-S-07: one PUT exists, only to send bytes into a resumable session of a NEW file; the relay's guarded door allows it for nothing else
  assert.equal(kaynak.match(/PUT\b/g)?.length, 1);
  assert.match(kaynak, /const OTURUMA_BAYT = "PUT"/);
  assert.equal((kaynak.match(/OTURUMA_BAYT/g) ?? []).length, 3);
  assert.equal(/fetch\(/.test(kaynak), false, "every request goes through the relay's guarded door");
  assert.equal(/secretmanager|anahtarDeposu|spreadsheets|sheets\.googleapis/i.test(kaynak), false);
});

// ---------- environment names, permitted files only ----------

const EKSTRA = "ekstraDosya000001";
const tekil = (o) => o.drive.dosyalar;

test("the file name carries the environment; old names are still read", () => {
  assert.equal(yedekAdi(AN, { ortam: "canli" }), "KCD Yedek 2026-11-26 (canli).zip");
  assert.equal(yedekAdi(AN, { ortam: "canli", mevcut: ["KCD Yedek 2026-11-26 (canli).zip"] }), "KCD Yedek 2026-11-26 10.00.00 (canli).zip");
  assert.equal(yedekAdi(AN, { ortam: "canli", once: true }), "KCD Yedek 2026-11-26 10.00.00 (canli) geri yükleme öncesi.zip");
  assert.equal(yedekAdi(AN), "KCD Yedek 2026-11-26.zip");
});

test("the list shows this environment's backups only; an old name only when this environment's history knows it", async () => {
  const o = await kur();
  const r = await al(o);
  assert.match(r.son.ad, /\(deneme\)\.zip$/);
  const { dosyalar } = paketAc(sonDosya(o).icerik);
  o.drive.ekle("KCD Yedek 2026-11-20 (canli).zip", paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "canli" }).zip);
  o.drive.ekle("KCD Yedek 2026-11-19.zip", paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "deneme" }).zip); // old name, unknown to the history
  const l = await o.hizmet.liste("deneme");
  assert.deepEqual(l.yedekler.map((y) => y.id), [r.son.dosyaId]);
});

test("after the move to canli, the backups made as deneme stay this office's own; the old trial copy's canli files never do", async () => {
  const o = await kur({ izinli: [BAG, VERI] });
  const once = (await al(o)).son; // made while the office worked in deneme
  const { dosyalar } = paketAc(sonDosya(o).icerik);
  const ekle = (ad, ortam) => o.drive.ekle(ad, paketKur(dosyalar, { zaman: AN, surum: "x", ortam }).zip);
  const eskiKopya = ekle("KCD Yedek 2026-11-27 (canli).zip", "canli"); // the unused copy: stale records
  const yeni = ekle("KCD Yedek 2026-11-28 (canli).zip", "canli");
  const l = await o.hizmet.liste("canli");
  assert.deepEqual(l.yedekler.map((y) => y.id).sort(), [once.dosyaId, yeni].sort());
  const commit = o.f.commitler().length;
  assert.equal((await o.hizmet.geriYukle("canli", "a", eskiKopya, "KCD Yedek 2026-11-27 (canli).zip")).kod, "yedek_ortam");
  assert.equal(o.f.commitler().length, commit);
  const r = await o.hizmet.geriYukle("canli", "a", once.dosyaId, once.ad);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal((await o.depo.oku("canli", VERI, "'DAVALAR'!B2")).degerler[0][0][0], "Alacak");
  // and the other way round stays shut: a canli backup never comes back into deneme
  assert.equal((await o.hizmet.geriYukle("deneme", "a", yeni, "KCD Yedek 2026-11-28 (canli).zip")).kod, "yedek_ortam");
});

// the office's backups once went into a folder that sat in the Drive trash: reported as verified, then gone with the trash
test("no backup goes into a folder that is in the trash or gone, and the list says so instead of looking empty", async () => {
  for (const [klasor, kod] of [["copte", "yedek_klasoru_copte"], ["yok", "yedek_klasoru_yok"]]) {
    const o = await kur();
    o.drive.durum.klasor = klasor;
    const r = await al(o);
    assert.deepEqual([r.son?.durum ?? r.durum, r.son?.hata ?? r.kod ?? r.hata], ["basarisiz", kod], JSON.stringify(r));
    assert.equal(o.drive.cagrilar.some((c) => c.yontem === "POST"), false);
    assert.equal((await o.hizmet.liste("deneme")).kod, kod);
  }
});

test("restore of a clean backup of the permitted files works and says nothing was skipped", async () => {
  const o = await kur({ izinli: [BAG, VERI] });
  const yedek = (await al(o)).son;
  await yaz(o, VERI, "'DAVALAR'!B2", [["degisti"]]);
  const r = await o.hizmet.geriYukle("deneme", "a", yedek.dosyaId, yedek.ad);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.atlanan, r.atlananAd], [0, []]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2", o.yeniDepo()))[0][0], "Alacak");
  assert.equal((await o.hizmet.durum("deneme")).bakim.acik, false);
});

test("a backup holds only the permitted files; one with an extra file is restored, the extra file skipped and counted", async () => {
  const o = await kur({ izinli: [BAG, VERI] });
  // a backup made by an older run that held a file this relay does not open
  const anlik = await o.depo.anlik("deneme");
  const genis = new Map(anlik);
  genis.set(EKSTRA, kitap("Eski deneme dosyası", [[1, "X", [["a"], ["b"]]]]));
  const id = o.drive.ekle("KCD Yedek 2026-11-20 (deneme).zip", paketKur(genis, { zaman: AN, surum: "x", ortam: "deneme" }).zip);
  assert.equal(paketAc(tekil(o).get(id).icerik).dosyalar.size, 3);
  const yeni = (await al(o)).son; // a new backup leaves the extra file out (it is not in the database here, but permitted-only is also enforced)
  assert.equal(paketAc(tekil(o).get(yeni.dosyaId).icerik).dosyalar.has(EKSTRA), false);
  await yaz(o, VERI, "'DAVALAR'!B2", [["degisti"]]);
  const r = await o.hizmet.geriYukle("deneme", "a", id, "KCD Yedek 2026-11-20 (deneme).zip");
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.atlanan, r.atlananAd], [1, ["Eski deneme dosyası"]]);
  assert.equal((await oku(o, VERI, "'DAVALAR'!B2", o.yeniDepo()))[0][0], "Alacak");
  assert.equal((await o.hizmet.durum("deneme")).bakim.acik, false);
});

test("a backup taken while the database holds an unpermitted file leaves that file out", async () => {
  const o = await kur({ izinli: [BAG, VERI], kitaplar: [[BAG, AYAR()], [VERI, BUYUK()]] });
  const tum = await kur({ kitaplar: [[BAG, AYAR()], [VERI, BUYUK()], [EKSTRA, kitap("Ekstra", [[1, "X", [["a"], ["b"]]]])]] });
  // same database, relay that permits only two files
  const dar = tum.yeniHizmet(tum.depo);
  const dar2 = yedekHizmeti({ depo: tum.depo, drive: yedekDrive({ iste: tum.drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, izinli: () => [BAG, VERI], surum: "x", saat: () => AN });
  void dar; void o;
  const r = await dar2.al("deneme", { kim: "a" });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([...paketAc([...tum.drive.dosyalar.values()].at(-1).icerik).dosyalar.keys()].sort(), [BAG, VERI].sort());
});

test("restore is all or nothing for the permitted files: a damaged permitted file writes nothing and names the file", async () => {
  const o = await kur({ izinli: [BAG, VERI] });
  const { dosyalar } = paketAc(await sonDosyaOlustur(o));
  dosyalar.get(VERI).sekmeler.push({ ...dosyalar.get(VERI).sekmeler[0], ad: "KOPYA" }); // two tabs with one number
  const id = o.drive.ekle("KCD Yedek 2026-11-21 (deneme).zip", paketKur(dosyalar, { zaman: AN, surum: "x", ortam: "deneme" }).zip);
  const commit = o.f.commitler().length;
  const r = await o.hizmet.geriYukle("deneme", "a", id, "KCD Yedek 2026-11-21 (deneme).zip");
  assert.deepEqual([r.ok, r.kod, r.dosya], [false, "yedek_dosya_bozuk", "Dosyalar"]);
  assert.equal(o.f.commitler().length, commit, "nothing written, maintenance never switched on");
  assert.equal((await o.hizmet.durum("deneme")).bakim.acik, false);
});

test("a backup with no permitted file at all is refused with a clear code and nothing changes", async () => {
  const o = await kur({ izinli: [BAG, VERI] });
  const id = o.drive.ekle("KCD Yedek 2026-11-21 (deneme).zip", paketKur(new Map([[EKSTRA, kitap("Ekstra", [[1, "X", [["a"], ["b"]]]])]]), { zaman: AN, surum: "x", ortam: "deneme" }).zip);
  const commit = o.f.commitler().length;
  const r = await o.hizmet.geriYukle("deneme", "a", id, "KCD Yedek 2026-11-21 (deneme).zip");
  assert.deepEqual([r.ok, r.kod], [false, "yedek_izinli_yok"]);
  assert.equal(o.f.commitler().length, commit);
});

async function sonDosyaOlustur(o) {
  await al(o);
  return sonDosya(o).icerik;
}

// ---------- 2.19.2: the live backup stopped (drive_yasak): the session address of Google is not the fake's old one ----------

test("2.19.2: the session address of Google's real shape (a long session id, upload_protocol) is accepted: the reproduction of the live fault", async () => {
  const o = await kur();
  const r = await al(o);
  assert.equal(r.ok, true);
  assert.equal(r.son.yol, "oturumlu");
  const put = o.drive.cagrilar.find((c) => c.yontem === "PUT");
  assert.ok(put && /upload_protocol=resumable/.test(put.adres) && new URL(put.adres).searchParams.get("upload_id").length > 150);
});

test("2.19.2: the session is refused, or its address is unusable: the small zip goes up in one piece, once, and the record says so", async () => {
  for (const ayar of [(d) => { d.durum.oturum = 500; }, (d) => { d.durum.konum = () => "https://www.googleapis.com/upload/drive/v3/files/1AbCdEf?uploadType=resumable&upload_id=abcdefghij"; }]) {
    const o = await kur();
    ayar(o.drive);
    const r = await al(o);
    assert.equal(r.ok, true);
    assert.equal(r.son.yol, "tek-parca");
    assert.equal(o.drive.dosyalar.size, 1);
    assert.equal(o.drive.cagrilar.filter((c) => c.yontem === "PUT").length, 0);
    assert.equal(o.drive.cagrilar.filter((c) => /multipart/.test(c.adres)).length, 1);
    assert.equal(r.son.oturumHatasi.adim, "oturum");
  }
});

test("2.19.2: the door refuses the bytes: single-piece fallback; the record names the step and the KEYS and length of the refused address, never its values", async () => {
  const o = await kur();
  o.drive.durum.konum = (kimlik) => `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${kimlik}&upload_protocol=resumable#parca`;
  const r = await al(o);
  assert.equal(r.ok, true);
  assert.equal(r.son.yol, "tek-parca");
  assert.deepEqual([r.son.oturumHatasi.adim, r.son.oturumHatasi.kod], ["bayt", "drive_yasak"]);
  assert.deepEqual(r.son.oturumHatasi.oturumAnahtarlari, ["uploadType", "upload_id", "upload_protocol"]);
  assert.ok(r.son.oturumHatasi.kimlikUzunlugu > 150);
  assert.equal(JSON.stringify(r.son).includes("AbCd_Ef"), false, "no session id value on the record");
});

test("2.19.2: after the bytes were answered 2xx there is NO second route (a file may exist), and a big zip has none at all", async () => {
  const o = await kur();
  o.drive.durum.baytIdsiz = true;
  const r = await al(o);
  assert.deepEqual([r.ok, r.kod, r.adim], [false, "baglanti_yok", "bayt"]);
  assert.equal(o.drive.cagrilar.filter((c) => /multipart/.test(c.adres)).length, 0);
  // a refused door with a zip above 5 MB: failed, with the diagnostic, nothing sent twice
  const p = await kur();
  p.drive.durum.konum = (kimlik) => `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${kimlik}&upload_protocol=resumable#parca`;
  const buyuk = yedekDrive({ iste: p.drive.iste, bekle: async () => {} });
  const hizmet = yedekHizmeti({ depo: p.depo, drive: { ...buyuk, yukle: (k, ad, zip, not) => buyuk.yukle(k, ad, Buffer.concat([zip, Buffer.alloc(5_100_000, 1)]), not) }, klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "x", saat: () => AN });
  const q = await hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.deepEqual([q.ok, q.kod, q.adim, q.son.adim], [false, "drive_yasak", "bayt", "bayt"]);
  assert.deepEqual(q.son.oturumAnahtarlari, ["uploadType", "upload_id", "upload_protocol"]);
  assert.equal(p.drive.dosyalar.size, 0);
});

test("2.19.2: every failed backup names the step it stopped in", async () => {
  const o = await kur();
  o.drive.durum.indir = 500; // read-back fails (the file was written)
  const r = await al(o);
  assert.deepEqual([r.ok, r.kod, r.son.adim], [false, "baglanti_yok", "geri-okuma"]);
  const p = await kur({ klasor: null });
  const q = await al(p);
  assert.deepEqual([q.kod, q.son.adim], ["yedek_klasoru_yok", "klasor"]);
  const l = await kur();
  l.drive.durum.liste = 500;
  assert.equal((await al(l)).son.adim, "liste");
  const f = await kur();
  f.drive.durum.degistir = (b) => b.subarray(0, 10); // a cut file: it cannot be opened
  assert.equal((await al(f)).son.adim, "geri-okuma");
});

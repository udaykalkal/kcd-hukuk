// node --test hizmet/aktarici/temizlik.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { SILINECEK, temizle, temizlik } from "./temizlik.mjs";

const BAG = "baglantiDosyasi01";
const ID = { dosya: "dosyaDosyasi00001", "duruşma": "durusmaDosyasi001", "müvekkil": "muvekkilDosyasi01", gelir: "gelirDosyasi00001", "masraf:2026": "masrafDosyasi0001", "uygulama kayıtları": "uygulamaDosyasi01" };
const YAPI = { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} };
const kitap = (ad, sekmeler) => ({ ad: `KOPYA - ${ad}`, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: sekmeler.map(([sekmeId, a, hucre], sira) => ({ sekmeId, ad: a, sira, satir: 5, sutun: 8, hucre, yapi: YAPI })) });

const DURUSMA = ["TARİH", "KCD NO", "DOSYA KCD NO", "TAKVİM KİMLİĞİ"];
const LISTE = { "dosya/DAVALAR": ["D-9001"], "müvekkil/MÜVEKKİLLER": ["M-0003"], "duruşma/DURUŞMALAR": ["E-0004-kk"], "uygulama kayıtları/ETKİNLİK": ["H-0002-kk"] };

function ofis() {
  return new Map([
    [BAG, kitap("KCD BAĞLANTI DOSYASI", [
      [1, "TABLOLAR", [["ROL", "DOSYA ID", "AD"], ...Object.entries(ID).map(([rol, id]) => [rol, id, rol])]],
      [2, "SEKMELER", [["DOSYA ROL", "SHEET ID", "AD", "TÜR"], ["duruşma", "21", "DURUŞMALAR", "DURUŞMALAR"], ["duruşma", "22", "BİTEN 2025", "BİTEN"], ["masraf:2026", "51", "MASRAF DEFTERİ", "MASRAF DEFTERİ"], ["masraf:2026", "53", "MUTABAKAT", "MUTABAKAT"]]],
      [3, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "kcd@example.test", "VAR"], ["ASIL", "duruşma", "", "YOK"]]],
      [4, "NUMARALAR", [["TÜR", "TAVAN"], ["D", 2], ["M", 2], ["E", 3], ["H", 1]]],
    ])],
    [ID.dosya, kitap("OFİS DOSYA LİSTESİ", [[11, "DAVALAR", [["BÜRO", "KCD NO", "MÜVEKKİL NO"], ["KCD", "D-0001", "M-0001"], ["KCD", "D-9001", "M-0003"], ["AYH", "D-0002", "M-0002"]]]])],
    [ID["duruşma"], kitap("DURUŞMA LİSTESİ", [
      [21, "DURUŞMALAR", [DURUSMA, ["01.12.2026", "E-0001", "D-0001", "t1"], ["02.12.2026", "E-0004-kk", "D-9001", ""]]],
      [22, "BİTEN 2025", [["KCD NO", "TARİH", "DOSYA KCD NO"], ["E-0002", "01.02.2025", "D-0002"], ["E-0003", "03.02.2025", "D-0001"]]],
    ])],
    [ID["müvekkil"], kitap("MÜVEKKİL LİSTESİ", [[31, "MÜVEKKİLLER", [["KCD NO", "AD / UNVAN"], ["M-0001", "Bir"], ["M-0002", "İki"], ["M-0003", "Deneme"]]]])],
    [ID.gelir, kitap("OFİS GELİR TABLOSU", [[41, "2026", [["OCAK"]]], [42, "KCD Tahsilatlar", [["KCD NO", "MÜVEKKİL NO"], ["T-0001", "M-0001"]]]])],
    [ID["masraf:2026"], kitap("2026-MASRAF DEFTERİ", [[51, "MASRAF DEFTERİ", [["KCD NO", "MÜVEKKİL NO"], ["X-0001", "M-0002"]]], [52, "ESKİ KİŞİ", [["x"]]], [53, "MUTABAKAT", [["SEKME"]]], [54, "SİLİNENLER", [["KCD NO"]]]])],
    [ID["uygulama kayıtları"], kitap("KCD UYGULAMA KAYITLARI", [[61, "ETKİNLİK", [["KCD NO", "KAYIT"], ["H-0001-kk", "D-0001"], ["H-0002-kk", "D-9001"]]]])],
    ["eskiDosya00000001", kitap("ESKİ LİSTE", [[1, "X", [["a"]]]])],
  ]);
}
const sekmeler = (k) => k.sekmeler.map((s) => s.ad);
const hucre = (m, id, ad) => m.get(id).sekmeler.find((s) => s.ad === ad).hucre;

test("only the files the program uses stay, with plain names", () => {
  const { kitaplar } = temizle(ofis(), BAG, LISTE);
  assert.deepEqual([...kitaplar.keys()].sort(), [BAG, ...Object.values(ID)].sort());
  for (const k of kitaplar.values()) assert.doesNotMatch(k.ad, /KOPYA/);
  assert.equal(kitaplar.get(ID["masraf:2026"]).ad, "2026-MASRAF DEFTERİ");
});

test("finished hearings join the one list, column by column; the old year tabs go, from the settings too", () => {
  const { kitaplar, rapor } = temizle(ofis(), BAG, LISTE);
  assert.deepEqual(sekmeler(kitaplar.get(ID["duruşma"])), ["DURUŞMALAR"]);
  assert.deepEqual(hucre(kitaplar, ID["duruşma"], "DURUŞMALAR"), [DURUSMA, ["01.12.2026", "E-0001", "D-0001", "t1"], ["01.02.2025", "E-0002", "D-0002", ""], ["03.02.2025", "E-0003", "D-0001", ""]]);
  assert.equal(rapor.tasinanDurusma, 2);
  assert.ok(kitaplar.get(ID["duruşma"]).sekmeler[0].satir >= 5);
  assert.deepEqual(hucre(kitaplar, BAG, "SEKMELER").slice(1).map((r) => r[2]), ["DURUŞMALAR", "MASRAF DEFTERİ"]);
});

test("old spreadsheet pages and empty calendar lines go; counters never fall back to a used number", () => {
  const { kitaplar, rapor } = temizle(ofis(), BAG, LISTE);
  assert.deepEqual(sekmeler(kitaplar.get(ID["masraf:2026"])), ["MASRAF DEFTERİ", "SİLİNENLER"]);
  assert.deepEqual(sekmeler(kitaplar.get(ID.gelir)), ["KCD Tahsilatlar"]);
  assert.deepEqual(hucre(kitaplar, BAG, "TAKVİMLER").slice(1), [["KCD", "duruşma", "kcd@example.test", "VAR"]]);
  assert.deepEqual(hucre(kitaplar, BAG, "NUMARALAR").slice(1), [["D", 2], ["M", 3], ["E", 4], ["H", 2]]);
  assert.deepEqual(rapor.atilanSekmeler.sort(), ["BİTEN 2025", "ESKİ KİŞİ", "MUTABAKAT", "2026"].sort());
});

test("exactly the listed records go and every other row is kept as it was", () => {
  const { kitaplar, rapor } = temizle(ofis(), BAG, LISTE);
  assert.deepEqual(hucre(kitaplar, ID.dosya, "DAVALAR").slice(1).map((r) => r[1]), ["D-0001", "D-0002"]);
  assert.deepEqual(hucre(kitaplar, ID["müvekkil"], "MÜVEKKİLLER").slice(1).map((r) => r[0]), ["M-0001", "M-0002"]);
  assert.deepEqual(hucre(kitaplar, ID["uygulama kayıtları"], "ETKİNLİK"), [["KCD NO", "KAYIT"], ["H-0001-kk", "D-0001"]]);
  assert.deepEqual(rapor.silinen.sort(), ["D-9001", "E-0004-kk", "H-0002-kk", "M-0003"]);
});

const reddi = (dosyalar, liste, kod) => assert.throws(() => temizle(dosyalar, BAG, liste), (e) => e.temizlik?.kod === kod);

test("nothing is done when the records differ from what was agreed", () => {
  reddi(ofis(), { ...LISTE, "dosya/DAVALAR": ["D-9001", "D-9002"] }, "kayit_bulunamadi");
  const iki = ofis();
  hucre(iki, ID.dosya, "DAVALAR").push(["KCD", "D-9001", "M-0001"]);
  reddi(iki, LISTE, "kayit_tekrar");
  const yeni = ofis();
  hucre(yeni, ID.dosya, "DAVALAR").push(["KCD", "D-9007", "M-0001"]);
  reddi(yeni, LISTE, "listede_olmayan_deneme");
  const bagli = ofis();
  hucre(bagli, ID.gelir, "KCD Tahsilatlar").push(["T-0002", "M-0003"]);
  reddi(bagli, LISTE, "silinene_baglanti");
  const sutun = ofis();
  const biten = hucre(sutun, ID["duruşma"], "BİTEN 2025");
  biten[0].push("BAŞKA");
  biten[1].push("dolu");
  reddi(sutun, LISTE, "sutun_uymuyor");
});

test("the agreed list is the one shown to the owner: 13 test records, one client, one summary, 30 history lines", () => {
  const sayi = Object.fromEntries(Object.entries(SILINECEK).map(([k, v]) => [k, v.length]));
  assert.deepEqual(sayi, { "dosya/DAVALAR": 3, "müvekkil/MÜVEKKİLLER": 1, "duruşma/DURUŞMALAR": 1, "masraf:2026/MASRAF DEFTERİ": 1, "uygulama kayıtları/GÖREVLER": 3, "uygulama kayıtları/SÜRELER": 3, "uygulama kayıtları/BELGE KAYITLARI": 2, "uygulama kayıtları/ÖZET": 1, "uygulama kayıtları/ETKİNLİK": 30 });
  assert.equal(new Set(SILINECEK["uygulama kayıtları/ETKİNLİK"]).size, 30);
});

// ---------- over the database ----------

async function kur({ bakim = true } = {}) {
  const f = firestoreSahte();
  const kapi = veritabaniKapisi({ getir: f.getir });
  const depo = tabloDeposu({ kapi, canliAcik: () => true });
  for (const [id, k] of ofis()) assert.equal((await depo.dosyaYaz("deneme", id, "tohum", k)).ok, true);
  if (bakim) assert.equal((await depo.bakimAyarla("deneme", "a", true, "elle")).ok, true);
  const t = () => temizlik({ depo: tabloDeposu({ kapi, canliAcik: () => true }), kapi, baglanti: BAG, liste: LISTE });
  return { f, kapi, depo, t };
}
const izi = (f, ortam) => ["tablo", "tabloDosya", "gecmis"].map((ad) => JSON.stringify(f.koleksiyon(ortam, ad)));

test("preview changes nothing and says whether the live folder was saved to since the move", async () => {
  const o = await kur();
  const once = o.f.commitler().length;
  const bos = await o.t().onizle();
  assert.deepEqual([bos.ok, bos.hedef], [true, "bos"]);
  assert.equal(o.f.commitler().length, once);
  for (const [id, k] of ofis()) await o.depo.dosyaYaz("canli", id, "tasima", k);
  assert.equal((await o.t().onizle()).hedef, "ayni");
  await o.depo.yaz("canli", ID.dosya, "a", "'DAVALAR'!A2", [["AYH"]]);
  const farkli = await o.t().onizle();
  assert.equal(farkli.hedef, "farkli");
  assert.match(farkli.fark, /DAVALAR/);
});

test("it writes the cleaned records into the emptied folder, keeps the history, leaves maintenance on and the source untouched", async () => {
  const o = await kur();
  const kaynak = izi(o.f, "deneme");
  const r = await o.t().uygula("sahip@example.test");
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(izi(o.f, "deneme"), kaynak);
  const depo = tabloDeposu({ kapi: o.kapi, canliAcik: () => true });
  const sonuc = await depo.anlik("canli");
  assert.deepEqual([...sonuc.keys()].sort(), [BAG, ...Object.values(ID)].sort());
  assert.equal((await depo.bakimOku("canli")).acik, true);
  assert.ok(o.f.koleksiyon("canli", "gecmis").length >= o.f.koleksiyon("deneme", "gecmis").length);
  // a second run refuses: the folder now holds records
  assert.equal((await o.t().uygula("a")).kod, "hedef_dolu");
});

test("it refuses without maintenance on the source, and while the folder still holds records; nothing is written", async () => {
  const kapali = await kur({ bakim: false });
  assert.equal((await kapali.t().uygula("a")).kod, "bakim_gerekli");
  const o = await kur();
  await o.depo.dosyaYaz("canli", ID.dosya, "x", ofis().get(ID.dosya));
  const once = o.f.commitler().length;
  assert.equal((await o.t().uygula("a")).kod, "hedef_dolu");
  assert.equal(o.f.commitler().length, once);
});

test("a run that stopped half way can be pressed again", async () => {
  const o = await kur();
  const asil = o.kapi.yazdir.bind(o.kapi);
  let n = 0;
  o.kapi.yazdir = async (yap) => (++n === 4 ? { ok: false, kod: "baglanti_yok" } : asil(yap));
  assert.equal((await o.t().uygula("a")).ok, false);
  o.kapi.yazdir = asil;
  const r = await o.t().uygula("a");
  assert.equal(r.ok, true, JSON.stringify(r));
});

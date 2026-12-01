// node --test hizmet/aktarici/tabloSurum.test.mjs
// 19-S-04: versioned table parts, step 2 of 2 (the writer). Every write puts the parts of a tab under the next version number and moves the
// pointer LAST, in one commit with the counter; old versions (all but the new and the one just replaced) are removed only after that.
import test from "node:test";
import assert from "node:assert/strict";
import { degerOku, veritabaniKapisi } from "./veritabani.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";

const GUN = new Date("2026-12-01T10:00:00Z");
const ORTAM = "deneme";
const yapi = () => ({ donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} });
/** A workbook of three tabs, each `satir` rows long, every cell saying which dataset (`etiket`) it belongs to. */
const kitap = (etiket, satir = 600) => ({ ad: "k", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [1, 2, 3].map((id, sira) => ({ sekmeId: id, ad: `s${id}`, sira, satir: 1000, sutun: 26, hucre: Array.from({ length: satir }, (_, i) => [`${etiket}-${id}-${i}`]), yapi: yapi() })) });

function kur({ f = firestoreSahte(), parti } = {}) {
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => GUN });
  const yeni = () => tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN, ...(parti ? { parti } : {}) });
  const d = tabloDeposu({ kapi, saat: () => GUN, ...(parti ? { parti } : {}) });
  return { f, kapi, d, yeni };
}
/** Every cell of the workbook as a reader sees it (a cold reader, so nothing is remembered). */
async function icerik(depo, dosya = "dosya-1") {
  const m = await depo.anlik(ORTAM);
  const k = m.get(dosya);
  return k ? k.sekmeler.map((s) => [s.ad, s.hucre.map((r) => r[0]).join("|")]) : null;
}
const etiketli = (etiket, satir = 600) => [1, 2, 3].map((id) => [`s${id}`, Array.from({ length: satir }, (_, i) => `${etiket}-${id}-${i}`).join("|")]);
/** Makes the n-th commit that WRITES records (not a removal) fail before it leaves, or (`kayipYanit`) go through and answer as lost. */
function kirikCommit(kapi, kacinci, { kayipYanit = false } = {}) {
  let n = 0;
  const asil = kapi.yazdir.bind(kapi);
  kapi.yazdir = async (yap) => {
    if (yap("k").some((w) => w.delete)) return asil(yap);
    if (++n !== kacinci) return asil(yap);
    if (kayipYanit) {
      await asil(yap);
    }
    return { ok: false, kod: "baglanti_yok" };
  };
  return () => { kapi.yazdir = asil; };
}
const yazanlar = (f) => f.commitler().filter((c) => !c.govde.writes.some((w) => w.delete));
const adlari = (f, ortam = ORTAM) => f.koleksiyon(ortam, "tablo").map(([id]) => id).sort();
const isaret = (f, ortam = ORTAM) => JSON.parse(degerOku(f.belgeler.get(`${f.kok}/ortam/${ortam}/tabloDurum/surum`).fields.parcaSurumu));
const surumler = (f, tab) => [...new Set(adlari(f).filter((a) => a.startsWith(`${tab}~v`)).map((a) => Number(a.split("~")[2].slice(1))))].sort((a, b) => a - b);

// ---------- the writer, step by step ----------

test("19-S-04: a write interrupted at EVERY step leaves a reader with one whole version (the old one), and the next write cleans up what the dead one left", async () => {
  // how many commits an uninterrupted second import takes with small commits
  const kuru = kur({ parti: { yazma: 4 } });
  await kuru.d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  const once = yazanlar(kuru.f).length;
  await kuru.d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B"));
  const adim = yazanlar(kuru.f).length - once;
  assert.ok(adim >= 4, `the import must be several commits to mean anything (${adim})`);
  for (let k = 1; k <= adim; k++) {
    const { f, kapi, d, yeni } = kur({ parti: { yazma: 4 } });
    await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
    const duzelt = kirikCommit(kapi, k);
    const s = await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B"));
    duzelt();
    assert.equal(s.ok, false, `step ${k} of ${adim}`);
    // a cold reader sees the OLD version, whole, every tab; never B, never a mix
    assert.deepEqual(await icerik(yeni()), etiketli("A"), `step ${k}: old version whole`);
    // the same instance too (its memory is dropped after a failed write)
    assert.deepEqual(await icerik(d), etiketli("A"), `step ${k}: same instance`);
    // and the work is not lost for good: the write simply runs again; leftovers of the dead one are removed once the pointer has moved
    assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("C"))).ok, true);
    assert.deepEqual(await icerik(yeni()), etiketli("C"), `step ${k}: repeated`);
    for (const id of [1, 2, 3]) assert.equal(surumler(f, `dosya-1~${id}`).length <= 2, true, `step ${k}: tab ${id} keeps at most the current and the previous version, has ${surumler(f, `dosya-1~${id}`)}`);
  }
});

test("19-S-04: the last commit goes through but its answer is lost: the reader sees the NEW version whole", async () => {
  const { f, kapi, d, yeni } = kur({ parti: { yazma: 4 } });
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  const duzelt = kirikCommit(kapi, 99); // placeholder, replaced below
  duzelt();
  // count the commits of the second import first, then lose the answer of the last
  const kuru = kur({ parti: { yazma: 4 } });
  await kuru.d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  const n0 = yazanlar(kuru.f).length;
  await kuru.d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B"));
  const son = yazanlar(kuru.f).length - n0;
  const d2 = kirikCommit(kapi, son, { kayipYanit: true });
  const s = await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B"));
  d2();
  assert.equal(s.ok, false);
  assert.deepEqual(await icerik(yeni()), etiketli("B"));
  assert.ok(isaret(f)["dosya-1~1"] >= 2);
});

test("19-S-04: an ordinary write (one commit) puts the WHOLE tab under the next number and moves the pointer in that same commit; the other tabs are untouched", async () => {
  const { f, d, yeni } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  assert.deepEqual(isaret(f), { "dosya-1~1": 1, "dosya-1~2": 1, "dosya-1~3": 1 });
  const onceki = f.commitler().length;
  assert.equal((await d.yaz(ORTAM, "dosya-1", "ali@ofis.test", "'s2'!A5", [["DEĞİŞTİ"]])).ok, true);
  const yazmalar = f.commitler()[onceki].govde.writes;
  assert.equal(f.commitler().length - onceki, 1, "one commit: the parts, the history, the pointer and the counter go together");
  const adlar = yazmalar.map((w) => (w.update?.name ?? w.transform?.document).split("/documents/")[1]);
  assert.deepEqual(adlar.filter((n) => n.startsWith(`ortam/${ORTAM}/tablo/`)).sort(), [0, 1, 2].map((p) => `ortam/${ORTAM}/tablo/dosya-1~2~v2~${p}`));
  // the parts are created, never written over; the pointer and the counter are the LAST write, bound to the counter's stamp
  assert.ok(yazmalar.filter((w) => w.update?.name.includes("/tablo/")).every((w) => w.currentDocument?.exists === false));
  const sayac = yazmalar.findIndex((w) => w.update?.name.endsWith("/tabloDurum/surum"));
  assert.equal(sayac, yazmalar.length - 2, "last of the record writes (the day's counter of the door follows)");
  assert.ok(yazmalar[sayac].currentDocument.updateTime);
  assert.deepEqual(isaret(f), { "dosya-1~1": 1, "dosya-1~2": 2, "dosya-1~3": 1 });
  assert.equal((await icerik(yeni())).find(([ad]) => ad === "s2")[1].split("|")[4], "DEĞİŞTİ");
});

test("19-S-04: two writers at once: one wins, the other is told to try again or retries on the fresh state; nothing of either is mixed", async () => {
  const { f, d, yeni } = kur({ parti: { yazma: 4 } });
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  const d1 = yeni();
  const d2 = yeni();
  const [r1, r2] = await Promise.all([d1.dosyaYaz(ORTAM, "dosya-1", "x", kitap("X")), d2.dosyaYaz(ORTAM, "dosya-1", "y", kitap("Y"))]);
  assert.ok(r1.ok || r2.ok, `at least one wins: ${JSON.stringify([r1, r2])}`);
  for (const r of [r1, r2]) if (!r.ok) assert.ok(["cakisma", "yeniden_dene"].includes(r.kod), r.kod);
  const gorulen = await icerik(yeni());
  // one whole workbook: all three tabs of ONE dataset (the last to move the pointer); never X in one tab and Y in another
  assert.ok([etiketli("X"), etiketli("Y")].some((x) => JSON.stringify(x) === JSON.stringify(gorulen)), "one whole dataset");
  for (const id of [1, 2, 3]) assert.ok(surumler(f, `dosya-1~${id}`).length <= 3);
  // two ordinary writes at once over different cells of one tab: both land (the loser reads again and writes on top of the winner)
  const [w1, w2] = await Promise.all([yeni().yaz(ORTAM, "dosya-1", "x", "'s1'!A1", [["BİR"]]), yeni().yaz(ORTAM, "dosya-1", "y", "'s1'!B1", [["İKİ"]])]);
  assert.ok(w1.ok || w2.ok);
  const s1 = (await yeni().okuCok(ORTAM, "dosya-1", ["'s1'!A1:B1"])).degerler[0][0];
  if (w1.ok && w2.ok) assert.deepEqual(s1, ["BİR", "İKİ"]);
  else assert.deepEqual(s1[0], w1.ok ? "BİR" : "İKİ");
});

test("19-S-04: old versions are removed only AFTER the pointer has moved, and never the current one, the previous one, today's names or anything that is not a versioned part", async () => {
  const { f, kapi, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v2"]]);
  assert.equal(f.commitler().some((c) => c.govde.writes.some((w) => w.delete)), false, "two versions kept: nothing is removed yet");
  // a third version: its commit moves the pointer first, then the removal of version 1 follows as a commit of its own
  const baslangic = f.commitler().length;
  await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v3"]]);
  const yeniler = f.commitler().slice(baslangic);
  assert.equal(yeniler.length, 2);
  assert.ok(yeniler[0].govde.writes.some((w) => w.update?.fields?.parcaSurumu) && !yeniler[0].govde.writes.some((w) => w.delete), "the pointer commit has no removal in it");
  const silinen = yeniler[1].govde.writes.filter((w) => w.delete).map((w) => w.delete.split("/documents/")[1]);
  assert.deepEqual(silinen, [`ortam/${ORTAM}/tablo/dosya-1~1~v1~0`]);
  assert.deepEqual(surumler(f, "dosya-1~1"), [2, 3]);
  // a write that fails before its pointer commit removes nothing at all
  const duzelt = kirikCommit(kapi, 1);
  const once = f.commitler().length;
  assert.equal((await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v4"]])).ok, false);
  duzelt();
  assert.equal(f.commitler().length, once);
  assert.deepEqual(surumler(f, "dosya-1~1"), [2, 3]);
  // every removal of the whole run named versioned parts only
  for (const c of f.commitler()) for (const w of c.govde.writes) if (w.delete) assert.match(w.delete.split("/documents/")[1], /^ortam\/(deneme|canli)\/tablo\/[A-Za-z0-9_-]+~\d+~v[1-9]\d*~\d+$/);
  // the workbook document, the history, the photo records and the counters were never removed
  assert.ok(f.koleksiyon(ORTAM, "tabloDosya").length === 1 && f.koleksiyon(ORTAM, "gecmis").length === 3);
});

test("19-S-04: an interrupted removal is not an error: the write stands, and the next write of the tab finishes the clean-up", async () => {
  const { f, kapi, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v2"]]);
  const asil = kapi.parcaSil.bind(kapi);
  kapi.parcaSil = async () => ({ ok: false, kod: "baglanti_yok" });
  assert.equal((await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v3"]])).ok, true);
  assert.deepEqual(surumler(f, "dosya-1~1"), [1, 2, 3]);
  kapi.parcaSil = asil;
  assert.equal((await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["v4"]])).ok, true);
  assert.deepEqual(surumler(f, "dosya-1~1"), [3, 4]);
});

test("19-S-04: restore and bulk import use the same path (a restore is versioned and atomic across workbooks)", async () => {
  const { f, d, yeni } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  const yeniKitap = new Map([["dosya-1", kitap("R", 10)]]);
  assert.equal((await d.geriYaz(ORTAM, "a", yeniKitap)).ok, true);
  assert.deepEqual(isaret(f), { "dosya-1~1": 2, "dosya-1~2": 2, "dosya-1~3": 2 });
  assert.deepEqual(await icerik(yeni()), etiketli("R", 10));
});

// ---------- the 2.17 reader reads what the 2.19 writer wrote ----------

/**
 * A COPY of release 2.17's reader (`parcaIsareti` + `tamYukle` of tabloDeposu.mjs at yayin/2.17, commit e567dce), working on the fake database
 * directly: this is what a revision rolled back to 2.17 (or 2.18, which reads the same way) would see. Kept here as a fixture on purpose; it
 * must NOT follow later changes of the real reader.
 */
function okuyucu217(f, ortam = ORTAM) {
  const koleksiyon = (ad) => f.koleksiyon(ortam, ad).map(([id, fields]) => ({ id, alan: degerOku({ mapValue: { fields } }) }));
  const surum = f.belgeler.get(`${f.kok}/ortam/${ortam}/tabloDurum/surum`);
  const ham = surum ? degerOku(surum.fields.parcaSurumu) : null;
  const isaretMap = new Map();
  if (ham) for (const [k, n] of Object.entries(JSON.parse(ham))) isaretMap.set(k, n);
  const parcalar = new Map();
  for (const b of koleksiyon("tablo")) {
    if (b.alan.bos === true) continue;
    const k = b.id.split("~");
    let anahtar;
    let parca;
    if (k.length === 3) { anahtar = `${k[0]}~${k[1]}`; parca = k[2]; }
    else if (k.length === 4 && /^v[1-9]\d{0,8}$/.test(k[2])) { anahtar = `${k[0]}~${k[1]}~${k[2].slice(1)}`; parca = k[3]; }
    else continue;
    if (!parcalar.has(anahtar)) parcalar.set(anahtar, new Map());
    parcalar.get(anahtar).set(Number(parca), JSON.parse(b.alan.satirlar));
  }
  const cikti = new Map();
  for (const b of koleksiyon("tabloDosya")) {
    cikti.set(b.id, [...b.alan.sekmeler].sort((x, y) => x.sira - y.sira).map((s) => {
      const tab = `${b.id}~${s.sekmeId}`;
      const n = isaretMap.get(tab);
      const eldeki = parcalar.get(n === undefined ? tab : `${tab}~${n}`) ?? new Map();
      const hucre = [];
      for (let p = 0; p < s.parcaSayisi; p++) {
        if (!eldeki.get(p)) throw new Error(`tablo_bozuk ${s.ad}`);
        hucre.push(...eldeki.get(p));
      }
      return [s.ad, hucre.map((r) => r[0]).join("|")];
    }));
  }
  return cikti;
}

test("19-S-04: a store written by this release is read correctly by release 2.17's reader (the fixture copy), after imports, ordinary writes, grown tabs and a restore", async () => {
  const { f, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 300));
  await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A2", [["BİR"]]);
  await d.duzenle(ORTAM, "dosya-1", "a", [{ appendDimension: { sheetId: 2, dimension: "ROWS", length: 100 } }]);
  await d.yaz(ORTAM, "dosya-1", "a", "'s2'!A700", [["UZAK"]]); // a part the tab did not have
  await d.yaz(ORTAM, "dosya-1", "a", "'s3'!A1", [["ÜÇ"]]);
  const hedef = async () => (await d.anlik(ORTAM)).get("dosya-1").sekmeler.map((s) => [s.ad, s.hucre.map((r) => r[0]).join("|")]);
  assert.deepEqual(okuyucu217(f).get("dosya-1"), await hedef());
  assert.equal(okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s2")[1].split("|")[699], "UZAK");
  await d.geriYaz(ORTAM, "a", new Map([["dosya-1", kitap("R", 260)]]));
  assert.deepEqual(okuyucu217(f).get("dosya-1"), etiketli("R", 260));
  // and after more writes and clean-ups
  for (let i = 0; i < 4; i++) await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [[`k${i}`]]);
  assert.deepEqual(okuyucu217(f).get("dosya-1"), await hedef());
});

// ---------- Q-S17-1: an older revision that does not know the pointer writes ----------

/** What release 2.17 / 2.16's writer does to a tab: today's part names, the counter moved by a transform, the pointer left alone. */
async function eskiYazar(f, dosya, sekmeId, parca, satirlar) {
  const kok = `${f.kok}/ortam/${ORTAM}`;
  const surum = f.belgeler.get(`${kok}/tabloDurum/surum`);
  const y = await f.getir("https://firestore.googleapis.com/v1/x:commit", {
    method: "POST",
    body: JSON.stringify({ writes: [
      { update: { name: `${kok}/tablo/${dosya}~${sekmeId}~${parca}`, fields: { satirlar: { stringValue: JSON.stringify(satirlar) }, parca: { integerValue: String(parca) } } } },
      { transform: { document: `${kok}/tabloDurum/surum`, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: surum.updateTime } },
    ] }),
  });
  assert.equal(y.status, 200);
}

test("Q-S17-1: what an older revision's write does to a pointed tab: invisible to that revision's own reader, KEPT by this release, and carried into the next version", async () => {
  const { f, d, yeni } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  await d.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["V2"]]); // tab s1 is pointed at version 2 now
  assert.equal(isaret(f)["dosya-1~1"], 2);
  // the older revision (2.17 rolled back to) loads the pointed version, edits a row, and writes TODAY's names
  const kopya = okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s1")[1].split("|").map((x) => [x]);
  kopya[3] = ["ESKİ-SÜRÜM-YAZDI"];
  await eskiYazar(f, "dosya-1", 1, 0, kopya);
  // 1. the older revision's OWN reader (the fixture) does not see its edit after a reload: this is the silent loss the owner must know about
  assert.equal(okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s1")[1].split("|")[3], "A-1-3");
  // 2. this release reads it: a today's-names part NEWER than the pointed version's part is the older revision's write and counts
  const taze = yeni();
  assert.equal((await taze.okuCok(ORTAM, "dosya-1", ["'s1'!A4"])).degerler[0][0][0], "ESKİ-SÜRÜM-YAZDI");
  assert.equal((await taze.okuCok(ORTAM, "dosya-1", ["'s1'!A1"])).degerler[0][0][0], "V2");
  // 3. the next write of that tab carries it into a new version; today's names are older than that and are not read again
  await taze.yaz(ORTAM, "dosya-1", "a", "'s1'!A2", [["YENİ"]]);
  const sonra = yeni();
  assert.deepEqual((await sonra.okuCok(ORTAM, "dosya-1", ["'s1'!A1:A4"])).degerler[0], [["V2"], ["YENİ"], ["A-1-2"], ["ESKİ-SÜRÜM-YAZDI"]]);
  // 4. a tab the older revision never wrote is untouched by the rule: other tabs read their pointed version
  assert.equal((await sonra.okuCok(ORTAM, "dosya-1", ["'s2'!A4"])).degerler[0][0][0], "A-2-3");
});

test("Q-S17-1: a revision from before 2.17 (2.16 and earlier) reads today's names only, so beside a store this release has written it reads STALE rows: there is no way back below 2.17", async () => {
  const { f, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  // a store as 2.16 left it: today's part names, no pointer
  const on = `${f.kok}/ortam/${ORTAM}/tablo/`;
  for (const [ad, b] of [...f.belgeler.entries()]) {
    const k = ad.startsWith(on) ? ad.slice(on.length).split("~") : [];
    if (k.length === 4) { f.belgeler.delete(ad); f.belgeler.set(`${on}${k[0]}~${k[1]}~${k[3]}`, b); }
  }
  delete f.belgeler.get(`${f.kok}/ortam/${ORTAM}/tabloDurum/surum`).fields.parcaSurumu;
  const buSurum216 = (tab) => degerOku({ mapValue: { fields: f.belgeler.get(`${on}${tab}~0`).fields } }).satirlar;
  const taze = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN });
  assert.equal((await taze.okuCok(ORTAM, "dosya-1", ["'s1'!A1"])).degerler[0][0][0], "A-1-0"); // today's names, as before
  // this release writes the tab: a version, a pointer; today's names are left exactly as they were
  assert.equal((await taze.yaz(ORTAM, "dosya-1", "a", "'s1'!A1", [["YENİ-ÖĞRENİLEN"]])).ok, true);
  assert.equal(JSON.parse(buSurum216("dosya-1~1"))[0][0], "A-1-0", "2.16 reads this: the new value is NOT in the names it reads");
  assert.equal((await taze.okuCok(ORTAM, "dosya-1", ["'s1'!A1"])).degerler[0][0][0], "YENİ-ÖĞRENİLEN");
});

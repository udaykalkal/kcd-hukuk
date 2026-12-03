// node --test hizmet/aktarici/tabloSurum.test.mjs
// 19-S-04: versioned table parts, step 2 of 2 (the writer). An ordinary edit that fits one commit stays IN PLACE (17-S-07, the writes of release 2.17).
// Only a write that does not fit one commit (restore, bulk import, a very big edit) puts the parts of a tab under the next version number and moves
// the pointer LAST, in one commit with the counter; old versions (all but the new and the one just replaced) are removed only after that.
import test from "node:test";
import assert from "node:assert/strict";
import { degerOku, veritabaniKapisi } from "./veritabani.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { yazCokG, yazG } from "./testYaz.mjs";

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


/** A store as release 2.17 or earlier left it: today's part names, no pointer. */
function eskiDeposuYap(f, ortam = ORTAM) {
  const on = `${f.kok}/ortam/${ortam}/tablo/`;
  for (const [ad, b] of [...f.belgeler.entries()]) {
    const k = ad.startsWith(on) ? ad.slice(on.length).split("~") : [];
    if (k.length === 4 && k[2] === "v1") { f.belgeler.delete(ad); f.belgeler.set(`${on}${k[0]}~${k[1]}~${k[3]}`, b); }
  }
  delete f.belgeler.get(`${f.kok}/ortam/${ortam}/tabloDurum/surum`).fields.parcaSurumu;
}
const yazilanAdlar = (c) => c.govde.writes.map((w) => (w.update?.name ?? w.transform?.document ?? w.delete).split("/documents/")[1]);

// ---------- the ordinary edit: in place, the cost of release 2.17 ----------

test("19-S-04: an ordinary one-cell edit writes exactly the documents release 2.17 wrote (part, history, counter, the door's day counter = 4), with and without a pointer; no version, the pointer untouched", async () => {
  for (const pointed of [false, true]) {
    const { f, d } = kur();
    await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 600));
    if (!pointed) eskiDeposuYap(f);
    const once = f.commitler().length;
    const isaretOnce = f.belgeler.get(`${f.kok}/ortam/${ORTAM}/tabloDurum/surum`).fields.parcaSurumu?.stringValue;
    const taze = kur({ f }).d;
    assert.equal((await yazG(taze, ORTAM, "dosya-1", "a", "'s2'!A5", [["DEĞİŞTİ"]])).ok, true);
    assert.equal(f.commitler().length - once, 1, "one commit, no removal commit");
    const w = f.commitler()[once].govde.writes;
    assert.equal(w.length, 4, `pointed=${pointed}`);
    const adlar = yazilanAdlar(f.commitler()[once]);
    const ek = pointed ? "~v1" : "";
    assert.deepEqual(adlar.filter((n) => n.includes("/tablo/")), [`ortam/${ORTAM}/tablo/dosya-1~2${ek}~0`]);
    assert.equal(f.belgeler.get(`${f.kok}/ortam/${ORTAM}/tabloDurum/surum`).fields.parcaSurumu?.stringValue, isaretOnce, "pointer untouched");
    assert.equal(adlar.some((n) => /~v[2-9]/.test(n)), false);
  }
});

// ---------- the big write: versioned ----------

test("19-S-04: a write that does not fit one commit goes the versioned way (all parts of the tab, pointer and counter in the last commit), and a death at EVERY step leaves one whole version", async () => {
  for (const baslangic of ["eski", "surumlu"]) {
    // a write over three parts of one tab with small commits: 3 parts + history + counter + day counter do not fit 4
    const dene = async (kirilan) => {
      const { f, kapi, d, yeni } = kur({ parti: { yazma: 4 } });
      await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
      if (baslangic === "eski") eskiDeposuYap(f);
      const taze = yeni();
      const duzelt = kirilan ? kirikCommit(kapi, kirilan) : () => {};
      const kapi2 = baslangic === "eski" ? kapi : kapi;
      void kapi2;
      const yaz = (dep) => yazCokG(dep, ORTAM, "dosya-1", "x", [{ aralik: "'s1'!A1", degerler: [["BİR"]] }, { aralik: "'s1'!A300", degerler: [["İKİ"]] }, { aralik: "'s1'!A550", degerler: [["ÜÇ"]] }]);
      return { f, kapi, d, yeni, taze, duzelt, yaz };
    };
    const kuru = await dene(0);
    const once = yazanlar(kuru.f).length;
    assert.equal((await kuru.yaz(kuru.taze)).ok, true);
    const adim = yazanlar(kuru.f).length - once;
    assert.ok(adim >= 2, `several commits (${adim})`);
    assert.ok(isaret(kuru.f)["dosya-1~1"] >= 1);
    for (let k = 1; k <= adim; k++) {
      const o = await dene(0);
      const hedef = kur({ f: o.f, parti: { yazma: 4 } });
      const duzelt = kirikCommit(hedef.kapi, k);
      const s = await yazCokG(hedef.d, ORTAM, "dosya-1", "x", [{ aralik: "'s1'!A1", degerler: [["BİR"]] }, { aralik: "'s1'!A300", degerler: [["İKİ"]] }, { aralik: "'s1'!A550", degerler: [["ÜÇ"]] }]);
      duzelt();
      assert.equal(s.ok, false, `${baslangic} step ${k}/${adim}`);
      // a cold reader, and a 2.17 reader copy: the OLD rows, whole
      assert.deepEqual(await icerik(o.yeni()), etiketli("A"), `${baslangic} step ${k}: old version whole`);
      assert.deepEqual(okuyucu217(o.f).get("dosya-1"), etiketli("A"), `${baslangic} step ${k}: 2.17 reader`);
      // the write simply runs again
      assert.equal((await yazCokG(hedef.d, ORTAM, "dosya-1", "x", [{ aralik: "'s1'!A1", degerler: [["BİR"]] }, { aralik: "'s1'!A300", degerler: [["İKİ"]] }, { aralik: "'s1'!A550", degerler: [["ÜÇ"]] }])).ok, true);
      const g = (await icerik(o.yeni())).find(([ad]) => ad === "s1")[1].split("|");
      assert.deepEqual([g[0], g[299], g[549]], ["BİR", "İKİ", "ÜÇ"]);
      assert.deepEqual(okuyucu217(o.f).get("dosya-1"), await icerik(o.yeni()));
    }
  }
});

test("19-S-04: the first versioned write of a tab that still has today's names marks those parts empty IN THE POINTER'S OWN COMMIT: a 2.17 reader reads the version, a 2.16-style reader REFUSES (never old rows)", async () => {
  const { f, d, yeni } = kur({ parti: { yazma: 4 } });
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  eskiDeposuYap(f);
  // today's-names parts exist and are real before the big write
  assert.ok(adlari(f).includes("dosya-1~1~0") && JSON.parse(degerOku({ mapValue: { fields: f.belgeler.get(`${f.kok}/ortam/${ORTAM}/tablo/dosya-1~1~0`).fields } }).satirlar)[0][0] === "A-1-0");
  assert.deepEqual(okuyucu216(f).get("dosya-1"), etiketli("A"));
  const once = f.commitler().length;
  const r = await yazCokG(yeni(), ORTAM, "dosya-1", "x", [{ aralik: "'s1'!A1", degerler: [["BİR"]] }, { aralik: "'s1'!A300", degerler: [["İKİ"]] }, { aralik: "'s1'!A550", degerler: [["ÜÇ"]] }]);
  assert.equal(r.ok, true);
  const son = f.commitler().at(-1).govde.writes;
  // the pointer's commit also carries the empty marks of today's names of THAT tab (and of no other)
  const isaretli = son.find((w) => w.update?.name.endsWith("/tabloDurum/surum"));
  assert.ok(isaretli?.update.fields.parcaSurumu);
  assert.deepEqual(son.filter((w) => w.update?.fields?.bos).map((w) => w.update.name.split("/tablo/")[1]).sort(), ["dosya-1~1~0", "dosya-1~1~1", "dosya-1~1~2"]);
  assert.equal(f.commitler().length - once >= 2, true);
  // a 2.17 reader (reads the pointed version): the new rows. A 2.16-style reader: the marks are skipped, the parts are missing: it refuses.
  const yeniRows = okuyucu217(f).get("dosya-1");
  assert.equal(yeniRows.find(([ad]) => ad === "s1")[1].split("|")[0], "BİR");
  assert.equal(yeniRows.find(([ad]) => ad === "s2")[1], etiketli("A").find(([ad]) => ad === "s2")[1], "the other tabs are untouched and still read in today's names");
  assert.throws(() => okuyucu216(f), /tablo_bozuk/);
  // the tabs that were not written keep today's names (a 2.16-style reader would read those, but the store as a whole is 2.17+ from now on)
  assert.ok(adlari(f).includes("dosya-1~2~0"));
});

test("19-S-04: old versions are removed only AFTER the pointer has moved, and never the current one, the previous one, today's names or anything that is not a versioned part", async () => {
  const { f, kapi, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10)); // version 1
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B", 10)); // version 2
  assert.equal(f.commitler().some((c) => c.govde.writes.some((w) => w.delete)), false, "two versions kept: nothing is removed yet");
  const baslangic = f.commitler().length;
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("C", 10)); // version 3: the pointer moves, then version 1 goes
  const yeniler = f.commitler().slice(baslangic);
  assert.equal(yeniler.length, 2);
  assert.ok(yeniler[0].govde.writes.some((w) => w.update?.fields?.parcaSurumu) && !yeniler[0].govde.writes.some((w) => w.delete), "the pointer commit has no removal in it");
  const silinen = yeniler[1].govde.writes.filter((w) => w.delete).map((w) => w.delete.split("/documents/")[1]);
  assert.deepEqual(silinen.sort(), [1, 2, 3].map((i) => `ortam/${ORTAM}/tablo/dosya-1~${i}~v1~0`));
  assert.deepEqual(surumler(f, "dosya-1~1"), [2, 3]);
  // a write that fails before its pointer commit removes nothing at all
  const duzelt = kirikCommit(kapi, 1);
  const once = f.commitler().length;
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("D", 10))).ok, false);
  duzelt();
  assert.equal(f.commitler().length, once);
  assert.deepEqual(surumler(f, "dosya-1~1"), [2, 3]);
  for (const c of f.commitler()) for (const w of c.govde.writes) if (w.delete) assert.match(w.delete.split("/documents/")[1], /^ortam\/(deneme|canli)\/tablo\/[A-Za-z0-9_-]+~\d+~v[1-9]\d*~\d+$/);
  assert.ok(f.koleksiyon(ORTAM, "tabloDosya").length === 1 && f.koleksiyon(ORTAM, "gecmis").length === 3);
});

test("19-S-04: an interrupted removal is not an error: the write stands, and the next big write of the tab finishes the clean-up", async () => {
  const { f, kapi, d } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("B", 10));
  const asil = kapi.parcaSil.bind(kapi);
  kapi.parcaSil = async () => ({ ok: false, kod: "baglanti_yok" });
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("C", 10))).ok, true);
  assert.deepEqual(surumler(f, "dosya-1~1"), [1, 2, 3]);
  kapi.parcaSil = asil;
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("D", 10))).ok, true);
  assert.deepEqual(surumler(f, "dosya-1~1"), [3, 4]);
});

test("19-S-04: two writers at once over a big write: one wins, the other is told to try again or retries on the fresh state; nothing of either is mixed", async () => {
  const { f, d, yeni } = kur({ parti: { yazma: 4 } });
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  const [r1, r2] = await Promise.all([yeni().dosyaYaz(ORTAM, "dosya-1", "x", kitap("X")), yeni().dosyaYaz(ORTAM, "dosya-1", "y", kitap("Y"))]);
  assert.ok(r1.ok || r2.ok, JSON.stringify([r1, r2]));
  for (const r of [r1, r2]) if (!r.ok) assert.ok(["cakisma", "yeniden_dene"].includes(r.kod), r.kod);
  const gorulen = await icerik(yeni());
  assert.ok([etiketli("X"), etiketli("Y")].some((x) => JSON.stringify(x) === JSON.stringify(gorulen)), "one whole dataset");
  for (const id of [1, 2, 3]) assert.ok(surumler(f, `dosya-1~${id}`).length <= 3);
  // two ordinary edits at once (in place): both land or the loser is told to retry, never a mix
  const [w1, w2] = await Promise.all([yazG(yeni(), ORTAM, "dosya-1", "x", "'s1'!A1", [["BİR"]]), yazG(yeni(), ORTAM, "dosya-1", "y", "'s1'!B1", [["İKİ"]])]);
  assert.ok(w1.ok || w2.ok);
  const s1 = (await yeni().okuCok(ORTAM, "dosya-1", ["'s1'!A1:B1"])).degerler[0][0];
  if (w1.ok && w2.ok) assert.deepEqual(s1, ["BİR", "İKİ"]);
});

test("19-S-04: restore and bulk import use the versioned path (a restore is atomic across workbooks)", async () => {
  const { f, d, yeni } = kur();
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A", 10));
  assert.equal((await d.geriYaz(ORTAM, "a", new Map([["dosya-1", kitap("R", 10)]]))).ok, true);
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
  await yazG(d, ORTAM, "dosya-1", "a", "'s1'!A2", [["BİR"]]);
  await d.duzenle(ORTAM, "dosya-1", "a", [{ appendDimension: { sheetId: 2, dimension: "ROWS", length: 100 } }]);
  await yazG(d, ORTAM, "dosya-1", "a", "'s2'!A700", [["UZAK"]]); // a part the tab did not have
  await yazG(d, ORTAM, "dosya-1", "a", "'s3'!A1", [["ÜÇ"]]);
  const hedef = async () => (await d.anlik(ORTAM)).get("dosya-1").sekmeler.map((s) => [s.ad, s.hucre.map((r) => r[0]).join("|")]);
  assert.deepEqual(okuyucu217(f).get("dosya-1"), await hedef());
  assert.equal(okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s2")[1].split("|")[699], "UZAK");
  await d.geriYaz(ORTAM, "a", new Map([["dosya-1", kitap("R", 260)]]));
  assert.deepEqual(okuyucu217(f).get("dosya-1"), etiketli("R", 260));
  // and after more writes and clean-ups
  for (let i = 0; i < 4; i++) await yazG(d, ORTAM, "dosya-1", "a", "'s1'!A1", [[`k${i}`]]);
  assert.deepEqual(okuyucu217(f).get("dosya-1"), await hedef());
});


/** A COPY of release 2.16's reader: today's part names only, the empty mark skipped, a missing part refused (no pointer exists for it). */
function okuyucu216(f, ortam = ORTAM) {
  const parcalar = new Map();
  for (const [id, fields] of f.koleksiyon(ortam, "tablo")) {
    const b = degerOku({ mapValue: { fields } });
    if (b.bos === true) continue;
    const k = id.split("~");
    if (k.length !== 3) continue;
    if (!parcalar.has(`${k[0]}~${k[1]}`)) parcalar.set(`${k[0]}~${k[1]}`, new Map());
    parcalar.get(`${k[0]}~${k[1]}`).set(Number(k[2]), JSON.parse(b.satirlar));
  }
  const cikti = new Map();
  for (const [id, fields] of f.koleksiyon(ortam, "tabloDosya")) {
    const d = degerOku({ mapValue: { fields } });
    cikti.set(id, [...d.sekmeler].sort((x, y) => x.sira - y.sira).map((s) => {
      const hucre = [];
      for (let p = 0; p < s.parcaSayisi; p++) {
        const parca = parcalar.get(`${id}~${s.sekmeId}`)?.get(p);
        if (!parca) throw new Error(`tablo_bozuk ${s.ad}`);
        hucre.push(...parca);
      }
      return [s.ad, hucre.map((r) => r[0]).join("|")];
    }));
  }
  return cikti;
}

/**
 * A COPY of release 2.17's ordinary writer (17-S-07, `parcaSurumEki` + the in-place commit): the changed part goes to the names the pointer says,
 * the counter moves by a transform bound to its stamp, the pointer is left alone.
 */
async function yazici217(f, dosya, sekmeId, parca, satirlar, ortam = ORTAM) {
  const kok = `${f.kok}/ortam/${ortam}`;
  const surum = f.belgeler.get(`${kok}/tabloDurum/surum`);
  const isaret = surum.fields.parcaSurumu ? JSON.parse(surum.fields.parcaSurumu.stringValue) : {};
  const n = isaret[`${dosya}~${sekmeId}`];
  const y = await f.getir("https://firestore.googleapis.com/v1/x:commit", {
    method: "POST",
    body: JSON.stringify({ writes: [
      { update: { name: `${kok}/tablo/${dosya}~${sekmeId}${n === undefined ? "" : `~v${n}`}~${parca}`, fields: { satirlar: { stringValue: JSON.stringify(satirlar) }, parca: { integerValue: String(parca) } } } },
      { transform: { document: `${kok}/tabloDurum/surum`, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: surum.updateTime } },
    ] }),
  });
  assert.equal(y.status, 200);
}

test("ROLLBACK (proof): after a big write, 2.17/2.18 read AND write the tab correctly (fixture copies of 2.17's reader and writer), and this release reads what they wrote", async () => {
  const { f, d, yeni } = kur({ parti: { yazma: 4 } });
  await d.dosyaYaz(ORTAM, "dosya-1", "a", kitap("A"));
  eskiDeposuYap(f);
  // the big write: tab 1 becomes pointed
  assert.equal((await yazCokG(yeni(), ORTAM, "dosya-1", "x", [{ aralik: "'s1'!A1", degerler: [["BİR"]] }, { aralik: "'s1'!A300", degerler: [["İKİ"]] }, { aralik: "'s1'!A550", degerler: [["ÜÇ"]] }])).ok, true);
  const v = isaret(f)["dosya-1~1"];
  assert.ok(v >= 1);
  // 2.17 reads it, and 2.17 WRITES it (in the pointed version's names)
  const satirlar1 = okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s1")[1].split("|");
  assert.deepEqual([satirlar1[0], satirlar1[299], satirlar1[549]], ["BİR", "İKİ", "ÜÇ"]);
  const kopya = satirlar1.slice(0, 250).map((x) => [x]);
  kopya[3] = ["2.17-YAZDI"];
  await yazici217(f, "dosya-1", 1, 0, kopya);
  assert.equal(okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s1")[1].split("|")[3], "2.17-YAZDI", "2.17 sees its own write after a reload");
  // this release sees it too, and writes on top of it
  assert.equal((await (await yeni()).okuCok(ORTAM, "dosya-1", ["'s1'!A4"])).degerler[0][0][0], "2.17-YAZDI");
  assert.equal((await yazG(yeni(), ORTAM, "dosya-1", "a", "'s1'!A5", [["2.19-YAZDI"]])).ok, true);
  const son = okuyucu217(f).get("dosya-1").find(([ad]) => ad === "s1")[1].split("|");
  assert.deepEqual([son[3], son[4], son[0]], ["2.17-YAZDI", "2.19-YAZDI", "BİR"]);
  // release 2.16 and earlier must not be used: on this store its reader REFUSES for the pointed tab (it does not serve old rows)
  assert.throws(() => okuyucu216(f), /tablo_bozuk/);
});

// ---------- real tab numbers: Google's sheet ids go up to ten digits (2147483647) ----------

test("19-S-04 (after integration): tabs with REAL ten-digit sheet ids: import, ordinary edits, a big write, a restore and the clean-up all work, and every reader accepts the pointer", async () => {
  const buyuk = (etiket) => ({ ...kitap(etiket, 300), sekmeler: [1494518873, 2147483647, 12].map((id, sira) => ({ sekmeId: id, ad: `s${id}`, sira, satir: 1000, sutun: 26, hucre: Array.from({ length: 300 }, (_, i) => [`${etiket}-${id}-${i}`]), yapi: yapi() })) });
  const { f, d, yeni } = kur({ parti: { yazma: 4 } });
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", buyuk("A"))).ok, true);
  assert.equal(isaret(f)["dosya-1~1494518873"], 1);
  assert.equal((await yazG(yeni(), ORTAM, "dosya-1", "a", "'s1494518873'!A2", [["DEĞİŞTİ"]])).ok, true);
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", buyuk("B"))).ok, true);
  assert.equal((await d.geriYaz(ORTAM, "a", new Map([["dosya-1", buyuk("R")]]))).ok, true);
  assert.equal((await d.dosyaYaz(ORTAM, "dosya-1", "a", buyuk("C"))).ok, true);
  assert.deepEqual(surumler(f, "dosya-1~1494518873"), [4, 5], "the older versions of such a tab ARE removed (the door accepts the name)");
  const o = await yeni().okuCok(ORTAM, "dosya-1", ["'s2147483647'!A1", "'s12'!A300"]);
  assert.deepEqual(o.degerler, [[["C-2147483647-0"]], [["C-12-299"]]]);
});

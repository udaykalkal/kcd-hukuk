// node --test hizmet/aktarici/tasima.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi, alanlarYaz } from "./veritabani.mjs";
import { ortamTasima } from "./tasima.mjs";
import { tohumla } from "./testOfis.mjs";

/** An office in `deneme`: one workbook, some history, a backup note beside the tables; maintenance as asked. */
async function ofis({ bakim = true, gecmis = 5, sayfa = 300, sinir } = {}) {
  const f = firestoreSahte({ sayfa });
  await tohumla(f, "dosya-1", [[5, "liste", [["no", "AD"], ["D-0001", "Ali"]]]]);
  for (let i = 0; i < gecmis; i++) f.belgeler.set(`${f.kok}/ortam/deneme/gecmis/g${i}`, { fields: alanlarYaz({ kim: "AY", islem: "yaz", sira: i }), updateTime: "x" });
  f.belgeler.set(`${f.kok}/ortam/deneme/tabloDurum/yedek`, { fields: alanlarYaz({ veri: "{}" }), updateTime: "x" });
  const kapi = veritabaniKapisi({ getir: f.getir, ...(sinir ? { sinir } : {}) });
  const depo = tabloDeposu({ kapi, canliAcik: () => true });
  if (bakim) assert.equal((await depo.bakimAyarla("deneme", "AY", true, "taşıma")).ok, true);
  return { f, kapi, depo, tasima: ortamTasima({ kapi }) };
}
/** A folder's part without the maintenance note, in the order of the ids. */
const icerik = (f, ortam, ad) => f.koleksiyon(ortam, ad).filter(([id]) => !(ad === "tabloDurum" && id === "bakim")).sort(([a], [b]) => (a < b ? -1 : 1));
const ADLAR = ["tablo", "tabloDosya", "gecmis", "tabloDurum"];

test("bakım kapalıyken hiçbir şey kopyalanmaz", async () => {
  const { f, tasima } = await ofis({ bakim: false });
  const once = f.commitler().length;
  assert.deepEqual(await tasima.kopyala(), { ok: false, kod: "bakim_gerekli" });
  assert.equal(f.commitler().length, once);
});

test("dört bölüm olduğu gibi, geçmişiyle kopyalanır; bakım işareti geride kalır; kaynak değişmez; sayaç en son yazılır", async () => {
  const { f, depo, tasima } = await ofis({ gecmis: 7, sayfa: 3 });
  const kaynak = JSON.stringify(ADLAR.map((a) => f.koleksiyon("deneme", a)));
  const once = f.commitler().length;
  const s = await tasima.kopyala();
  assert.equal(s.ok, true, JSON.stringify(s));
  for (const ad of ADLAR) assert.deepEqual(icerik(f, "canli", ad), icerik(f, "deneme", ad), ad);
  assert.equal(s.sayilar.gecmis, icerik(f, "deneme", "gecmis").length);
  assert.equal(f.belgeler.has(`${f.kok}/ortam/canli/tabloDurum/bakim`), false);
  assert.equal(JSON.stringify(ADLAR.map((a) => f.koleksiyon("deneme", a))), kaynak);
  const yazimlar = f.commitler().slice(once).flatMap((c) => c.govde.writes).filter((w) => w.update);
  assert.equal(yazimlar.every((w) => w.update.name.includes("/ortam/canli/") && w.currentDocument?.exists === false), true);
  assert.match(yazimlar.at(-1).update.name, /\/ortam\/canli\/tabloDurum\/surum$/);
  // the program reads the new folder as it read the old one, and starts there with maintenance off
  assert.deepEqual((await depo.oku("canli", "dosya-1", "'liste'!A1:B2")).degerler, (await depo.oku("deneme", "dosya-1", "'liste'!A1:B2")).degerler);
  assert.equal((await depo.bakimOku("canli")).acik, false);
});

test("ikinci kez basmak hiçbir şey yazmaz; yarıda kalan kopya tamamlanır", async () => {
  const { f, tasima } = await ofis();
  assert.equal((await tasima.kopyala()).ok, true);
  const once = f.commitler().length;
  assert.deepEqual((await tasima.kopyala()).yazilan, 0);
  assert.equal(f.commitler().length, once);
  f.belgeler.delete(`${f.kok}/ortam/canli/gecmis/g1`);
  f.belgeler.delete(`${f.kok}/ortam/canli/tabloDurum/surum`);
  const s = await tasima.kopyala();
  assert.deepEqual([s.ok, s.yazilan], [true, 2]);
});

test("hedefte farklı ya da fazla bir kayıt varsa durur ve üzerine yazmaz", async () => {
  for (const [yol, alan] of [["gecmis/g1", { kim: "başkası" }], ["tablo/yabanci", { bos: true }]]) {
    const { f, tasima } = await ofis();
    f.belgeler.set(`${f.kok}/ortam/canli/${yol}`, { fields: alanlarYaz(alan), updateTime: "x" });
    const once = f.commitler().length;
    assert.deepEqual(await tasima.kopyala(), { ok: false, kod: "hedef_dolu" });
    assert.equal(f.commitler().length, once);
  }
});

test("boş kaynak ve günlük yazma sınırı adıyla söylenir", async () => {
  const bos = firestoreSahte();
  const kapi = veritabaniKapisi({ getir: bos.getir });
  assert.equal((await tabloDeposu({ kapi }).bakimAyarla("deneme", "AY", true)).ok, true);
  assert.deepEqual(await ortamTasima({ kapi }).kopyala(), { ok: false, kod: "kaynak_bos" });
  const dar = await ofis({ gecmis: 30, sinir: 25 });
  assert.equal((await dar.tasima.kopyala()).kod, "gunluk_sinir");
});

test("GÜVENLİK: taşımada silme yoktur", () => {
  const kaynak = readFileSync(fileURLToPath(new URL("./tasima.mjs", import.meta.url)), "utf8");
  assert.equal(/DELETE|\bdelete\s*:|batchDelete|deleteDocument/.test(kaynak), false);
});

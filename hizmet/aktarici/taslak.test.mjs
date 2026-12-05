// node --test hizmet/aktarici/taslak.test.mjs
// 2.29: drafts tied to a case are kept in the office database so they follow the lawyer. Only the writer changes their own
// draft, a save names the version it started from, nothing is ever deleted, and the backup carries them.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { ofisli } from "./testOfis.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { zipAc, zipYaz } from "./zip.mjs";
import { paketAc, paketKur, yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { TASLAK_AZAMI } from "./koruma.mjs";

const SIR = "deneme-sirri";
const BAG = "baglantiDosyasi01";
const AN = new Date("2026-11-26T07:00:00Z");
const ID = `t${"a1".repeat(16)}`;
const ID2 = `t${"b2".repeat(16)}`;
const kayit = (metin) => JSON.stringify({ taslak: { id: "b1", ad: "Cevap dilekçesi", dosyaNo: "D-0001", paragraflar: [{ id: "p1", rol: "govde", metin }], surumler: [] }, acildi: 1 });
const veri = (metin, ek = {}) => ({ sahip: "ayse@example.test", dosyaNo: "D-0001", ad: "Cevap dilekçesi", guncel: AN.toISOString(), arsiv: false, kayit: kayit(metin), ...ek });

function depoKur(f = firestoreSahte()) {
  return { f, depo: tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => AN }), canliAcik: () => true, saat: () => AN }) };
}

test("2.29: a save names the version it started from; a stale one changes nothing; nothing is ever deleted", async () => {
  const { f, depo } = depoKur();
  assert.deepEqual(await depo.taslakYaz("deneme", ID, veri("bir"), 0), { ok: true, surum: 1, guncel: AN.toISOString() });
  assert.equal((await depo.taslakYaz("deneme", ID, veri("iki"), 1)).surum, 2);
  const eski = await depo.taslakYaz("deneme", ID, veri("üç"), 1);
  assert.deepEqual([eski.ok, eski.kod, eski.surum], [false, "cakisma", 2]);
  assert.equal((await depo.taslakOku("deneme", ID)).kayit.kayit, kayit("iki"));
  // the same save sent again (its answer was lost) is the same save, not a conflict
  assert.equal((await depo.taslakYaz("deneme", ID, veri("iki"), 1)).surum, 2);
  // another person cannot write over it
  assert.equal((await depo.taslakYaz("deneme", ID, veri("yabancı", { sahip: "can@example.test" }), 2)).kod, "taslak_baskasinin");
  // archiving keeps the text
  assert.equal((await depo.taslakYaz("deneme", ID, veri("iki", { arsiv: true }), 2)).surum, 3);
  assert.equal((await depo.taslakOku("deneme", ID)).kayit.arsiv, true);
  assert.equal(f.commitler().some((c) => c.govde.writes.some((w) => w.delete)), false);
});

test("2.29: a draft that is not one, is too big, or comes during maintenance is refused and nothing is written", async () => {
  const { f, depo } = depoKur();
  for (const [id, v] of [["b1", veri("x")], [ID, veri("x", { dosyaNo: "" })], [ID, veri("x", { kayit: "{}" })], [ID, veri("x", { sahip: "" })]]) assert.equal((await depo.taslakYaz("deneme", id, v, 0)).kod, "istek_bozuk");
  assert.equal((await depo.taslakYaz("deneme", ID, veri("ş".repeat(TASLAK_AZAMI)), 0)).kod, "taslak_buyuk");
  assert.equal(f.koleksiyon("deneme", "taslak").length, 0);
  assert.equal((await depo.bakimAyarla("deneme", "yonetici", true, "elle")).ok, true);
  assert.equal((await depo.taslakYaz("deneme", ID, veri("x"), 0)).kod, "bakimda");
  assert.equal(f.koleksiyon("deneme", "taslak").length, 0);
});

test("2.29: the list is read from the database once and kept up to date by the relay's own writes", async () => {
  const { f, depo } = depoKur();
  await depo.taslakYaz("deneme", ID, veri("bir"), 0);
  const ilk = await depo.taslakListe("deneme");
  assert.deepEqual(ilk.taslaklar.map((t) => [t.id, t.surum, t.dosyaNo, "kayit" in t]), [[ID, 1, "D-0001", false]]);
  const once = f.istekler.length;
  await depo.taslakListe("deneme");
  assert.equal(f.istekler.length, once, "no second read of the collection");
  await depo.taslakYaz("deneme", ID2, veri("iki"), 0);
  assert.equal((await depo.taslakListe("deneme")).taslaklar.length, 2);
});

// ---------- the routes ----------

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });
async function rolaKur() {
  const ekip = [["KISA AD", "AD", "E-POSTA", "AKTİF"], ["AY", "Ayşe", "ayse@example.test", "E"], ["CN", "Can", "can@example.test", "E"]];
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "g", expires_in: 3600 })), [[1, "EKİP", ekip]]);
  const klasor = mkdtempSync(join(tmpdir(), "taslak-"));
  writeFileSync(join(klasor, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(klasor, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri: klasor, sayfa: join(klasor, "yok.html"), port: 0, getir: o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const iste = async (kim, yol, govde) => {
    const y = await fetch(`${taban}${yol}`, { method: govde ? "POST" : "GET", headers: { ...(kim ? { cookie: `kcd_o=${oturumImzala(SIR, `${kim}@example.test`, Date.now() + 60_000)}` } : {}), ...(govde ? { "content-type": "application/json", origin: "http://localhost:0" } : {}) }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    return [y.status, await y.json().catch(() => null)];
  };
  return { o, iste, taban };
}

test("2.29: a member saves their own case draft; a colleague reads it, never changes it, and does not see it once archived", async () => {
  const { iste } = await rolaKur();
  const g = { taban: 0, dosyaNo: "D-0001", ad: "Cevap dilekçesi", kayit: kayit("bir"), sahip: "can@example.test" };
  assert.equal((await iste(null, "/aktarici/taslaklar"))[0], 401);
  const [d, y] = await iste("ayse", `/aktarici/taslak/${ID}`, g);
  assert.equal(d, 200, JSON.stringify(y));
  assert.equal(y.surum, 1);
  // the writer is who is signed in, whatever the page claims
  assert.equal((await iste("can", "/aktarici/taslaklar"))[1].taslaklar[0].sahip, "ayse@example.test");
  assert.equal((await iste("can", `/aktarici/taslak/${ID}`))[1].kayit, kayit("bir"));
  assert.deepEqual((await iste("can", `/aktarici/taslak/${ID}`, { ...g, taban: 1 })).slice(0, 1), [403]);
  // the page names whose draft it is sending: when somebody else has signed in meanwhile (another tab), nothing is written under them
  const [b, by] = await iste("can", `/aktarici/taslak/${ID2}`, { ...g, beklenen: "ayse@example.test" });
  assert.deepEqual([b, by.kod], [403, "taslak_baskasinin"]);
  assert.equal((await iste("can", `/aktarici/taslak/${ID2}`))[0], 404);
  const [c, cy] = await iste("ayse", `/aktarici/taslak/${ID}`, { ...g, taban: 0, kayit: kayit("başka") });
  assert.deepEqual([c, cy.kod, cy.surum], [409, "cakisma", 1]);
  assert.equal((await iste("ayse", `/aktarici/taslak/${ID}`, { ...g, taban: 1, arsiv: true }))[0], 200);
  assert.deepEqual((await iste("can", "/aktarici/taslaklar"))[1].taslaklar, []);
  assert.equal((await iste("can", `/aktarici/taslak/${ID}`))[0], 404);
  assert.equal((await iste("ayse", "/aktarici/taslaklar"))[1].taslaklar[0].arsiv, true);
  assert.equal((await iste("ayse", "/aktarici/taslak/b1", g))[0], 400);
});

// ---------- backup and restore ----------

async function yedekKur({ drive = driveSahte(), f = firestoreSahte(), kitaplar = [[BAG, { ad: "Bağlantı", sekmeler: [] }]] } = {}) {
  const { depo } = depoKur(f);
  for (const [id] of kitaplar) assert.equal((await depo.dosyaYaz("deneme", id, "tohum", { ad: "Bağlantı", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [{ ad: "AYARLAR", sekmeId: 1, sira: 0, satir: 10, sutun: 4, hucre: [["a"]], yapi: {} }] })).ok, true);
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "kcd-hukuk-test", saat: () => AN });
  return { f, drive, depo, hizmet };
}
const sonDosya = (o) => [...o.drive.dosyalar.values()].at(-1);

test("2.29: the backup carries the drafts and proves them; a restore brings back a lost one and never replaces a newer one", async () => {
  const o = await yedekKur();
  await o.depo.taslakYaz("deneme", ID, veri("yedekteki"), 0);
  const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.equal(r.son?.durum, "tamam", JSON.stringify(r));
  assert.deepEqual([...zipAc(sonDosya(o).icerik).keys()].filter((k) => k.startsWith("taslaklar/")), [`taslaklar/${ID}.json`]);
  // the day the database is lost
  const yeni = await yedekKur({ drive: o.drive, kitaplar: [] });
  const g = await yeni.hizmet.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, true, JSON.stringify(g));
  assert.equal((await yeni.depo.taslakOku("deneme", ID)).kayit.kayit, kayit("yedekteki"));
  assert.equal((await yeni.depo.taslakListe("deneme")).taslaklar.length, 1);
  // a draft written on since the backup keeps the newer text
  await o.depo.taslakYaz("deneme", ID, veri("sonradan yazılan"), 1);
  assert.equal((await o.hizmet.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad)).ok, true);
  assert.equal((await o.depo.taslakOku("deneme", ID)).kayit.kayit, kayit("sonradan yazılan"));
});

test("2.29: an office without drafts has exactly today's backup; a damaged draft entry refuses the whole file", async () => {
  const o = await yedekKur();
  await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  const icerik = zipAc(sonDosya(o).icerik);
  assert.equal("taslaklar" in JSON.parse(icerik.get("not.json").toString("utf8")), false);
  assert.equal(paketAc(sonDosya(o).icerik).taslaklar.size, 0);
  const p = paketKur(await o.depo.anlik("deneme"), { zaman: AN, surum: "x", ortam: "deneme", taslaklar: new Map([[ID, veri("bir")]]) });
  const bozuk = [...zipAc(p.zip)].map(([ad, v]) => [ad, ad === `taslaklar/${ID}.json` ? Buffer.from("{}") : v]);
  assert.throws(() => paketAc(zipYaz(bozuk, AN)), (e) => e.kod === "yedek_bozuk");
});

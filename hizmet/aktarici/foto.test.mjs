// node --test hizmet/aktarici/foto.test.mjs
// 17-S-05, step 1 of 2: team photos in their own records. This revision only READS them (a team row may hold the picture or
// `foto:<id>`; GET /aktarici/foto/<id> gives the picture of a reference; the backup carries the records and the restore writes
// them back). Nothing here writes a reference into a team row.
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

const SIR = "deneme-sirri";
const ORIGIN = "http://localhost:0";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const PNG = "iVBORw0KGgo=";
const FOTO = `data:image/png;base64,${PNG}`;
const JPG = "/9j/4AAQSkZJRgABAQ==";
const FOTO2 = `data:image/jpeg;base64,${JPG}`;
const ID1 = "uye-ayse-0001";
const ID2 = "uye_can_00002";
const BAG = "baglantiDosyasi01";
const AN = new Date("2026-11-26T07:00:00Z");

const fotoBelgesi = (f, ortam, id, foto) => f.belgeler.set(`${f.kok}/ortam/${ortam}/ekipFoto/${id}`, { fields: { foto: { stringValue: foto } }, updateTime: "2026-11-26T07:00:00.000000Z" });

// ---------- the store ----------

function depoKur(f = firestoreSahte()) {
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => AN }), canliAcik: () => true, saat: () => AN });
  return { f, depo };
}

test("17-S-05: the store gives the picture of a reference; an unknown, malformed or unsafe record is `foto_yok` and a bad id never reaches the database", async () => {
  const { f, depo } = depoKur();
  fotoBelgesi(f, "deneme", ID1, FOTO);
  fotoBelgesi(f, "deneme", "svg-kayit-0001", "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=");
  fotoBelgesi(f, "deneme", "bozuk-kayit-01", "javascript:alert(1)");
  assert.deepEqual(await depo.fotoOku("deneme", ID1), { ok: true, foto: FOTO });
  for (const id of ["yok-yok-yok-1", "svg-kayit-0001", "bozuk-kayit-01"]) assert.deepEqual(await depo.fotoOku("deneme", id), { ok: false, kod: "foto_yok" }, id);
  const once = f.istekler.length;
  for (const id of ["kisa", "x".repeat(41), "../ortam/canli/x", "a/b/c/d/e/f/g/h", "aa bb cc dd ee", "", undefined, 7]) assert.deepEqual(await depo.fotoOku("deneme", id), { ok: false, kod: "foto_yok" }, String(id));
  assert.equal(f.istekler.length, once, "no database read for an id of the wrong shape");
  // another environment's record is not this environment's
  fotoBelgesi(f, "canli", "baska-ortam-001", FOTO);
  assert.deepEqual(await depo.fotoOku("deneme", "baska-ortam-001"), { ok: false, kod: "foto_yok" });
});

// ---------- the route ----------

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });
async function rolaKur() {
  const ekip = [["KISA AD", "AD", "E-POSTA", "AKTİF", "FOTOĞRAF"], ["AY", "Ayşe", "ayse@example.test", "E", `foto:${ID1}`], ["CN", "Can", "can@example.test", "E", FOTO2]];
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "g", expires_in: 3600 })), [[1, "EKİP", ekip]]);
  const veri = mkdtempSync(join(tmpdir(), "foto-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { o, taban: `http://127.0.0.1:${sunucu.address().port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

test("17-S-05: GET /aktarici/foto/<id> gives the picture of a reference to a signed-in member, as bytes with its content type", async () => {
  const { o, taban, kapat } = await rolaKur();
  fotoBelgesi(o.f, "canli", ID1, FOTO);
  fotoBelgesi(o.f, "canli", ID2, FOTO2);
  const al = (id, init = {}) => fetch(`${taban}/aktarici/foto/${id}`, { headers: cerez("ayse@example.test"), ...init });
  const y = await al(ID1);
  assert.equal(y.status, 200);
  assert.equal(y.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await y.arrayBuffer()), Buffer.from(PNG, "base64"));
  assert.match(y.headers.get("cache-control"), /private/);
  const j = await al(ID2);
  assert.equal(j.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(Buffer.from(await j.arrayBuffer()), Buffer.from(JPG, "base64"));
  // the security headers of every answer are there
  assert.ok(y.headers.get("content-security-policy"));
  await kapat();
});

test("17-S-05: the photo route is for a signed-in member of this office only; unknown, malformed and another office's ids are 404 foto_yok; only GET", async () => {
  const { o, taban, kapat } = await rolaKur();
  fotoBelgesi(o.f, "canli", ID1, FOTO);
  fotoBelgesi(o.f, "deneme", "baska-ofis-0001", FOTO); // another environment: not this office's
  // not signed in: nothing is given and nothing is read
  const once = o.durum.cagri.length;
  const yok = await fetch(`${taban}/aktarici/foto/${ID1}`);
  assert.deepEqual([yok.status, (await yok.json()).kod], [401, "giris_yok"]);
  assert.equal(o.durum.cagri.length, once);
  // a person who is not on the team has no session worth anything: removed from the team since signing in
  const yabanci = await fetch(`${taban}/aktarici/foto/${ID1}`, { headers: cerez("yabanci@example.test") });
  assert.equal(yabanci.status === 401 || yabanci.status === 403, true);
  const uye = { headers: cerez("can@example.test") };
  for (const id of ["yok-yok-yok-1", "baska-ofis-0001", "kisa", "x".repeat(41), "a%2Fb%2Fc%2Fd%2Fe%2Ff%2Fg", "%2e%2e%2f%2e%2e%2fx1234567", "bad id with spaces"]) {
    const y = await fetch(`${taban}/aktarici/foto/${id}`, uye);
    assert.deepEqual([y.status, (await y.json()).kod], [404, "foto_yok"], id);
  }
  assert.equal((await fetch(`${taban}/aktarici/foto/`, uye)).status, 404);
  // only a read: a write on the photo door is not a route
  for (const yontem of ["POST", "PUT", "PATCH", "DELETE"]) {
    const y = await fetch(`${taban}/aktarici/foto/${ID1}`, { method: yontem, headers: { ...cerez("can@example.test"), origin: ORIGIN }, ...(yontem === "DELETE" ? {} : { body: "{}" }) });
    assert.equal(y.status, 405, yontem);
  }
  assert.equal(o.f.belgeler.has(`${o.f.kok}/ortam/canli/ekipFoto/${ID1}`), true, "the record is still there");
  await kapat();
});

// ---------- backup and restore ----------

const kitap = (ad, sekmeler) => ({ ad, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: sekmeler.map(([id, a, h], i) => ({ sekmeId: id, ad: a, sira: i, satir: 1000, sutun: 26, hucre: h, yapi: { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } })) });
const AYAR = () => kitap("Büro ayarları", [[11, "EKİP", [["AD SOYAD", "E-POSTA", "ROL", "AKTİF", "FOTOĞRAF"], ["Ayşe", "ayse@example.test", "yönetici", "EVET", `foto:${ID1}`]]], [12, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]]], [13, "NUMARALAR", [["TÜR", "TAVAN"], ["D", 10]]]]);

async function yedekKur({ drive = driveSahte(), f = firestoreSahte(), kitaplar = [[BAG, AYAR()]] } = {}) {
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => AN });
  const depo = tabloDeposu({ kapi, saat: () => AN, canliAcik: () => true });
  for (const [id, k] of kitaplar) assert.equal((await depo.dosyaYaz("deneme", id, "tohum", k)).ok, true);
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "kcd-hukuk-test", saat: () => AN });
  return { f, drive, depo, hizmet };
}
const sonDosya = (o) => [...o.drive.dosyalar.values()].at(-1);

test("17-S-05: a backup of an office without photo records has exactly today's shape (no photo entries, no photo note)", async () => {
  const o = await yedekKur();
  assert.equal((await o.hizmet.al("deneme", { kim: "ayse@example.test" })).ok, true);
  const icerik = zipAc(sonDosya(o).icerik);
  assert.equal([...icerik.keys()].some((k) => k.startsWith("fotolar/")), false);
  assert.equal("fotolar" in JSON.parse(icerik.get("not.json").toString("utf8")), false);
  assert.equal(paketAc(sonDosya(o).icerik).fotolar.size, 0);
});

test("17-S-05: a backup of an office with photo records carries them, proves them, and a restore into an empty database writes them back", async () => {
  const o = await yedekKur();
  fotoBelgesi(o.f, "deneme", ID1, FOTO);
  fotoBelgesi(o.f, "deneme", ID2, FOTO2);
  const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.son.durum, "tamam");
  const icerik = zipAc(sonDosya(o).icerik);
  assert.deepEqual([...icerik.keys()].filter((k) => k.startsWith("fotolar/")).sort(), [`fotolar/${ID2}.json`, `fotolar/${ID1}.json`].sort());
  const acilan = paketAc(sonDosya(o).icerik);
  assert.deepEqual([...acilan.fotolar].sort(), [[ID1, FOTO], [ID2, FOTO2]].sort());
  // an old reader of the file (today's `paketAc` ignores what it does not know) still opens the workbooks: the note has the same form plus one list
  assert.equal(acilan.not.bicim, 1);
  // the day the database is lost: a new database, the same Drive
  const yeni = await yedekKur({ drive: o.drive, kitaplar: [] });
  const g = await yeni.hizmet.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, true, JSON.stringify(g));
  assert.deepEqual(await yeni.depo.fotoOku("deneme", ID1), { ok: true, foto: FOTO });
  assert.deepEqual(await yeni.depo.fotoOku("deneme", ID2), { ok: true, foto: FOTO2 });
});

test("17-S-05: a restore of a backup made before photo records existed touches no photo record; a damaged photo entry refuses the whole file", async () => {
  const o = await yedekKur();
  const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  fotoBelgesi(o.f, "deneme", ID1, FOTO); // born after the backup: stays
  const g = await o.hizmet.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, true, JSON.stringify(g));
  assert.deepEqual(await o.depo.fotoOku("deneme", ID1), { ok: true, foto: FOTO });
  // a photo entry whose content differs from its checksum: refused whole
  const p = paketKur(await o.depo.anlik("deneme"), { zaman: AN, surum: "x", ortam: "deneme", fotolar: new Map([[ID1, FOTO]]) });
  const icerik = zipAc(p.zip);
  const girdiler = [...icerik].map(([ad, v]) => [ad, ad === `fotolar/${ID1}.json` ? Buffer.from(JSON.stringify({ id: ID1, foto: FOTO2 })) : v]);
  assert.throws(() => paketAc(zipYaz(girdiler, AN)), (e) => e.kod === "yedek_bozuk");
  // an entry that is not a picture is refused as well
  const kotu = paketKur(await o.depo.anlik("deneme"), { zaman: AN, surum: "x", ortam: "deneme", fotolar: new Map([[ID1, "data:text/html;base64,PGI+"]]) });
  assert.throws(() => paketAc(kotu.zip), (e) => e.kod === "yedek_bozuk");
});

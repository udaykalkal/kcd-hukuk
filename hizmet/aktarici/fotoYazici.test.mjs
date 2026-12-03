// node --test hizmet/aktarici/fotoYazici.test.mjs
// 19-S-05, step 2 of 2: team photos in their own record, the writer. A picture that arrives in a write of the team table is stored as its
// own record and the cell gets `foto:<id>`; an administrator's move takes the pictures still inside the rows to their own records, one by
// one, with a read-back before each row changes, and can be run again. Everything here runs on the fakes; no real data.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { ofisli } from "./testOfis.mjs";
import { beklenenOzeti, tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { fotoKur, fotoKimligiYap } from "./fotoYolu.mjs";

const SIR = "deneme-sirri";
const ORIGIN = "http://localhost:0";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}`, origin: ORIGIN, "content-type": "application/json" });
const PNG = "iVBORw0KGgo=";
const FOTO = `data:image/png;base64,${PNG}`;
const FOTO2 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
const ID1 = "uye-ayse-0001";
const BASLIK = ["KISA AD", "AD", "E-POSTA", "AKTİF", "FOTOĞRAF"];
const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

async function kur({ ekip, sarmal = (g) => g } = {}) {
  const satirlar = ekip ?? [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", `foto:${ID1}`], ["CN", "Can", "can@example.test", "E", ""], ["DN", "Deniz", "deniz@example.test", "E", FOTO2]];
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "g", expires_in: 3600 })), [[1, "EKİP", satirlar]]);
  const veri = mkdtempSync(join(tmpdir(), "fotoyaz-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: sarmal(o.getir) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}/aktarici`;
  // like the page: a save over a filled cell carries the fingerprint of the cells it read (R-21)
  const parmakli = async (govde) => {
    if (!govde?.yazimlar || govde.beklenen) return govde;
    const araliklar = govde.yazimlar.map((y) => y.aralik);
    const oku = await fetch(`${taban}/db/tablo/oku`, { method: "POST", headers: cerez("ayse@example.test"), body: JSON.stringify({ ortam: govde.ortam, dosya: govde.dosya, araliklar }) });
    const g = await oku.json();
    return oku.status === 200 ? { ...govde, beklenen: { r: araliklar, h: beklenenOzeti(g.degerler) } } : govde;
  };
  const gonder = async (kim, yol, govde, yontem = "POST") => fetch(`${taban}${yol}`, { method: yontem, headers: cerez(kim), ...(yontem === "GET" ? {} : { body: JSON.stringify(yol === "/db/tablo/yaz" ? await parmakli(govde) : (govde ?? {})) }) });
  const hucre = async (aralik) => (await (await gonder("ayse@example.test", "/db/tablo/oku", { ortam: "canli", dosya: "bag", araliklar: [aralik] })).json()).degerler[0][0]?.[0];
  const kayitlar = () => o.f.koleksiyon("canli", "ekipFoto");
  return { o, taban, gonder, hucre, kayitlar };
}

test("19-S-05: a member saves their own picture: it is stored as its own record, the cell holds foto:<id>, and the route serves it", async () => {
  const m = await kur();
  const y = await m.gonder("can@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!E3", degerler: [[FOTO]] }] });
  assert.equal(y.status, 200, await y.clone().text());
  const id = fotoKimligiYap(FOTO);
  assert.equal(await m.hucre("'EKİP'!E3"), `foto:${id}`);
  assert.equal(m.kayitlar().filter(([i]) => i === id).length, 1);
  const g = await fetch(`${m.taban}/foto/${id}`, { headers: cerez("ayse@example.test") });
  assert.equal(g.status, 200);
  assert.equal(g.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await g.arrayBuffer()), Buffer.from(PNG, "base64"));
  // the same picture again (another member, or the same one twice) finds its record: no second record
  await m.gonder("ayse@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[FOTO]] }] });
  assert.equal(m.kayitlar().filter(([i]) => i === id).length, 1);
  assert.equal(await m.hucre("'EKİP'!E2"), `foto:${id}`);
  // clearing a picture still works and stores nothing
  const once = m.kayitlar().length;
  assert.equal((await m.gonder("can@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!E3", degerler: [[""]] }] })).status, 200);
  assert.equal(await m.hucre("'EKİP'!E3"), undefined);
  assert.equal(m.kayitlar().length, once);
});

test("19-S-05: the rule that judges a member's write is unchanged: not another person's cell, not another cell, not a non-picture", async () => {
  const m = await kur();
  for (const yazim of [{ aralik: "'EKİP'!E2", degerler: [[FOTO]] }, { aralik: "'EKİP'!B3", degerler: [[FOTO]] }, { aralik: "'EKİP'!E3", degerler: [["data:text/html;base64,PGI+"]] }, { aralik: "'EKİP'!E3", degerler: [["rastgele metin"]] }]) {
    const y = await m.gonder("can@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [yazim] });
    assert.equal(y.status, 403, JSON.stringify(yazim).slice(0, 60));
  }
  assert.equal(m.kayitlar().length, 0);
  assert.equal(await m.hucre("'EKİP'!E3"), undefined);
});

test("19-S-05: an administrator's write of a picture into the team table is converted the same way", async () => {
  const m = await kur();
  const y = await m.gonder("sahip@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!A3:E3", degerler: [["CN", "Can", "can@example.test", "E", FOTO]] }] });
  assert.equal(y.status, 200, await y.clone().text());
  assert.equal(await m.hucre("'EKİP'!E3"), `foto:${fotoKimligiYap(FOTO)}`);
  assert.equal(await m.hucre("'EKİP'!B3"), "Can");
});

test("19-S-05: a write whose picture cannot be stored fails whole: the cell is left as it was and no reference points at nothing", async () => {
  const m = await kur({ sarmal: (g) => async (adres, init = {}) => (String(adres).includes("/ekipFoto/") && (init.method ?? "GET") === "GET" ? new Response("{}", { status: 404 }) : g(adres, init)) });
  const y = await m.gonder("can@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!E3", degerler: [[FOTO]] }] });
  assert.equal(y.status, 502);
  assert.equal((await y.json()).kod, "foto_okunamadi");
  assert.equal(await m.hucre("'EKİP'!E3"), undefined);
});

// ---------- the move ----------

test("19-S-05: the move lists how many, then moves them one by one; it is for an administrator only", async () => {
  const m = await kur();
  assert.equal((await fetch(`${m.taban}/foto/tasi`, { method: "POST", headers: { origin: ORIGIN }, body: "{}" })).status, 401);
  assert.equal((await m.gonder("can@example.test", "/foto/tasi", {})).status, 403);
  assert.equal((await m.gonder("sahip@example.test", "/foto/tasi", {}, "GET")).status, 405);
  // counting changes nothing
  const say = await (await m.gonder("sahip@example.test", "/foto/tasi", {})).json();
  assert.deepEqual([say.bulunan, say.tasinan, say.atlanan, say.hatalar], [1, 0, 0, []]);
  assert.equal(await m.hucre("'EKİP'!E4"), FOTO2);
  assert.equal(m.kayitlar().length, 0);
  // the move
  const s = await (await m.gonder("sahip@example.test", "/foto/tasi", { tasi: true })).json();
  assert.deepEqual([s.bulunan, s.tasinan, s.atlanan, s.hatalar], [1, 1, 0, []]);
  const id = fotoKimligiYap(FOTO2);
  assert.equal(await m.hucre("'EKİP'!E4"), `foto:${id}`);
  assert.deepEqual(m.kayitlar().map(([i]) => i), [id]);
  assert.equal((await fetch(`${m.taban}/foto/${id}`, { headers: cerez("ayse@example.test") })).headers.get("content-type"), "image/jpeg");
  // the other rows were not touched
  assert.equal(await m.hucre("'EKİP'!E2"), `foto:${ID1}`);
  assert.equal(await m.hucre("'EKİP'!B4"), "Deniz");
});

test("19-S-05: the move is safe to run again: nothing is left to move, nothing is duplicated, and a run that stopped half-way is finished by the next", async () => {
  const m = await kur({ ekip: [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", FOTO], ["CN", "Can", "can@example.test", "E", FOTO2], ["DN", "Deniz", "deniz@example.test", "E", FOTO]] });
  const ilk = await (await m.gonder("sahip@example.test", "/foto/tasi", { tasi: true })).json();
  assert.deepEqual([ilk.bulunan, ilk.tasinan], [3, 3]);
  assert.equal(m.kayitlar().length, 2, "two rows share one picture: one record");
  const ikinci = await (await m.gonder("sahip@example.test", "/foto/tasi", { tasi: true })).json();
  assert.deepEqual([ikinci.bulunan, ikinci.tasinan, ikinci.hatalar], [0, 0, []]);
  assert.equal(m.kayitlar().length, 2);
  // half-way: the record of a row exists already (an earlier run stored it, then stopped before changing the row)
  const yarim = await kur({ ekip: [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", FOTO]] });
  assert.equal((await yarim.o.f.getir(`https://firestore.googleapis.com/v1/x:commit`, { method: "POST", body: JSON.stringify({ writes: [{ update: { name: `${yarim.o.f.kok}/ortam/canli/ekipFoto/${fotoKimligiYap(FOTO)}`, fields: { foto: { stringValue: FOTO } } } }] }) })).status, 200);
  const s = await (await yarim.gonder("sahip@example.test", "/foto/tasi", { tasi: true })).json();
  assert.deepEqual([s.tasinan, s.hatalar], [1, []]);
  assert.equal(await yarim.hucre("'EKİP'!E2"), `foto:${fotoKimligiYap(FOTO)}`);
});

test("19-S-05: a record that cannot be read back leaves its row exactly as it was and is reported; the other rows go on", async () => {
  const kotuId = fotoKimligiYap(FOTO2);
  const m = await kur({
    ekip: [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", FOTO], ["CN", "Can", "can@example.test", "E", FOTO2]],
    sarmal: (g) => async (adres, init = {}) => (String(adres).includes(`/ekipFoto/${kotuId}`) && (init.method ?? "GET") === "GET" ? new Response("{}", { status: 404 }) : g(adres, init)),
  });
  const s = await (await m.gonder("sahip@example.test", "/foto/tasi", { tasi: true })).json();
  assert.deepEqual([s.bulunan, s.tasinan], [2, 1]);
  assert.deepEqual(s.hatalar, [{ satir: 3, kod: "foto_okunamadi" }]);
  assert.equal(await m.hucre("'EKİP'!E3"), FOTO2, "the row still holds its own picture");
  assert.equal(await m.hucre("'EKİP'!E2"), `foto:${fotoKimligiYap(FOTO)}`);
});

test("19-S-05: a row someone changed in the meantime is skipped, never overwritten", async () => {
  const f = firestoreSahte();
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir }), canliAcik: () => true });
  const k = { ad: "bag", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [{ sekmeId: 1, ad: "EKİP", sira: 0, satir: 100, sutun: 26, hucre: [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", FOTO]], yapi: { donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } }] };
  assert.equal((await depo.dosyaYaz("canli", "bag", "t", k)).ok, true);
  // the one who is moving reads the cell, then somebody saves another picture before the row is changed
  const asil = depo.yazCok;
  const sarilmis = { ...depo, yazCok: async (...a) => { await asil("canli", "bag", "baska", [{ aralik: "'EKİP'!E2", degerler: [[""]] }], { r: ["'EKİP'!E2"], h: beklenenOzeti((await depo.oku("canli", "bag", "'EKİP'!E2")).degerler) }); return asil(...a); } };
  const { fotolariTasi } = fotoKur({ tabloDepo: sarilmis, yanit: () => {} });
  const s = await fotolariTasi({ ortam: "canli", baglanti: "bag", kim: "sahip@example.test", tasi: true });
  assert.deepEqual([s.tasinan, s.atlanan], [0, 1]);
  assert.equal((await depo.oku("canli", "bag", "'EKİP'!E2")).degerler[0][0]?.[0], undefined, "the other person's change stands");
});

test("19-S-05: a backup taken after the move restores the photos and the references", async () => {
  const f = firestoreSahte();
  const AN = new Date("2026-12-01T07:00:00Z");
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => AN }), saat: () => AN, canliAcik: () => true });
  const sek = (id, ad, h) => ({ sekmeId: id, ad, sira: id, satir: 1000, sutun: 26, hucre: h, yapi: { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } });
  const kitap = { ad: "Büro ayarları", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [sek(11, "EKİP", [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", FOTO]]), sek(12, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]]), sek(13, "NUMARALAR", [["TÜR", "TAVAN"], ["D", 10]])] };
  assert.equal((await depo.dosyaYaz("deneme", "bag", "t", kitap)).ok, true);
  const { fotolariTasi } = fotoKur({ tabloDepo: depo, yanit: () => {} });
  const t = await fotolariTasi({ ortam: "deneme", baglanti: "bag", kim: "a@x.test", tasi: true });
  assert.equal(t.tasinan, 1);
  const drive = driveSahte();
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => "bag", surum: "test", saat: () => AN });
  const r = await hizmet.al("deneme", { kim: "a@x.test" });
  assert.equal(r.ok, true, JSON.stringify(r));
  // the day the database is lost
  const f2 = firestoreSahte();
  const depo2 = tabloDeposu({ kapi: veritabaniKapisi({ getir: f2.getir, saat: () => AN }), saat: () => AN, canliAcik: () => true });
  const hizmet2 = yedekHizmeti({ depo: depo2, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => "bag", surum: "test", saat: () => AN });
  const g = await hizmet2.geriYukle("deneme", "a", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, true, JSON.stringify(g));
  const id = fotoKimligiYap(FOTO);
  assert.deepEqual(await depo2.fotoOku("deneme", id), { ok: true, foto: FOTO });
  assert.equal((await depo2.oku("deneme", "bag", "'EKİP'!E2")).degerler[0][0][0], `foto:${id}`);
});

// ---------- the limit ----------

test("19-S-05: the size of a team cell goes back to a small figure once no inline picture is left; while one is left it does not", async () => {
  const uzun = "x".repeat(500);
  const kalan = await kur();
  const a = await kalan.gonder("sahip@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!B2", degerler: [[uzun]] }] });
  assert.equal(a.status, 200, "a picture is still inside a row: no new limit yet");
  const temiz = await kur({ ekip: [BASLIK, ["AY", "Ayşe", "ayse@example.test", "E", `foto:${ID1}`]] });
  const b = await temiz.gonder("sahip@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!B2", degerler: [[uzun]] }] });
  assert.equal(b.status, 403);
  assert.equal((await b.json()).kod, "baglanti_yazma_yasak");
  // an ordinary cell and a new picture (which becomes a reference) are fine
  assert.equal((await temiz.gonder("sahip@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!B2", degerler: [["Ayşe Yılmaz"]] }] })).status, 200);
  assert.equal((await temiz.gonder("ayse@example.test", "/db/tablo/yaz", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[FOTO]] }] })).status, 200);
});

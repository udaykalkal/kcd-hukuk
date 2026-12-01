// node --test hizmet/aktarici/yedekYollari.test.mjs
// The backup routes of the relay, end to end, over a fake database and a fake Drive. No real Google is touched.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { ofisli, tohumla } from "./testOfis.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { paketAc } from "./yedek.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const ORIGIN = "http://localhost:0";
const YONETICI = "sahip@example.test";
const UYE = "uye@example.test";
const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["müvekkil kökü", "KCD", "1MuvekkilKoku0001", "Müvekkiller", "VAR"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"], ["yedekler", "KCD", "1YedekSaltOkunur01", "Eski", "YOK"]];
const TAKVIMLER = [["TAKVİM ID", "BÜRO", "ROL", "AD", "YAZMA"], ["ofis@example.test", "KCD", "duruşma", "Duruşma", "VAR"]];
const AYAR = [[1, "KLASÖRLER", KLASORLER], [2, "TAKVİMLER", TAKVIMLER], [3, "NUMARALAR", [["TÜR", "TAVAN"], ["D", 2]]]];

async function kur({ sekmeler = AYAR, ayar = {}, sar = null } = {}) {
  const drive = driveSahte();
  const takvim = [];
  const google = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "o", expires_in: 3600 }));
    if (s.includes("/calendar/v3/")) { takvim.push(init.method ?? "GET"); return new Response("{}"); }
    return drive.iste(adres, init);
  };
  const o = await ofisli(google, sekmeler);
  if (sekmeler) await tohumla(o.f, "veriDosyasi000001", [[7, "DAVALAR", [["KCD NO"], ["D-0001"]]]]);
  const veri = mkdtempSync(join(tmpdir(), "yedek-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [YONETICI], ...ayar }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: sar ? sar(o.getir) : o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const iste = (yol, govde = {}, kim = YONETICI, method = "POST") => fetch(`${taban}/aktarici/${yol}`, { method, headers: { ...(kim ? cerez(kim) : {}), origin: ORIGIN, "content-type": "application/json" }, ...(method === "GET" ? {} : { body: JSON.stringify(govde) }) });
  const yedekle = async (govde, kim) => { const y = await iste("db/tablo/yedek", govde, kim); return { durum: y.status, ...(await y.json()) }; };
  return { drive, o, takvim, iste, yedekle };
}
const YOLLAR = ["yedek", "yedek-durum", "yedek-liste", "yedek-indir", "geri-yukle", "bakim"];

test("every backup route is for a signed-in yönetici, by POST only; nobody else changes or learns anything", async () => {
  const a = await kur();
  const commit = a.o.f.commitler().length;
  for (const yol of YOLLAR) {
    assert.equal((await a.iste(`db/tablo/${yol}`, { acik: true }, null)).status, 401, yol);
    const uye = await a.iste(`db/tablo/${yol}`, { acik: true, otomatik: true }, UYE);
    assert.deepEqual([uye.status, (await uye.json()).kod], [403, "yonetici_degil"], yol);
    assert.equal((await a.iste(`db/tablo/${yol}`, {}, YONETICI, "GET")).status, 405, yol);
  }
  assert.equal(a.o.f.commitler().length, commit);
  assert.equal(a.drive.cagrilar.length, 0);
});

test("take, see, list and download a backup", async () => {
  const a = await kur();
  const y = await a.yedekle({ otomatik: true });
  assert.deepEqual([y.durum, y.son.durum], [200, "tamam"], JSON.stringify(y));
  assert.deepEqual([...a.drive.dosyalar.values()][0].parents, [YEDEK_KLASORU]);
  assert.equal((await a.yedekle({ otomatik: true })).zaten, true);
  const d = await (await a.iste("db/tablo/yedek-durum")).json();
  assert.deepEqual([d.bugunAlindi, d.indirmeGerekli, d.bakim.acik, d.tablolar.length > 0], [true, true, false, true]);
  const l = await (await a.iste("db/tablo/yedek-liste")).json();
  assert.equal(l.yedekler.length, 1);
  const i = await a.iste("db/tablo/yedek-indir", { dosyaId: l.yedekler[0].id });
  assert.deepEqual([i.status, i.headers.get("content-type"), i.headers.get("cache-control")], [200, "application/zip", "no-store"]);
  assert.match(i.headers.get("content-disposition"), /^attachment; filename\*=UTF-8''KCD%20Yedek%20/);
  const zip = Buffer.from(await i.arrayBuffer());
  assert.equal(paketAc(zip).not.surum, "yerel");
  assert.equal((await (await a.iste("db/tablo/yedek-durum")).json()).indirmeGerekli, false);
  const yok = await a.iste("db/tablo/yedek-indir", { dosyaId: "yok00000000000" });
  assert.deepEqual([yok.status, (await yok.json()).kod], [404, "yedek_yok"]);
});

test("a failed backup answers with its reason, not with success", async () => {
  const a = await kur();
  a.drive.durum.yukle = 403;
  const y = await a.yedekle({ otomatik: true });
  assert.deepEqual([y.durum, y.kod, y.son.durum], [403, "yedek_yazilamadi", "basarisiz"]);
});

test("maintenance freezes every write of the office: records, numbers, calendar and documents; reading goes on", async () => {
  const a = await kur();
  assert.equal((await a.iste("db/tablo/bakim", { acik: true })).status, 200);
  const yaz = await a.iste("db/tablo/yaz", { dosya: "veriDosyasi000001", yazimlar: [{ aralik: "'DAVALAR'!A2", degerler: [["x"]] }] }, UYE);
  assert.deepEqual([yaz.status, (await yaz.json()).kod], [423, "bakimda"]);
  assert.equal((await a.iste("db/tablo/numara", { dosya: "bag", onek: "D" }, UYE)).status, 423);
  for (const [yol, method] of [["takvim/v3/calendars/ofis%40example.test/events", "POST"], ["takvim/v3/calendars/ofis%40example.test/events/olay1", "DELETE"], ["belge/kaydet", "POST"], ["belge/klasor", "POST"]]) {
    const y = await a.iste(yol, {}, UYE, method);
    assert.deepEqual([y.status, (await y.json()).kod], [423, "bakimda"], yol);
  }
  assert.deepEqual([a.takvim.length, a.drive.cagrilar.length], [0, 0]);
  assert.equal((await a.iste("takvim/v3/calendars/ofis%40example.test/events", {}, UYE, "GET")).status, 200);
  const oku = await (await a.iste("db/tablo/oku", { dosya: "veriDosyasi000001", araliklar: ["'DAVALAR'!A2"] }, UYE)).json();
  assert.deepEqual([oku.bakim, oku.degerler[0]], [true, [["D-0001"]]]);
  assert.equal((await a.iste("db/tablo/bakim", { acik: false })).status, 200);
  assert.equal((await a.iste("db/tablo/numara", { dosya: "bag", onek: "D" }, UYE)).status, 200);
});

test("maintenance check fails closed: when its state cannot be read, protected Drive and Calendar writes answer 503 and send nothing", async () => {
  const durum = { bozuk: false };
  // the state document cannot be read (the database is out of reach for that one read)
  const sar = (getir) => async (adres, init) => {
    if (durum.bozuk && String(adres).includes("tabloDurum/bakim")) throw new Error("ECONNRESET");
    return getir(adres, init);
  };
  const a = await kur({ sar });
  // the calendar list is read (and kept for a few minutes) while the state is still readable
  assert.equal((await a.iste("takvim/v3/calendars/ofis%40example.test/events", {}, UYE, "GET")).status, 200);
  durum.bozuk = true;
  for (const [yol, method] of [["takvim/v3/calendars/ofis%40example.test/events", "POST"], ["takvim/v3/calendars/ofis%40example.test/events/olay1", "DELETE"], ["belge/kaydet", "POST"], ["belge/klasor", "POST"]]) {
    const y = await a.iste(yol, {}, UYE, method);
    assert.deepEqual([y.status, (await y.json()).kod], [503, "bakim_okunamadi"], yol);
  }
  assert.deepEqual([a.takvim.filter((m) => m !== "GET").length, a.drive.cagrilar.length], [0, 0]);
  // reading goes on, and once the state can be read again the write is judged as before
  assert.equal((await a.iste("takvim/v3/calendars/ofis%40example.test/events", {}, UYE, "GET")).status, 200);
  durum.bozuk = false;
  const tekrar = await a.iste("takvim/v3/calendars/ofis%40example.test/events", {}, UYE, "POST");
  assert.notEqual(tekrar.status, 503);
  assert.notEqual(tekrar.status, 423);
});

test("restore over the web needs the exact name and brings the records back", async () => {
  const a = await kur();
  const y = await a.yedekle({});
  await a.iste("db/tablo/yaz", { dosya: "veriDosyasi000001", yazimlar: [{ aralik: "'DAVALAR'!A2", degerler: [["BOZULDU"]] }] }, UYE);
  const onaysiz = await a.iste("db/tablo/geri-yukle", { dosyaId: y.son.dosyaId });
  assert.deepEqual([onaysiz.status, (await onaysiz.json()).kod], [400, "onay_gerekli"]);
  const g = await a.iste("db/tablo/geri-yukle", { dosyaId: y.son.dosyaId, onay: y.son.ad });
  assert.equal(g.status, 200);
  const oku = await (await a.iste("db/tablo/oku", { dosya: "veriDosyasi000001", araliklar: ["'DAVALAR'!A2"] }, UYE)).json();
  assert.deepEqual(oku.degerler[0], [["D-0001"]]);
});

test("R-16: a folder the page names must be a bound, writable 'yedekler' folder", async () => {
  const a = await kur();
  for (const klasor of ["1BaskaKlasorId00001", "1MuvekkilKoku0001", "1YedekSaltOkunur01", "root", "", 5]) {
    const y = await a.yedekle({ klasor });
    assert.deepEqual([y.durum, y.kod], [403, "izin_yok"], String(klasor));
  }
  assert.equal(a.drive.dosyalar.size, 0);
  assert.equal((await a.yedekle({ klasor: YEDEK_KLASORU })).durum, 200);
});

test("the day the database is lost: the folder named by the host is used only while there are no settings at all", async () => {
  const saglam = await kur();
  const y = await saglam.yedekle({});
  const zip = [...saglam.drive.dosyalar.values()][0].icerik;
  const bos = await kur({ sekmeler: null, ayar: { yedekKlasoru: YEDEK_KLASORU } });
  const id = bos.drive.ekle(y.son.ad, zip);
  const l = await (await bos.iste("db/tablo/yedek-liste")).json();
  assert.deepEqual(l.yedekler?.map((x) => x.id), [id], JSON.stringify(l));
  assert.equal((await bos.iste("db/tablo/geri-yukle", { dosyaId: id, onay: y.son.ad })).status, 200);
  assert.equal((await bos.iste("db/tablo/numara", { dosya: "bag", onek: "D" }, UYE)).status, 200);
  // with settings present but no folder bound, the host's name is not used
  const bagsiz = await kur({ sekmeler: [[1, "KLASÖRLER", KLASORLER.slice(0, 2)]], ayar: { yedekKlasoru: YEDEK_KLASORU } });
  assert.equal((await bagsiz.yedekle({})).kod, "yedek_klasoru_yok");
});

// node --test hizmet/aktarici/yazmaKilidi.test.mjs  (PLAN 4a.3: the write lock and the shared number counter, through the relay's database routes)
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, beklenenOzeti, kilitKur, oturumImzala } from "./aktarici.mjs";
import { ofisli } from "./testOfis.mjs";

const SIR = "deneme-sirri";
const cerez = { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}` };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const google = async () => new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));

/** The relay over a fake database that answers slowly enough for requests to overlap. */
async function kur(sekmeler, ayar = {}) {
  const o = await ofisli(google, sekmeler);
  const getir = async (adres, init) => (await bekle(5), o.getir(adres, init));
  const veri = mkdtempSync(join(tmpdir(), "kilit-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", ...ayar }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const gonder = (yol, govde, h = baslik) => fetch(`${taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: h, body: JSON.stringify({ ortam: "canli", ...govde }) });
  const hucre = async (aralik) => (await (await gonder("oku", { dosya: "bag", araliklar: [aralik] })).json()).degerler[0];
  return { taban, gonder, hucre, kapat: () => new Promise((r) => sunucu.close(r)) };
}

const baslik = { ...cerez, origin: "http://localhost:0", "content-type": "application/json" };
const ayarlar = (deger) => [[1, "AYARLAR", [["AD", "DEĞER"], ["a", deger]]]];
const yaz = (a, deger, beklenen) => a.gonder("yaz", { dosya: "bag", yazimlar: [{ aralik: "'AYARLAR'!B2", degerler: [[deger]] }], ...(beklenen ? { beklenen } : {}) });
const eskiBekleyen = { r: ["'AYARLAR'!B2"], h: beklenenOzeti([[["eski"]]]) };

test("özet: boş hücreler ve sondaki boşluklar sayılmaz; aynı değer aynı özet (sayfadaki beklenen.ts ile aynı değer)", () => {
  assert.equal(beklenenOzeti([[["a", ""]], [[]]]), beklenenOzeti([[["a"]], []]));
  assert.notEqual(beklenenOzeti([[["a"]]]), beklenenOzeti([[["b"]]]));
  assert.equal(beklenenOzeti([[["Açık"]], [[2]]]), "1pkppib3wtc");
});

test("kilit: aynı anahtardaki işler sırayla, başka anahtar beklemez, hata kilidi bırakır", async () => {
  const k = kilitKur();
  const iz = [];
  const is = (ad, ms) => async () => {
    iz.push(`${ad}+`);
    await bekle(ms);
    iz.push(`${ad}-`);
    return ad;
  };
  const hepsi = await Promise.all([k("a", is("1", 20)), k("a", is("2", 1)), k("b", is("3", 1))]);
  assert.deepEqual(hepsi, ["1", "2", "3"]);
  assert.ok(iz.indexOf("1-") < iz.indexOf("2+"));
  assert.ok(iz.indexOf("3+") < iz.indexOf("1-"));
  await assert.rejects(k("a", async () => Promise.reject(new Error("x"))));
  assert.equal(await k("a", async () => "sonra"), "sonra");
});

test("beklenen özet tutuyorsa yazılır; tutmuyorsa 409 cakisma ve hiçbir şey yazılmaz", async () => {
  const a = await kur(ayarlar("eski"));
  assert.equal((await yaz(a, "yeni", eskiBekleyen)).status, 200);
  const kotu = await yaz(a, "baska", eskiBekleyen);
  assert.equal(kotu.status, 409);
  assert.deepEqual(await kotu.json(), { kod: "cakisma" });
  assert.deepEqual(await a.hucre("'AYARLAR'!B2"), [["yeni"]]);
  // R-21: without a guard a filled cell is never written over; an empty cell still takes a plain write (the lock serialises it)
  const duz = await yaz(a, "duz");
  assert.equal(duz.status, 400);
  assert.deepEqual(await a.hucre("'AYARLAR'!B2"), [["yeni"]]);
  assert.equal((await a.gonder("yaz", { dosya: "bag", yazimlar: [{ aralik: "'AYARLAR'!C2", degerler: [["bos hucre"]] }] })).status, 200);
  // a broken guard is refused before anything is written
  assert.equal((await yaz(a, "bozuk", { r: "x" })).status, 400);
  assert.deepEqual(await a.hucre("'AYARLAR'!B2"), [["yeni"]]);
  await a.kapat();
});

test("iki yazma aynı hücreye aynı anda: biri yazılır, öteki 409 alır", async () => {
  const a = await kur(ayarlar("eski"));
  const yanitlar = await Promise.all([yaz(a, "ilk", eskiBekleyen), yaz(a, "ikinci", eskiBekleyen)]);
  assert.deepEqual(yanitlar.map((y) => y.status).sort(), [200, 409]);
  const kazanan = yanitlar[0].status === 200 ? "ilk" : "ikinci";
  assert.deepEqual(await a.hucre("'AYARLAR'!B2"), [[kazanan]]);
  await a.kapat();
});

test("numara: 20 eşzamanlı istek 20 ayrı numara alır; en: sayfanın gördüğü en yüksek sayının altına inmez", async () => {
  const a = await kur([[1, "NUMARALAR", [["TÜR", "TAVAN"], ["G", "5"]]]]);
  const iste = (govde) => a.gonder("numara", govde);
  const yanit = await Promise.all(Array.from({ length: 20 }, () => iste({ dosya: "bag", onek: "g", adet: 1, en: 0 })));
  assert.ok(yanit.every((y) => y.status === 200));
  const sonlar = (await Promise.all(yanit.map((y) => y.json()))).map((j) => j.son);
  assert.equal(new Set(sonlar).size, 20);
  assert.deepEqual([...sonlar].sort((x, y) => x - y), Array.from({ length: 20 }, (_, i) => 6 + i));
  assert.deepEqual(await a.hucre("'NUMARALAR'!B2"), [[25]]);
  // a series with no row yet gets one; the page's own highest number lifts it
  const y2 = await (await iste({ dosya: "bag", onek: "N", adet: 3, en: 40 })).json();
  assert.equal(y2.son, 43);
  assert.deepEqual(await a.hucre("'NUMARALAR'!A3:B3"), [["N", 43]]);
  await a.kapat();
});

test("numara: yalnız bağlantı dosyası ve geçerli seri; giriş ister", async () => {
  const a = await kur([[1, "NUMARALAR", [["TÜR", "TAVAN"]]]]);
  const dene = (govde, h) => a.gonder("numara", govde, h);
  assert.equal((await dene({ dosya: "baska", onek: "G", adet: 1 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "../", adet: 1 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "G", adet: 500 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "G", adet: 1 }, { origin: "http://localhost:0", "content-type": "application/json" })).status, 401);
  // a GET carries no request: nothing is taken
  assert.equal((await fetch(`${a.taban}/aktarici/db/tablo/numara`, { headers: cerez })).status, 400);
  await a.kapat();
});

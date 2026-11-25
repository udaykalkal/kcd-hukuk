// node --test hizmet/aktarici/yazmaKilidi.test.mjs  (PLAN 4a.3: the write lock per file and the shared number counter)
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, beklenenOzeti, kilitKur, oturumImzala } from "./aktarici.mjs";

const SIR = "deneme-sirri";
const cerez = { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}` };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

/** A small Sheets that keeps cells in memory and answers slowly, so requests really overlap. */
function sahteSheets(hucreler) {
  const yazimlar = [];
  const getir = async (adres, init = {}) => {
    await bekle(5);
    if (adres.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
    const u = new URL(adres);
    const yol = decodeURIComponent(u.pathname);
    const json = (g, kod = 200) => new Response(JSON.stringify(g), { status: kod, headers: { "content-type": "application/json" } });
    if (yol.endsWith("/values:batchGet")) return json({ valueRanges: u.searchParams.getAll("ranges").map((r) => ({ range: r, values: hucreler.has(r) ? [[hucreler.get(r)]] : [] })) });
    if (yol.endsWith("/values:batchUpdate")) {
      for (const d of JSON.parse(init.body).data) {
        hucreler.set(d.range, d.values[0][0]);
        yazimlar.push(d.range);
      }
      return json({});
    }
    if (yol.includes("/values/NUMARALAR!A1:Z500")) {
      const hepsi = [["TÜR", "TAVAN"]];
      const sat = new Map();
      for (const [k, v] of hucreler) {
        const m = /^NUMARALAR!([AB])(\d+)$/.exec(k);
        if (!m) continue;
        const r = sat.get(Number(m[2])) ?? [];
        r[m[1] === "A" ? 0 : 1] = v;
        sat.set(Number(m[2]), r);
      }
      for (const [n, r] of [...sat].sort((a, b) => a[0] - b[0])) hepsi[n - 1] = r;
      return json({ values: hepsi });
    }
    const m = /\/values\/(NUMARALAR![AB]\d+)$/.exec(yol);
    if (m && init.method === "PUT") {
      hucreler.set(m[1], JSON.parse(init.body).values[0][0]);
      return json({});
    }
    return json({ error: "yok" }, 404);
  };
  return { getir, yazimlar };
}

async function kur(getir, ayar = {}) {
  const veri = mkdtempSync(join(tmpdir(), "kilit-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s", baglanti: "bag", ...ayar }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  return { taban: `http://127.0.0.1:${sunucu.address().port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

const yaz = (taban, dosya, aralik, deger, beklenen) =>
  fetch(`${taban}/aktarici/sheets/v4/spreadsheets/${dosya}/values:batchUpdate`, {
    method: "POST",
    headers: { ...cerez, origin: "http://localhost:0", "content-type": "application/json", ...(beklenen ? { "x-kcd-beklenen": encodeURIComponent(JSON.stringify(beklenen)) } : {}) },
    body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: [{ range: aralik, values: [[deger]] }] }),
  });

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
  const hucreler = new Map([["A!B2", "eski"]]);
  const s = sahteSheets(hucreler);
  const a = await kur(s.getir, { tablolar: ["dosya1"] });
  const iyi = await yaz(a.taban, "dosya1", "A!B2", "yeni", { r: ["A!B2"], h: beklenenOzeti([[["eski"]]]) });
  assert.equal(iyi.status, 200);
  assert.equal(hucreler.get("A!B2"), "yeni");
  const kotu = await yaz(a.taban, "dosya1", "A!B2", "baska", { r: ["A!B2"], h: beklenenOzeti([[["eski"]]]) });
  assert.equal(kotu.status, 409);
  assert.deepEqual(await kotu.json(), { kod: "cakisma" });
  assert.equal(hucreler.get("A!B2"), "yeni");
  assert.deepEqual(s.yazimlar, ["A!B2"]);
  // no header: written as before (the lock still serialises it)
  assert.equal((await yaz(a.taban, "dosya1", "A!B2", "duz")).status, 200);
  // a broken header is refused before anything is written
  const bozuk = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/dosya1/values:batchUpdate`, { method: "POST", headers: { ...cerez, origin: "http://localhost:0", "x-kcd-beklenen": "%7Bnot", "content-type": "application/json" }, body: "{}" });
  assert.equal(bozuk.status, 400);
  await a.kapat();
});

test("iki yazma aynı hücreye aynı anda: biri yazılır, öteki 409 alır", async () => {
  const hucreler = new Map([["A!B2", "eski"]]);
  const s = sahteSheets(hucreler);
  const a = await kur(s.getir);
  const bek = { r: ["A!B2"], h: beklenenOzeti([[["eski"]]]) };
  const yanitlar = await Promise.all([yaz(a.taban, "dosya1", "A!B2", "ilk", bek), yaz(a.taban, "dosya1", "A!B2", "ikinci", bek)]);
  assert.deepEqual(yanitlar.map((y) => y.status).sort(), [200, 409]);
  assert.equal(s.yazimlar.length, 1);
  await a.kapat();
});

test("numara: 20 eşzamanlı istek 20 ayrı numara alır; en: sayfanın gördüğü en yüksek sayının altına inmez", async () => {
  const hucreler = new Map([["NUMARALAR!A2", "G"], ["NUMARALAR!B2", "5"]]);
  const s = sahteSheets(hucreler);
  const a = await kur(s.getir);
  const iste = (govde) => fetch(`${a.taban}/aktarici/numara`, { method: "POST", headers: { ...cerez, origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify(govde) });
  const yanit = await Promise.all(Array.from({ length: 20 }, () => iste({ dosya: "bag", onek: "g", etiket: "k1", adet: 1, en: 0 })));
  assert.ok(yanit.every((y) => y.status === 200));
  const sonlar = (await Promise.all(yanit.map((y) => y.json()))).map((j) => j.son);
  assert.equal(new Set(sonlar).size, 20);
  assert.deepEqual([...sonlar].sort((x, y) => x - y), Array.from({ length: 20 }, (_, i) => 6 + i));
  assert.equal(hucreler.get("NUMARALAR!B2"), 25);
  // a series with no row yet gets one; the page's own highest number lifts it
  const y2 = await (await iste({ dosya: "bag", onek: "N", etiket: "k1", adet: 3, en: 40 })).json();
  assert.equal(y2.son, 43);
  assert.equal(hucreler.get("NUMARALAR!A3"), "N");
  assert.equal(hucreler.get("NUMARALAR!B3"), 43);
  await a.kapat();
});

test("numara: yalnız bağlantı dosyası ve geçerli seri; giriş ister", async () => {
  const s = sahteSheets(new Map());
  const a = await kur(s.getir);
  const baslik = { ...cerez, origin: "http://localhost:0", "content-type": "application/json" };
  const dene = (govde, h = baslik) => fetch(`${a.taban}/aktarici/numara`, { method: "POST", headers: h, body: JSON.stringify(govde) });
  assert.equal((await dene({ dosya: "baska", onek: "G", etiket: "k1", adet: 1 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "../", etiket: "k1", adet: 1 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "G", etiket: "k1", adet: 500 })).status, 400);
  assert.equal((await dene({ dosya: "bag", onek: "G", etiket: "k1", adet: 1 }, { origin: "http://localhost:0", "content-type": "application/json" })).status, 401);
  assert.equal((await fetch(`${a.taban}/aktarici/numara`, { headers: cerez })).status, 405);
  await a.kapat();
});

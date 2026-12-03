// node --test hizmet/aktarici/takvimBaglama.test.mjs
import { baglantiDuzenlemesiDenetle } from "./koruma.mjs";
// The one write the page may make into TAKVİMLER (which calendar a büro's records go to): who, which cells, which values.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ofisli } from "./testOfis.mjs";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { beklenenOzeti } from "./tabloDeposu.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const ORIGIN = "http://localhost:0";
const YONETICI = "sahip@example.test";
const UYE = "uye@example.test";

const T = "deneme@group.calendar.example.test";
const Y = "ayh@group.calendar.example.test";
const R1 = "asil.durusma@group.calendar.example.test";
const R2 = "asil.gorev@group.calendar.example.test";
const BASLIK = ["BÜRO", "ROL", "TAKVİM ID", "YAZMA"];
const TAKVIMLER = () => [BASLIK, ["KCD", "duruşma", T, "VAR"], ["KCD", "görev", T, "VAR"], ["AYH", "duruşma", Y, "YOK"], ["AYH", "görev", Y, "YOK"], ["ASIL", "duruşma", R1, "YOK"], ["ASIL", "görev", R2, "YOK"]];

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

async function kur(ayar, jeton, getir) {
  const veri = mkdtempSync(join(tmpdir(), "takvim-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, ...ayar }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify(jeton));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { taban: `http://127.0.0.1:${sunucu.address().port}` };
}

async function ofis({ takvimler = TAKVIMLER() } = {}) {
  const giden = [];
  const google = async (adres, init = {}) => {
    const u = new URL(adres);
    if (u.host === "oauth2.googleapis.com") return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    giden.push({ yontem: init.method ?? "GET", yol: u.pathname });
    return new Response(JSON.stringify({ id: "olay1", items: [] }));
  };
  const o = await ofisli(google, [[1, "TAKVİMLER", takvimler], [2, "AYARLAR", [["ANAHTAR", "DEĞER"], ["a", "b"]]], [3, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["UY", UYE, "E"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [YONETICI] }, { yenileme: "r" }, o.getir);
  const gonder = (yol, kim, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const oku = async () => (await (await gonder("oku", YONETICI, { ortam: "canli", dosya: "bag", araliklar: ["'TAKVİMLER'!A1:Z50", "'AYARLAR'!A1:B5"] })).json()).degerler;
  // like the page: the table is read first and its fingerprint goes with the write (R-21: no write over a filled cell without one)
  const yaz = async (kim, yazimlar) => gonder("yaz", kim, { ortam: "canli", dosya: "bag", yazimlar, beklenen: { r: ["'TAKVİMLER'!A1:Z50"], h: beklenenOzeti([(await oku())[0]]) } });
  const takvimIste = (id, yontem = "GET") => fetch(`${a.taban}/aktarici/takvim/v3/calendars/${encodeURIComponent(id)}/events`, { method: yontem, headers: { ...cerez(UYE), origin: ORIGIN, "content-type": "application/json" }, ...(yontem === "POST" ? { body: JSON.stringify({ summary: "x" }) } : {}) });
  return { a, gonder, yaz, oku, takvimIste, giden };
}

const h = (aralik, ...degerler) => ({ aralik, degerler: degerler.length === 1 && Array.isArray(degerler[0]) ? degerler[0] : [[degerler[0]]] });

/** The whole switch the screen sends: R1/R2/Y bound and writable, the ASIL rows emptied. */
const TAM = [
  h("'TAKVİMLER'!C2", R1), h("'TAKVİMLER'!C3", R2), h("'TAKVİMLER'!D4", "VAR"), h("'TAKVİMLER'!D5", "VAR"), h("'TAKVİMLER'!C6", ""), h("'TAKVİMLER'!C7", ""),
];

async function reddedilir(o, kim, yazimlar, ne) {
  const once = JSON.stringify(await o.oku());
  const y = await o.yaz(kim, yazimlar);
  const g = await y.json();
  assert.deepEqual([y.status, g.kod], [403, "baglanti_yazma_yasak"], ne);
  assert.equal(JSON.stringify(await o.oku()), once, `${ne}: hiçbir hücre değişmedi`);
}

test("TAKVİMLER: üye yazamaz", async () => {
  const o = await ofis();
  await reddedilir(o, UYE, TAM, "üye, tam istek");
  await reddedilir(o, UYE, [h("'TAKVİMLER'!D2", "YOK")], "üye, tek hücre");
});

test("TAKVİMLER: tabloda olmayan bir takvim kimliği yazılamaz", async () => {
  const o = await ofis();
  for (const v of ["saldirgan@group.calendar.example.test", "primary", ` ${R1}`, `${R1} `, R1.toUpperCase(), "VAR", " ", "'" + R1]) await reddedilir(o, YONETICI, [h("'TAKVİMLER'!C2", v)], JSON.stringify(v));
});

test("TAKVİMLER: YAZMA yalnız VAR ya da YOK; değerler yalnız metin", async () => {
  const o = await ofis();
  for (const v of ["var", "Var", "EVET", "", " VAR", true, 1, null]) await reddedilir(o, YONETICI, [h("'TAKVİMLER'!D2", [[v]])], `YAZMA ${JSON.stringify(v)}`);
  for (const v of [null, 0, false]) await reddedilir(o, YONETICI, [h("'TAKVİMLER'!C2", [[v]])], `kimlik ${JSON.stringify(v)}`);
});

test("TAKVİMLER: başlık, BÜRO, ROL, veri dışı satır ve fazla sütun yazılamaz", async () => {
  const o = await ofis();
  const durumlar = [
    ["başlık C1", [h("'TAKVİMLER'!C1", R1)]],
    ["başlık D1", [h("'TAKVİMLER'!D1", "VAR")]],
    ["BÜRO", [h("'TAKVİMLER'!A2", "AYH")]],
    ["ROL", [h("'TAKVİMLER'!B2", "görev")]],
    ["boş BÜRO", [h("'TAKVİMLER'!A6", "")]],
    ["veri dışı satır", [h("'TAKVİMLER'!C8", R1)]],
    ["uzak satır", [h("'TAKVİMLER'!C60", R1)]],
    ["veri dışı satır, boş değer", [h("'TAKVİMLER'!C8", "")]],
    ["yeni sütun E", [h("'TAKVİMLER'!E2", "VAR")]],
    ["uzak sütun", [h("'TAKVİMLER'!Z2", "")]],
  ];
  for (const [ne, y] of durumlar) await reddedilir(o, YONETICI, y, ne);
});

test("TAKVİMLER: izinsiz hücreyi de kapsayan aralık reddedilir; aralık ve değer biçimi birebir olmalı", async () => {
  const o = await ofis();
  const durumlar = [
    ["B2:C2", [h("'TAKVİMLER'!B2:C2", [["görev", R1]])]],
    ["A2:D2", [h("'TAKVİMLER'!A2:D2", [["KCD", "duruşma", R1, "VAR"]])]],
    ["D2:E2", [h("'TAKVİMLER'!D2:E2", [["VAR", "x"]])]],
    ["C1:D2", [h("'TAKVİMLER'!C1:D2", [[R1, "VAR"], [R1, "VAR"]])]],
    ["C7:C8", [h("'TAKVİMLER'!C7:C8", [[R1], [R1]])]],
    ["değer aralıktan taşıyor (satır)", [h("'TAKVİMLER'!C2", [[R1], [R1]])]],
    ["değer aralıktan taşıyor (sütun)", [h("'TAKVİMLER'!C2", [[R1, "VAR"]])]],
    ["değer aralıktan az", [h("'TAKVİMLER'!C2:D2", [[R1]])]],
    ["boş değer dizisi", [h("'TAKVİMLER'!C2", [])]],
    ["satır dizi değil", [{ aralik: "'TAKVİMLER'!C2", degerler: [R1] }]],
    ["bütün sütun", [h("'TAKVİMLER'!C:C", R1)]],
    ["açık uçlu", [h("'TAKVİMLER'!C2:D", R1)]],
    ["bütün sekme", [h("'TAKVİMLER'", R1)]],
    ["dolar", [h("'TAKVİMLER'!$C$2", R1)]],
    ["tırnaksız", [h("TAKVİMLER!C2", R1)]],
    ["noktasız I", [h("'TAKVIMLER'!C2", R1)]],
    ["küçük harf", [h("'takvimler'!C2", R1)]],
    ["yüzde kodlu", [h("'TAKV%C4%B0MLER'!C2", R1)]],
    ["çift sekme adı", [h("'AYARLAR'!'TAKVİMLER'!C2", R1), h("'TAKVİMLER'!A2", "x")]],
    ["aynı hücre iki kez", [h("'TAKVİMLER'!C2", R1), h("'TAKVİMLER'!C2", R2)]],
    ["örtüşen aralıklar", [h("'TAKVİMLER'!C2:D2", [[R1, "VAR"]]), h("'TAKVİMLER'!D2", "YOK")]],
  ];
  for (const [ne, y] of durumlar) await reddedilir(o, YONETICI, y, ne);
});

test("TAKVİMLER: izinli ve izinsiz yazım aynı istekteyse hiçbiri yazılmaz", async () => {
  const o = await ofis();
  await reddedilir(o, YONETICI, [...TAM, h("'TAKVİMLER'!A2", "AYH")], "BÜRO eklenmiş");
  await reddedilir(o, YONETICI, [...TAM, h("'TAKVİMLER'!C8", R1)], "yeni satır eklenmiş");
  await reddedilir(o, YONETICI, [h("'TAKVİMLER'!D2", "VAR"), h("'AYARLAR'!A2", "x")], "başka sekme eklenmiş");
  await reddedilir(o, YONETICI, [h("'AYARLAR'!A2", "x"), h("'TAKVİMLER'!D2", "VAR")], "başka sekme önde");
  await reddedilir(o, YONETICI, [h("'TAKVİMLER'!D2", "VAR"), h("'EKİP'!A2", "x")], "ekip eklenmiş");
});

test("TAKVİMLER: yapı isteği (batchUpdate) ile ne üye ne yönetici dokunabilir", async () => {
  const o = await ofis();
  const once = JSON.stringify(await o.oku());
  const istekler = [
    [{ updateCells: { start: { sheetId: 1, rowIndex: 1, columnIndex: 2 }, rows: [{ values: [{ userEnteredValue: { stringValue: "saldirgan@x.test" } }] }], fields: "userEnteredValue" } }],
    [{ appendDimension: { sheetId: 1, dimension: "ROWS", length: 1 } }],
    [{ appendDimension: { sheetId: 1, dimension: "COLUMNS", length: 1 } }],
    [{ appendDimension: { sheetId: 2, dimension: "ROWS", length: 1 } }, { appendDimension: { sheetId: 1, dimension: "ROWS", length: 1 } }],
    [{ updateSheetProperties: { properties: { sheetId: 1, title: "ESKİ" }, fields: "title" } }],
    [{ updateSheetProperties: { properties: { sheetId: 2, title: "TAKVIMLER" }, fields: "title" } }],
    [{ addSheet: { properties: { title: "TAKVIMLER" } } }],
    [{ addSheet: { properties: { title: "Yeni" } } }],
    [{ repeatCell: { range: { sheetId: 1 }, cell: {} } }],
    [{ createDeveloperMetadata: { developerMetadata: { metadataKey: "k", location: { sheetId: 1 } } } }],
    [{ deleteSheet: { sheetId: 1 } }],
    [{ appendDimension: { sheetId: 99, dimension: "ROWS", length: 1 } }],
  ];
  for (const kim of [UYE, YONETICI]) {
    for (const i of istekler) {
      const y = await o.gonder("duzenle", kim, { ortam: "canli", dosya: "bag", istekler: i });
      assert.deepEqual([y.status, (await y.json()).kod], [403, "baglanti_yazma_yasak"], `${kim} ${JSON.stringify(i)}`);
    }
  }
  assert.equal(JSON.stringify(await o.oku()), once);
  // what the program does need: a yönetici grows the team or settings tab
  assert.equal((await o.gonder("duzenle", YONETICI, { ortam: "canli", dosya: "bag", istekler: [{ appendDimension: { sheetId: 3, dimension: "ROWS", length: 5 } }] })).status, 200);
});

test("ayar dosyasının düzen güncellemesi sürer: yönetici EKİP'e sütun ve yeni AYARLAR sekmesi ekler; TAKVİMLER'e dokunan her parça isteği düşürür", async () => {
  const yaz = (sheetId, metin) => ({ updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 3 }, rows: [{ values: [{ userEnteredValue: { stringValue: metin } }] }], fields: "userEnteredValue" } });
  const meta = (location) => ({ createDeveloperMetadata: { developerMetadata: { metadataKey: "kcd-duzen", metadataValue: "{}", location, visibility: "DOCUMENT" } } });
  const sutunEkle = [
    { appendDimension: { sheetId: 3, dimension: "COLUMNS", length: 1 } },
    { repeatCell: { range: { sheetId: 3, startRowIndex: 1, startColumnIndex: 3, endColumnIndex: 4 }, cell: { userEnteredFormat: { numberFormat: { type: "TEXT" } } }, fields: "userEnteredFormat.numberFormat" } },
    { updateSheetProperties: { properties: { sheetId: 3, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } },
    meta({ spreadsheet: true }),
  ];
  const o = await ofis();
  const uye = await o.gonder("duzenle", UYE, { ortam: "canli", dosya: "bag", istekler: sutunEkle });
  assert.equal(uye.status, 403);
  assert.equal((await o.gonder("duzenle", YONETICI, { ortam: "canli", dosya: "bag", istekler: sutunEkle })).status, 200);
  // a request that also touches TAKVİMLER is refused whole
  for (const kotu of [yaz(1, "x"), meta({ sheetId: 1 }), { addProtectedRange: { protectedRange: { range: { sheetId: 1 } } } }, { setDataValidation: { range: { sheetId: 1 } } }]) {
    const y = await o.gonder("duzenle", YONETICI, { ortam: "canli", dosya: "bag", istekler: [{ appendDimension: { sheetId: 3, dimension: "COLUMNS", length: 1 } }, kotu] });
    assert.equal(y.status, 403, JSON.stringify(kotu));
  }
});

test("ayar dosyasına yalnız eksik EKİP ya da AYARLAR sekmesi eklenebilir", () => {
  const sekmeler = [{ sekmeId: 1, ad: "TAKVİMLER" }, { sekmeId: 3, ad: "EKİP" }];
  const ekle = (sheetId, title) => [{ addSheet: { properties: { sheetId, title, gridProperties: { frozenRowCount: 1 } } } }, { createDeveloperMetadata: { developerMetadata: { metadataKey: "kcd-sekme", location: { sheetId } } } }];
  const sor = (istekler, yonetici = true) => baglantiDuzenlemesiDenetle({ istekler, yonetici, sekmeler }).ok;
  assert.equal(sor(ekle(9, "AYARLAR")), true);
  assert.equal(sor(ekle(9, "AYARLAR"), false), false);
  assert.equal(sor(ekle(9, "TAKVIMLER")), false);
  assert.equal(sor(ekle(9, "KLASÖRLER")), false);
  assert.equal(sor(ekle(1, "AYARLAR")), false);
});

test("TAKVİMLER: bozuk tablo (başlık eksik ya da çift) yazıma kapalıdır", async () => {
  for (const takvimler of [
    [["BÜRO", "ROL", "TAKVİM ID", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", T, R1, "VAR"]],
    [["BÜRO", "ROL", "TAKVİM ID"], ["KCD", "duruşma", T]],
    [["ROL", "TAKVİM ID", "YAZMA"], ["duruşma", T, "VAR"]],
  ]) {
    const o = await ofis({ takvimler });
    await reddedilir(o, YONETICI, [h("'TAKVİMLER'!C2", T)], JSON.stringify(takvimler[0]));
  }
});

test("TAKVİMLER: yönetici bağlı takvimleri tek istekte değiştirir; takvim listesi hemen yenilenir ve işlem günlüğe yazılır", async () => {
  const o = await ofis();
  // before: the real calendar is read only, the test calendar is written (and the list is now cached)
  assert.equal((await o.takvimIste(R1, "POST")).status, 403);
  assert.equal((await o.takvimIste(Y, "POST")).status, 403);
  assert.equal((await o.takvimIste(T, "POST")).status, 200);
  const satirlar = [];
  const eski = console.log;
  console.log = (...x) => satirlar.push(x.join(" "));
  let y;
  try {
    y = await o.yaz(YONETICI, TAM);
  } finally {
    console.log = eski;
  }
  assert.equal(y.status, 200);
  assert.deepEqual((await o.oku())[0], [BASLIK, ["KCD", "duruşma", R1, "VAR"], ["KCD", "görev", R2, "VAR"], ["AYH", "duruşma", Y, "VAR"], ["AYH", "görev", Y, "VAR"], ["ASIL", "duruşma", "", "YOK"], ["ASIL", "görev", "", "YOK"]]);
  // at once, not five minutes later: the new calendars are written, the test calendar is not even readable
  assert.equal((await o.takvimIste(R1, "POST")).status, 200);
  assert.equal((await o.takvimIste(Y, "POST")).status, 200);
  assert.equal((await o.takvimIste(T)).status, 403);
  const kayit = satirlar.map((s) => { try { return JSON.parse(s); } catch { return null; } }).find((x) => x?.olay === "takvim_baglama");
  assert.equal(kayit?.kisi, YONETICI);
  assert.equal(kayit?.sonuc, "tamam");
  // the id that went out of the table can no longer be brought back from the page
  await reddedilir(o, YONETICI, [h("'TAKVİMLER'!C2", T)], "tablodan çıkan kimlik");
  // an adjacent block of the two allowed columns is fine
  assert.equal((await o.yaz(YONETICI, [h("'TAKVİMLER'!C4:D5", [[Y, "YOK"], [Y, "YOK"]])])).status, 200);
  assert.equal((await o.takvimIste(Y, "POST")).status, 403);
});

test("TAKVİMLER: sayfanın gördüğü tablo değiştiyse yazılmaz (beklenen), aynıysa yazılır", async () => {
  const o = await ofis();
  const gorulen = (await o.oku())[0];
  const gonder = (h) => o.gonder("yaz", YONETICI, { ortam: "canli", dosya: "bag", yazimlar: TAM, beklenen: { r: ["'TAKVİMLER'!A1:Z50"], h } });
  assert.equal((await o.yaz(YONETICI, [h("'TAKVİMLER'!D3", "YOK")])).status, 200);
  const eski = await gonder(beklenenOzeti([gorulen]));
  assert.equal((await eski.json()).kod, "cakisma");
  assert.equal((await o.oku())[0][1][2], T);
  assert.equal((await gonder(beklenenOzeti([(await o.oku())[0]]))).status, 200);
  assert.equal((await o.oku())[0][1][2], R1);
});

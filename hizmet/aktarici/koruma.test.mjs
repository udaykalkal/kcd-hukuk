// node --test hizmet/aktarici/koruma.test.mjs
// Security audit of the relay: every finding has its failing test here first (docs/devir/GUVENLIK-DENETIMI.md).
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as K from "./koruma.mjs";

const SB = "v4/spreadsheets/ABCDEFGHIJ";
const j = (o) => Buffer.from(JSON.stringify(o));
const BASLIK = ["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"];

// a fake reader of the connection file's KLASÖRLER tab: the range asked for → the rows up to that row
const klasorOku = (satirlar) => async (aralik) => {
  const n = Number(/(\d+)$/.exec(aralik)?.[1] ?? 0);
  return satirlar.slice(0, n);
};
const KLASORLER = [
  BASLIK,
  ["müvekkil kökü", "KCD", "1MuvekkilKoku0001", "Müvekkiller", "VAR"],
  ["uygulama şablonları", "KCD", "1SablonKlasoru001", "Şablonlar", "VAR"],
  [],
];
const denetle = (o) => K.sheetsIstegiDenetle({ baglantiMi: true, yonetici: false, oku: klasorOku(KLASORLER), ...o });
const yaz = (aralik, degerler) => ({ yontem: "PUT", kalan: `${SB}/values/${encodeURIComponent(aralik)}`, govde: j({ values: degerler }) });

test("R-01: bir üye bağlantı dosyasının KLASÖRLER, TAKVİMLER ve EKİP sekmelerine yazamaz; AYARLAR'a yazabilir", async () => {
  for (const aralik of ["KLASÖRLER!A9:E9", "'KLASÖRLER'!A9", "klasorler!a9:e9", "'TAKVİMLER'!A2:D2", "takvimler!A2", "EKİP!F3", "'EKİP'!A1:H1", "A1:E5", "KLASÖRLER", "'Sayfa''1'!A1"]) {
    const s = await denetle(yaz(aralik, [["x"]]));
    assert.equal(s.ok, false, aralik);
    assert.equal(s.kod, "baglanti_yazma_yasak", aralik);
  }
  // values:batchUpdate carries the ranges in its body: one bad range refuses the whole request
  const toplu = await denetle({ yontem: "POST", kalan: `${SB}/values:batchUpdate`, govde: j({ valueInputOption: "RAW", data: [{ range: "AYARLAR!B2", values: [["a"]] }, { range: "KLASÖRLER!C9", values: [["x"]] }] }) });
  assert.deepEqual([toplu.ok, toplu.kod], [false, "baglanti_yazma_yasak"]);
  // the settings tab is the office's settings: members write it
  assert.equal((await denetle(yaz("AYARLAR!B2", [["x"]]))).ok, true);
  assert.equal((await denetle(yaz("'AYARLAR'!A5:B5", [["anahtar", "{}"]]))).ok, true);
  // reading is never refused
  assert.equal((await denetle({ yontem: "GET", kalan: `${SB}/values/${encodeURIComponent("KLASÖRLER!A1:Z200")}` })).ok, true);
  assert.equal((await denetle({ yontem: "GET", kalan: `${SB}/values:batchGet` })).ok, true);
  // other tabs of the connection file are not the program's to write either (NUMARALAR has its own route)
  for (const a of ["NUMARALAR!B2", "TABLOLAR!C2", "BÜROLAR!A2", "SÜRÜM!A2"]) assert.equal((await denetle(yaz(a, [["x"]]))).ok, false, a);
  // another workbook is not the connection file: these rules do not apply to it
  assert.equal((await K.sheetsIstegiDenetle({ ...yaz("KLASÖRLER!A9", [["x"]]), baglantiMi: false, yonetici: false })).ok, true);
});

test("R-01: yapı değişiklikleri (batchUpdate) bağlantı dosyasında yalnız yöneticiye", async () => {
  const yapi = { yontem: "POST", kalan: `${SB.replace("/values", "")}:batchUpdate`, govde: j({ requests: [{ appendDimension: { sheetId: 1, dimension: "COLUMNS", length: 1 } }] }) };
  assert.deepEqual([(await denetle(yapi)).ok, (await denetle(yapi)).kod], [false, "baglanti_yazma_yasak"]);
  assert.equal((await denetle({ ...yapi, yonetici: true })).ok, true);
  // a named range could point at a control tab and be written through its name
  const adli = { ...yapi, govde: j({ requests: [{ addNamedRange: { namedRange: { name: "x", range: { sheetId: 1 } } } }] }), yonetici: true };
  assert.equal((await denetle(adli)).ok, false);
  // an ordinary workbook may be restructured by members
  assert.equal((await K.sheetsIstegiDenetle({ ...yapi, baglantiMi: false, yonetici: false })).ok, true);
});

test("R-01: yönetici EKİP'e yazar, TAKVİMLER'e kimse yazamaz, KLASÖRLER'e yalnız şablon klasörü satırı yazılır", async () => {
  const y = (aralik, deg) => denetle({ ...yaz(aralik, deg), yonetici: true });
  assert.equal((await y("EKİP!A5:H5", [["AY", "", "Ayşe", "Avukat", "KCD", "a@example.test", "E", ""]])).ok, true);
  assert.equal((await y("TAKVİMLER!D2", [["VAR"]])).ok, false);
  // the template mapping: the id and name cells of the existing template row (row 3), or a whole new row
  assert.equal((await y("KLASÖRLER!C3", [["1YeniSablonKlasor01"]])).ok, true);
  assert.equal((await y("KLASÖRLER!C3", [[""]])).ok, true);
  assert.equal((await y("KLASÖRLER!D3", [["Yeni ad"]])).ok, true);
  assert.equal((await y("KLASÖRLER!A4:E4", [["uygulama şablonları", "KCD", "1YeniSablonKlasor01", "Şablonlar", "VAR"]])).ok, true);
  // every other shape is refused
  for (const [aralik, deg, neden] of [
    ["KLASÖRLER!C2", [["1BaskaKlasorId0001"]], "id of a client-root row"],
    ["KLASÖRLER!A2", [["uygulama şablonları"]], "changing the role of another row"],
    ["KLASÖRLER!A4:E4", [["müvekkil kökü", "KCD", "1BaskaKlasorId0001", "x", "VAR"]], "a new row of another role"],
    ["KLASÖRLER!A4:E4", [["uygulama şablonları", "KCD", "../../etc", "x", "VAR"]], "an id that is not an id"],
    ["KLASÖRLER!A4:E4", [["uygulama şablonları", "KCD", "1YeniSablonKlasor01", "x", "EVET"]], "a write flag the program never writes"],
    ["KLASÖRLER!A1:E1", [["ROL", "BÜRO", "X", "X", "X"]], "the heading row"],
    ["KLASÖRLER!A3:E4", [["uygulama şablonları", "KCD", "1YeniSablonKlasor01", "x", "VAR"], ["uygulama şablonları", "KCD", "1YeniSablonKlasor02", "x", "VAR"]], "two rows"],
    ["KLASÖRLER!C:C", [["1YeniSablonKlasor01"]], "a whole column"],
    ["KLASÖRLER!B3", [["AYH"]], "the büro cell of the template row is the program's only with a whole row"],
  ]) {
    const s = await y(aralik, deg);
    assert.equal(s.ok, false, neden);
  }
});

test("R-03: Sheets'te silme, kesme, temizleme istekleri her dosyada reddedilir", async () => {
  for (const tur of ["deleteSheet", "deleteDimension", "deleteRange", "deleteNamedRange", "deleteProtectedRange", "deleteConditionalFormatRule", "deleteDeveloperMetadata", "deleteBanding", "deleteFilterView", "deleteEmbeddedObject", "deleteDuplicates", "cutPaste", "trimWhitespace", "removeBanding"]) {
    const s = await K.sheetsIstegiDenetle({ baglantiMi: false, yonetici: true, yontem: "POST", kalan: `${SB}:batchUpdate`, govde: j({ requests: [{ updateCells: {} }, { [tur]: {} }] }) });
    assert.deepEqual([s.ok, s.kod, s.durum], [false, "silme_yasak", 403], tur);
  }
  for (const kalan of [`${SB}/values/${encodeURIComponent("Sayfa1!A1:Z9")}:clear`, `${SB}/values/Sayfa1:clear`, `${SB}/values:batchClear`, `${SB}/values:batchClearByDataFilter`]) {
    for (const yontem of ["POST", "PUT"]) {
      const s = await K.sheetsIstegiDenetle({ baglantiMi: false, yonetici: true, yontem, kalan, govde: j({}) });
      assert.deepEqual([s.ok, s.kod], [false, "silme_yasak"], kalan);
    }
  }
  assert.equal((await K.sheetsIstegiDenetle({ baglantiMi: false, yonetici: false, yontem: "DELETE", kalan: SB })).ok, false);
  // an unreadable batchUpdate body is refused, not guessed at
  assert.equal((await K.sheetsIstegiDenetle({ baglantiMi: false, yonetici: true, yontem: "POST", kalan: `${SB}:batchUpdate`, govde: Buffer.from("{bozuk") })).ok, false);
  // what the page really sends stays allowed
  const izinli = [
    ["GET", `${SB}`], ["GET", `${SB}/values/A1`], ["GET", `${SB}/values:batchGet`],
    ["PUT", `${SB}/values/${encodeURIComponent("Sayfa1!A2:C2")}`, { values: [["a", "b", "c"]] }],
    ["POST", `${SB}/values:batchUpdate`, { valueInputOption: "USER_ENTERED", data: [{ range: "Sayfa1!A1", values: [["a"]] }] }],
    ["POST", `${SB}:batchUpdate`, { requests: [{ addSheet: {} }, { appendDimension: {} }, { updateSheetProperties: {} }, { addProtectedRange: {} }, { repeatCell: {} }, { setDataValidation: {} }, { updateCells: {} }, { insertDimension: {} }] }],
  ];
  for (const [yontem, kalan, g] of izinli) assert.equal((await K.sheetsIstegiDenetle({ baglantiMi: false, yonetici: false, yontem, kalan, govde: g ? j(g) : undefined })).ok, true, `${yontem} ${kalan}`);
});

test("R-04: Drive istekleri izin listesiyle: programın kullandığı biçimler geçer, geri kalanı geçmez", () => {
  const D = "https://www.googleapis.com/drive/v3/files";
  const U = "https://www.googleapis.com/upload/drive/v3/files";
  const klasorGovdesi = JSON.stringify({ name: "Yeni", mimeType: "application/vnd.google-apps.folder", parents: ["1AbCdEfGhIjKl"] });
  const coklu = (meta) => Buffer.concat([Buffer.from(`--b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--b\r\nContent-Type: text/plain\r\n\r\n`), Buffer.from("icerik"), Buffer.from("\r\n--b--")]);
  const izinli = [
    ["https://sheets.googleapis.com/v4/spreadsheets/ABC_def-1/values/KLAS%C3%96RLER!A1%3AZ200", {}],
    [`${D}/1AbCdEfGhIjKl?fields=id,name,mimeType,parents,size,modifiedTime,trashed&supportsAllDrives=true`, {}],
    [`${D}?q=${encodeURIComponent("'x' in parents and trashed = false")}&fields=files(id)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=folder,name&pageToken=abc`, {}],
    [`${D}?fields=id,name&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: klasorGovdesi }],
    [`${D}/1AbCdEfGhIjKl/export?mimeType=text%2Fplain`, {}],
    [`${D}/1AbCdEfGhIjKl?alt=media`, {}],
    [`${D}/1AbCdEfGhIjKl/copy?ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", body: JSON.stringify({ name: "okuma 1", mimeType: "application/vnd.google-apps.document", parents: ["1AbCdEfGhIjKl"] }) }],
    [`${U}?uploadType=multipart&fields=id,name,mimeType,webViewLink&supportsAllDrives=true`, { method: "POST", body: coklu({ name: "dilekçe.pdf", parents: ["1AbCdEfGhIjKl"] }) }],
    [`${U}?uploadType=multipart&ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", body: coklu({ name: "okuma x", mimeType: "application/vnd.google-apps.document", parents: ["1AbCdEfGhIjKl"] }) }],
  ];
  for (const [adres, init] of izinli) assert.deepEqual(K.driveIstegiDenetle(adres, init), { ok: true }, `${init.method ?? "GET"} ${adres}`);
  const yasak = [
    ["moves a file", `${D}/1AbCdEfGhIjKl?addParents=1Yeni&removeParents=1Eski`, { method: "PATCH", body: "{}" }],
    ["moves with a POST and a parents change", `${D}/1AbCdEfGhIjKl?addParents=1Yeni`, { method: "POST", body: "{}" }],
    ["PATCH of any kind", `${D}/1AbCdEfGhIjKl`, { method: "PATCH", body: JSON.stringify({ name: "x" }) }],
    ["trashed (escaped key)", `${D}/1AbCdEfGhIjKl`, { method: "PATCH", body: '{"tr\\u0061shed":true}' }],
    ["trashed in a create", `${D}?fields=id`, { method: "POST", body: JSON.stringify({ name: "x", trashed: true, parents: ["1AbCdEfGhIjKl"] }) }],
    ["sharing", `${D}/1AbCdEfGhIjKl/permissions`, { method: "POST", body: JSON.stringify({ role: "reader", type: "anyone" }) }],
    ["permission listing", `${D}/1AbCdEfGhIjKl/permissions`, {}],
    ["content overwrite", `${U}/1AbCdEfGhIjKl?uploadType=media`, { method: "PATCH", body: Buffer.from("x") }],
    ["overwrite through multipart on an id", `${U}/1AbCdEfGhIjKl?uploadType=multipart`, { method: "PATCH", body: coklu({ name: "x" }) }],
    ["PUT", `${D}/1AbCdEfGhIjKl`, { method: "PUT", body: "{}" }],
    ["a create with an extra body key (writersCanShare)", `${D}?fields=id`, { method: "POST", body: JSON.stringify({ name: "x", writersCanShare: false, parents: ["1AbCdEfGhIjKl"] }) }],
    ["a create into two parents", `${D}?fields=id`, { method: "POST", body: JSON.stringify({ name: "x", parents: ["1AbCdEfGhIjKl", "1Baska00000000"] }) }],
    ["a create without parents", `${D}?fields=id`, { method: "POST", body: JSON.stringify({ name: "x" }) }],
    ["an unknown query key", `${D}?fields=id&enforceSingleParent=true`, { method: "POST", body: klasorGovdesi }],
    ["emptyTrash", `${D}/trash`, { method: "DELETE" }],
    ["labels", `${D}/1AbCdEfGhIjKl/modifyLabels`, { method: "POST", body: "{}" }],
    ["other host", "https://evil.example/drive/v3/files", {}],
    ["http", "http://www.googleapis.com/drive/v3/files", {}],
    ["another Google API", "https://www.googleapis.com/gmail/v1/users/me/messages", {}],
    ["a Sheets write through the Drive door", "https://sheets.googleapis.com/v4/spreadsheets/ABC/values/A1?valueInputOption=RAW", { method: "PUT", body: "{}" }],
    ["upload with an unknown uploadType", `${U}?uploadType=resumable`, { method: "POST", body: coklu({ name: "x", parents: ["1AbCdEfGhIjKl"] }) }],
    ["multipart metadata that moves", `${U}?uploadType=multipart`, { method: "POST", body: coklu({ name: "x", parents: ["1AbCdEfGhIjKl"], trashed: true }) }],
    ["a path trick", `${D}/1AbCdEfGhIjKl/../permissions`, {}],
  ];
  for (const [neden, adres, init] of yasak) assert.equal(K.driveIstegiDenetle(adres, init).ok, false, neden);
});

// ---------- R-05: what one person may spend ----------

test("R-05: kota: dakikada ve günde en fazla, istem boyu, eş zamanlı çağrı; saat enjekte edilir", () => {
  let t = Date.UTC(2026, 10, 26, 10, 0, 0);
  const k = K.kotaKur({ simdi: () => t, sinirlar: { ...K.KOTA, dakikaAzami: 3, gunAzami: 5, kisiEszamanli: 2, genelEszamanli: 3 } });
  const dene = (kisi, bayt = 100) => k.modelIzni({ kisi, istemBayt: bayt });
  // per minute
  const a1 = dene("a@x"), a2 = dene("a@x");
  a1.birak();
  a2.birak();
  const a3 = dene("a@x");
  a3.birak();
  const ret = dene("a@x");
  assert.deepEqual([ret.ok, ret.kod, ret.durum], [false, "kota_dakika", 429]);
  assert.ok(ret.bekle >= 1 && ret.bekle <= 60);
  // another person is not affected, and the minute slides
  const b = dene("b@x");
  assert.equal(b.ok, true);
  b.birak();
  t += 61_000;
  const a4 = dene("a@x");
  assert.equal(a4.ok, true);
  a4.birak();
  const a5 = dene("a@x");
  a5.birak();
  // per day: 5 attempts today for "a" (3 + 2) were used above
  t += 61_000;
  assert.deepEqual([dene("a@x").ok, dene("a@x").kod], [false, "kota_gun"]);
  // the next day starts again
  t += 24 * 3600_000;
  const yeni = dene("a@x");
  assert.equal(yeni.ok, true);
  yeni.birak();
  // size of the question
  const buyuk = dene("c@x", K.KOTA.istemAzami + 1);
  assert.deepEqual([buyuk.ok, buyuk.kod, buyuk.durum], [false, "istem_buyuk", 413]);
  // at the same time: two per person, three in all
  const c1 = dene("c@x"), c2 = dene("c@x");
  assert.equal(dene("c@x").kod, "mesgul");
  const d1 = dene("d@x");
  assert.equal(d1.ok, true);
  assert.equal(dene("e@x").kod, "mesgul_genel");
  c1.birak();
  c1.birak(); // releasing twice counts once
  assert.equal(dene("e@x").ok, true);
  c2.birak();
  d1.birak();
});

test("R-05: efor sınırı: üye en çok xhigh, yönetici max; bilinmeyen değer varsayılana düşer", () => {
  const k = K.kotaKur({});
  assert.deepEqual(["max", "xhigh", "high", "low", undefined, "xx"].map((e) => k.eforSinirla(e, false)), ["xhigh", "xhigh", "high", "low", "xhigh", "xhigh"]);
  assert.deepEqual(["max", "xhigh", "low", undefined].map((e) => k.eforSinirla(e, true)), ["max", "xhigh", "low", "max"]);
});

test("R-05: makine/ac kişi başına on dakikada en çok üç kez", () => {
  let t = 1_000_000;
  const k = K.kotaKur({ simdi: () => t });
  assert.deepEqual([1, 2, 3].map(() => k.makineAcIzni("a@x").ok), [true, true, true]);
  const ret = k.makineAcIzni("a@x");
  assert.deepEqual([ret.ok, ret.kod, ret.durum], [false, "kota_makine", 429]);
  assert.equal(k.makineAcIzni("b@x").ok, true);
  t += 601_000;
  assert.equal(k.makineAcIzni("a@x").ok, true);
});

// ---------- R-08 / C-03: security headers and the content security policy ----------

test("R-08: satır içi betiklerin özetleri: yalnız gerçek <script> etiketleri, metin içindeki '<script>' yazısı sayılmaz", () => {
  const js1 = 'var a="<script>x<\\/script>"; console.log(1)';
  const html = `<!doctype html><html><head><meta charset="utf-8"><script type="module" crossorigin>${js1}</script><style>b{}</style></head><body><script>var s='<script src=1>';</script><script src="/dis.js"></script></body></html>`;
  const r = K.satirIciBetikler(html);
  assert.equal(r.satirIci.length, 2);
  assert.deepEqual(r.satirIci.map((x) => x.metin), [js1, "var s='<script src=1>';"]);
  assert.deepEqual(r.satirIci.map((x) => x.ozet), r.satirIci.map((x) => `'sha256-${createHash("sha256").update(x.metin, "utf8").digest("base64")}'`));
  assert.equal(r.dis, 1, "one script points at a file: the policy cannot allow it");
});

test("R-08: içerik güvenliği ilkesi: betik yalnız özetle, 'unsafe-inline' betikte yok; gerekli yönergelerin hepsi var", () => {
  const ilke = K.icerikGuvenligi(["'sha256-AAAA'", "'sha256-BBBB'"]);
  const yon = Object.fromEntries(ilke.split(";").map((p) => p.trim()).filter(Boolean).map((p) => [p.split(" ")[0], p.split(" ").slice(1)]));
  assert.deepEqual(yon["default-src"], ["'none'"]);
  assert.deepEqual(yon["script-src"], ["'sha256-AAAA'", "'sha256-BBBB'"]);
  assert.ok(!ilke.match(/script-src[^;]*unsafe-inline/));
  assert.deepEqual(yon["style-src"], ["'self'", "'unsafe-inline'"]);
  assert.deepEqual(yon["img-src"], ["'self'", "data:", "blob:"]);
  assert.deepEqual(yon["font-src"], ["'self'", "data:"]);
  assert.deepEqual(yon["connect-src"], ["'self'"]);
  assert.deepEqual(yon["manifest-src"], ["'self'"]);
  assert.deepEqual(yon["base-uri"], ["'none'"]);
  assert.deepEqual(yon["form-action"], ["'self'", "https://accounts.google.com"]);
  assert.deepEqual(yon["frame-ancestors"], ["'none'"]);
  assert.deepEqual(yon["object-src"], ["'none'"]);
  // a response without a page has no script at all
  assert.deepEqual(Object.fromEntries(K.icerikGuvenligi().split(";").map((p) => p.trim().split(" ")).map((p) => [p[0], p.slice(1)])) ["script-src"], ["'none'"]);
});

test("R-08: her yanıtın taşıdığı sabit başlıklar", () => {
  const b = K.GUVENLIK_BASLIKLARI;
  assert.equal(b["strict-transport-security"], "max-age=31536000; includeSubDomains");
  assert.equal(b["x-content-type-options"], "nosniff");
  assert.equal(b["x-frame-options"], "DENY");
  assert.equal(b["referrer-policy"], "strict-origin-when-cross-origin");
  assert.equal(b["permissions-policy"], "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  assert.equal(b["cross-origin-opener-policy"], "same-origin");
  assert.equal(b["cross-origin-resource-policy"], "same-origin");
  assert.equal(b["cache-control"], "no-store");
  assert.ok(b["content-security-policy"].includes("default-src 'none'"));
});

// ---------- R-09: calendar writes ----------

test("R-09: takvim isteği: sendUpdates her zaman none, yalnız bilinen sorgu ve alanlar, ofis dışı katılımcı düşer, konferans yok", () => {
  const izinli = new Set(["uye@example.test", "kcd@example.test"]);
  const hazirla = (o) => K.takvimIstegiHazirla({ izinliEpostalar: izinli, ofisAlanlari: ["buro.example.test"], ...o });
  const govde = {
    summary: "Duruşma", description: "d", location: "Ankara", start: { dateTime: "2026-12-01T10:00:00+03:00" }, end: { dateTime: "2026-12-01T11:00:00+03:00" },
    reminders: { useDefault: true }, colorId: "5", status: "confirmed", extendedProperties: { private: { k: "v" } },
    attendees: [{ email: "Uye@Example.test" }, { email: "dis@gmail.com" }, { email: "x@buro.example.test", displayName: "X" }, { email: "ofis@evil-buro.example.test" }, { notEmail: 1 }],
    conferenceData: { createRequest: { requestId: "x" } }, source: { url: "https://x" }, organizer: { email: "x@y.z" }, guestsCanModify: true, recurrence: ["RRULE:FREQ=DAILY"], id: "elle", creator: { email: "a@b.c" }, attachments: [{ fileUrl: "https://x" }],
  };
  const r = hazirla({ yontem: "POST", sorgu: new URLSearchParams("sendUpdates=all&conferenceDataVersion=1&sendNotifications=true&supportsAttachments=true"), govde: Buffer.from(JSON.stringify(govde)) });
  assert.equal(r.ok, true);
  assert.equal(r.sorgu, "?sendUpdates=none");
  const g = JSON.parse(r.govde.toString("utf8"));
  assert.deepEqual(Object.keys(g).sort(), ["attendees", "colorId", "description", "end", "extendedProperties", "location", "reminders", "start", "status", "summary"]);
  assert.deepEqual(g.attendees, [{ email: "Uye@Example.test" }, { email: "x@buro.example.test" }]);
  assert.equal(r.dusen, 3);
  // reading: only the page's own keys pass, nothing is added
  const o = hazirla({ yontem: "GET", sorgu: new URLSearchParams("timeMin=2026-11-24T00%3A00%3A00Z&singleEvents=true&maxResults=250&sendUpdates=all&alwaysIncludeEmail=true&conferenceDataVersion=1") });
  assert.equal(o.sorgu, "?timeMin=2026-11-24T00%3A00%3A00Z&singleEvents=true&maxResults=250");
  assert.equal(o.govde, null);
  // a patch that cancels (the page's "delete") keeps its body and gets sendUpdates=none
  const c = hazirla({ yontem: "PATCH", sorgu: new URLSearchParams(""), govde: Buffer.from('{"status":"cancelled"}') });
  assert.deepEqual([c.sorgu, c.govde.toString("utf8")], ["?sendUpdates=none", '{"status":"cancelled"}']);
  // a status that is none of the three is dropped; a body that is not JSON is refused
  assert.deepEqual(JSON.parse(hazirla({ yontem: "PATCH", sorgu: new URLSearchParams(""), govde: Buffer.from('{"status":"hacked","summary":"x"}') }).govde.toString("utf8")), { summary: "x" });
  assert.deepEqual([hazirla({ yontem: "POST", sorgu: new URLSearchParams(""), govde: Buffer.from("{bozuk") }).ok, hazirla({ yontem: "POST", sorgu: new URLSearchParams(""), govde: Buffer.from("[1]") }).kod], [false, "istek_bozuk"]);
  // an empty write body stays empty
  assert.equal(hazirla({ yontem: "POST", sorgu: new URLSearchParams(""), govde: Buffer.alloc(0) }).govde, null);
});

// ---------- R-12: the address of "another provider" ----------

test("R-12: genel olmayan adresler (özel, döngü, bağlantı-yerel, metadata, çok-yayın, IPv6 özel) ayrılır", () => {
  for (const ip of ["10.0.0.1", "10.132.0.2", "172.16.0.1", "172.31.255.255", "192.168.1.1", "127.0.0.1", "127.255.0.9", "169.254.169.254", "169.254.0.1", "0.0.0.0", "0.1.2.3", "100.64.0.1", "224.0.0.1", "255.255.255.255", "198.18.0.1", "::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:127.0.0.1", "::ffff:a9fe:a9fe", "ff02::1", "64:ff9b::a00:1"]) assert.equal(K.ozelAdresMi(ip), true, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1", "172.15.255.255", "192.169.0.1", "100.63.255.255", "2606:4700:4700::1111", "2001:4860:4860::8888", "::ffff:8.8.8.8"]) assert.equal(K.ozelAdresMi(ip), false, ip);
  assert.equal(K.ozelAdresMi("bozuk"), true, "unreadable = refused");
});

test("R-12: tabanDogrula: https, ad çözümü, her adres genel olmalı; çözülemezse reddedilir", async () => {
  const coz = (harita) => async (ad) => {
    if (!(ad in harita)) throw new Error("ENOTFOUND");
    return harita[ad].map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
  };
  const c = coz({ "api.ornek.com": ["93.184.216.34"], "10.132.0.2.nip.io": ["10.132.0.2"], "karisik.example.com": ["8.8.8.8", "10.0.0.5"], "metadata.example.com": ["169.254.169.254"], "ipv6.example.com": ["2606:4700:4700::1111"], "ic.example.com": ["fd00::1"], "bos.example.com": [] });
  assert.deepEqual(await K.tabanDogrula("https://api.ornek.com/v1", c), { ok: true });
  assert.deepEqual(await K.tabanDogrula("https://ipv6.example.com/v1", c), { ok: true });
  for (const kotu of ["https://10.132.0.2.nip.io/v1", "https://karisik.example.com/v1", "https://metadata.example.com/", "https://ic.example.com/", "https://bos.example.com/", "https://yok.example.com/", "http://api.ornek.com/v1", "https://u:p@api.ornek.com/v1", "ftp://api.ornek.com", "bozuk", "https://127.0.0.1/", "https://[::1]/", "https://localhost/", "https://a.internal/"]) {
    const r = await K.tabanDogrula(kotu, c);
    assert.equal(r.ok, false, kotu);
  }
});

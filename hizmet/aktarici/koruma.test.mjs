// node --test hizmet/aktarici/koruma.test.mjs
// Security audit of the relay: every finding has its failing test here first (docs/devir/GUVENLIK-DENETIMI.md).
import test from "node:test";
import assert from "node:assert/strict";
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

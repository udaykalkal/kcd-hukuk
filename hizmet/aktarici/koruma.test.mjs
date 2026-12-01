// node --test hizmet/aktarici/koruma.test.mjs
// Security audit of the relay: every finding has its failing test here first.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as K from "./koruma.mjs";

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
const yaz = (aralik, degerler) => ({ yazimlar: [{ aralik, degerler }] });
const denetle = (o) => K.baglantiYazimlariDenetle({ yonetici: false, oku: klasorOku(KLASORLER), ...o });

test("R-01: bir üye bağlantı dosyasının KLASÖRLER, TAKVİMLER ve EKİP sekmelerine yazamaz; AYARLAR'a yazabilir", async () => {
  for (const aralik of ["KLASÖRLER!A9:E9", "'KLASÖRLER'!A9", "klasorler!a9:e9", "'TAKVİMLER'!A2:D2", "takvimler!A2", "EKİP!F3", "'EKİP'!A1:H1", "A1:E5", "KLASÖRLER", "'Sayfa''1'!A1"]) {
    const s = await denetle(yaz(aralik, [["x"]]));
    assert.equal(s.ok, false, aralik);
    assert.equal(s.kod, "baglanti_yazma_yasak", aralik);
  }
  // one request may carry several ranges: one bad range refuses the whole request
  const toplu = await denetle({ yazimlar: [{ aralik: "AYARLAR!B2", degerler: [["a"]] }, { aralik: "KLASÖRLER!C9", degerler: [["x"]] }] });
  assert.deepEqual([toplu.ok, toplu.kod], [false, "baglanti_yazma_yasak"]);
  // the settings tab is the office's settings: members write it
  assert.equal((await denetle(yaz("AYARLAR!B2", [["x"]]))).ok, true);
  assert.equal((await denetle(yaz("'AYARLAR'!A5:B5", [["anahtar", "{}"]]))).ok, true);
  // other tabs of the connection file are not the program's to write either (NUMARALAR has its own route)
  for (const a of ["NUMARALAR!B2", "TABLOLAR!C2", "BÜROLAR!A2", "SÜRÜM!A2"]) assert.equal((await denetle(yaz(a, [["x"]]))).ok, false, a);
});

test("R-01: yönetici EKİP'e yazar, TAKVİMLER'e serbest yazamaz (kuralı takvimBaglama.test.mjs), KLASÖRLER'e yalnız şablon klasörü satırı yazılır", async () => {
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

test("R-04: Drive istekleri izin listesiyle: programın kullandığı biçimler geçer, geri kalanı geçmez", () => {
  const D = "https://www.googleapis.com/drive/v3/files";
  const U = "https://www.googleapis.com/upload/drive/v3/files";
  const klasorGovdesi = JSON.stringify({ name: "Yeni", mimeType: "application/vnd.google-apps.folder", parents: ["1AbCdEfGhIjKl"] });
  const coklu = (meta) => Buffer.concat([Buffer.from(`--b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--b\r\nContent-Type: text/plain\r\n\r\n`), Buffer.from("icerik"), Buffer.from("\r\n--b--")]);
  const izinli = [
    [`${D}/1AbCdEfGhIjKl?fields=id,name,mimeType,parents,size,modifiedTime,trashed&supportsAllDrives=true`, {}],
    [`${D}?q=${encodeURIComponent("'x' in parents and trashed = false")}&fields=files(id)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=folder,name&pageToken=abc`, {}],
    [`${D}?fields=id,name&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: klasorGovdesi }],
    [`${D}/1AbCdEfGhIjKl/export?mimeType=text%2Fplain`, {}],
    [`${D}/1AbCdEfGhIjKl?alt=media`, {}],
    [`${D}/1AbCdEfGhIjKl/copy?ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", body: JSON.stringify({ name: "okuma 1", mimeType: "application/vnd.google-apps.document", parents: ["1AbCdEfGhIjKl"] }) }],
    [`${U}?uploadType=multipart&fields=id,name,mimeType,webViewLink&supportsAllDrives=true`, { method: "POST", body: coklu({ name: "dilekçe.pdf", parents: ["1AbCdEfGhIjKl"] }) }],
    [`${U}?uploadType=multipart&ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", body: coklu({ name: "okuma x", mimeType: "application/vnd.google-apps.document", parents: ["1AbCdEfGhIjKl"] }) }],
    // 16-S-07: a resumable upload of a NEW file: the session is opened with plain JSON details, then the bytes go into it
    [`${U}?uploadType=resumable&fields=id&supportsAllDrives=true`, { method: "POST", body: JSON.stringify({ name: "KCD Yedek.zip", mimeType: "application/zip", parents: ["1AbCdEfGhIjKl"] }) }],
    [`${U}?uploadType=resumable&supportsAllDrives=true&fields=id&upload_id=AEnB2UoABCdef_123-xyz`, { method: "PUT", body: Buffer.from("zip") }],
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
    ["a spreadsheet read: the office's records are in the database", "https://sheets.googleapis.com/v4/spreadsheets/ABC_def-1/values/KLAS%C3%96RLER!A1%3AZ200", {}],
    ["other host", "https://evil.example/drive/v3/files", {}],
    ["http", "http://www.googleapis.com/drive/v3/files", {}],
    ["another Google API", "https://www.googleapis.com/gmail/v1/users/me/messages", {}],
    ["a Sheets write through the Drive door", "https://sheets.googleapis.com/v4/spreadsheets/ABC/values/A1?valueInputOption=RAW", { method: "PUT", body: "{}" }],
    ["upload with an unknown uploadType", `${U}?uploadType=resumable`, { method: "POST", body: coklu({ name: "x", parents: ["1AbCdEfGhIjKl"] }) }],
    ["a resumable session that moves or trashes", `${U}?uploadType=resumable`, { method: "POST", body: JSON.stringify({ name: "x", parents: ["1AbCdEfGhIjKl"], trashed: true }) }],
    ["a resumable session without a parent", `${U}?uploadType=resumable`, { method: "POST", body: JSON.stringify({ name: "x" }) }],
    ["a resumable session that names a session id", `${U}?uploadType=resumable&upload_id=AEnB2UoABCdef_123`, { method: "POST", body: JSON.stringify({ name: "x", parents: ["1AbCdEfGhIjKl"] }) }],
    ["a resumable PUT without a session id", `${U}?uploadType=resumable`, { method: "PUT", body: Buffer.from("x") }],
    ["a resumable PUT onto a file id (an overwrite)", `${U}/1AbCdEfGhIjKl?uploadType=resumable&upload_id=AEnB2UoABCdef_123`, { method: "PUT", body: Buffer.from("x") }],
    ["a resumable PUT that moves a file", `${U}?uploadType=resumable&upload_id=AEnB2UoABCdef_123&addParents=1Yeni`, { method: "PUT", body: Buffer.from("x") }],
    ["a media PUT", `${U}?uploadType=media&upload_id=AEnB2UoABCdef_123`, { method: "PUT", body: Buffer.from("x") }],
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
  assert.deepEqual(["max", "xhigh", "high", "low", undefined, "xx"].map((e) => k.eforSinirla(e, false)), ["xhigh", "xhigh", "high", "low", "high", "high"]);
  assert.deepEqual(["max", "xhigh", "low", undefined].map((e) => k.eforSinirla(e, true)), ["max", "xhigh", "low", "high"]);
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

// ---------- a member saves their own photo (EKİP · FOTOĞRAF cell of their own row, nothing else) ----------

const FOTO = "data:image/png;base64,iVBORw0KGgo=";
const EKIP_SATIRLARI = [
  ["KISA AD", "AD", "E-POSTA", "AKTİF", "FOTOĞRAF"],
  ["AY", "Ayşe", "ayse@example.test", "E", ""],
  ["BK", "Burak", "burak@example.test", "E", ""],
  ["CC", "Can", "CAN@example.test", "E", ""],
];
const ekipOku = (satirlar) => async () => satirlar;
const uyeDenetle = (aralik, deger, kisi = "ayse@example.test", satirlar = EKIP_SATIRLARI) =>
  K.baglantiYazimlariDenetle({ yazimlar: [{ aralik, degerler: [[deger]] }], yonetici: false, kisi, oku: ekipOku(satirlar) });

test("FOTO: üye yalnız kendi satırının FOTOĞRAF hücresine yazar (oturumun e-postasına göre)", async () => {
  assert.equal((await uyeDenetle("'EKİP'!E2", FOTO)).ok, true);
  assert.equal((await uyeDenetle("'EKİP'!E2:F2", FOTO)).ok, true); // the page writes the cell as E2:F2
  assert.equal((await uyeDenetle("EKİP!E2", FOTO)).ok, true);
  assert.equal((await uyeDenetle("'EKİP'!E2", "")).ok, true); // clears their own photo
  assert.equal((await uyeDenetle("'EKİP'!E2", "data:image/jpeg;base64,/9j/4AAQ")).ok, true);
  assert.equal((await uyeDenetle("'EKİP'!E2", "data:image/webp;base64,UklGRg==")).ok, true);
  // the address is compared folded: another case of the same address is the same person
  assert.equal((await uyeDenetle("'EKİP'!E4", FOTO, "can@Example.test")).ok, true);
});

test("FOTO saldırı: başkasının satırı, başka alan, iki kayıt, büyük değer, svg, yanlış tür, toplu yazım, aynı e-posta iki kez", async () => {
  const ret = async (s, ne) => assert.deepEqual([(await s).ok, (await s).kod], [false, "baglanti_yazma_yasak"], ne);
  await ret(uyeDenetle("'EKİP'!E3", FOTO), "another person's row");
  await ret(uyeDenetle("'EKİP'!E3", ""), "member clearing another person's photo");
  for (const aralik of ["'EKİP'!C2", "'EKİP'!D2", "'EKİP'!A2", "'EKİP'!B2", "'EKİP'!F2", "'EKİP'!D2:E2", "'EKİP'!A2:E2", "'EKİP'!E1", "'EKİP'!E:E", "'EKİP'!E2:E3", "'EKİP'!E2:G2", "'EKİP'", "E2"]) await ret(uyeDenetle(aralik, FOTO), aralik);
  // the E-POSTA cell is not the photo cell even with a photo-looking value
  await ret(uyeDenetle("'EKİP'!C2", "x@example.test"), "own e-mail cell");
  // oversized, svg, wrong mime, not base64, not a data url, not a string
  await ret(uyeDenetle("'EKİP'!E2", `data:image/png;base64,${"A".repeat(45_000)}`), "oversized");
  await ret(uyeDenetle("'EKİP'!E2", "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), "svg");
  await ret(uyeDenetle("'EKİP'!E2", "data:image/gif;base64,R0lGODlh"), "gif");
  await ret(uyeDenetle("'EKİP'!E2", "data:text/html;base64,PGI+"), "html");
  await ret(uyeDenetle("'EKİP'!E2", "data:image/png;utf8,<svg/>"), "not base64");
  await ret(uyeDenetle("'EKİP'!E2", "https://kotu.example/a.png"), "a link");
  await ret(uyeDenetle("'EKİP'!E2", " data:image/png;base64,AAAA"), "leading space");
  await ret(uyeDenetle("'EKİP'!E2", "data:image/png;base64,AAAA\n"), "trailing newline");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[12]] }], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) }), "a number");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[null]] }], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) }), "null");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[FOTO, "x"]] }], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) }), "two cells");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "'EKİP'!E2", degerler: [[FOTO], [FOTO]] }], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) }), "two rows of values");
  // batches: two records, the same record twice, the photo with anything else, the photo after another tab
  const iki = (a, b) => K.baglantiYazimlariDenetle({ yazimlar: [a, b], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) });
  const benim = { aralik: "'EKİP'!E2", degerler: [[FOTO]] };
  await ret(iki(benim, { aralik: "'EKİP'!E3", degerler: [[FOTO]] }), "two records");
  await ret(iki(benim, benim), "same record twice");
  await ret(iki(benim, { aralik: "'AYARLAR'!B2", degerler: [["x"]] }), "photo plus settings");
  await ret(iki({ aralik: "'AYARLAR'!B2", degerler: [["x"]] }, benim), "settings plus photo");
  await ret(iki(benim, { aralik: "'EKİP'!C2", degerler: [["kotu@example.test"]] }), "photo plus own e-mail");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [], yonetici: false, kisi: "ayse@example.test", oku: ekipOku(EKIP_SATIRLARI) }).then((s) => (s.ok ? { ok: false, kod: "baglanti_yazma_yasak" } : s)), "empty is nothing to write");
  // the same e-mail on two rows: nobody can tell which is theirs, so neither is writable
  const cift = [...EKIP_SATIRLARI, ["AY2", "Ayşe iki", "AYSE@example.test", "E", ""]];
  await ret(uyeDenetle("'EKİP'!E2", FOTO, "ayse@example.test", cift), "duplicate e-mail, first row");
  await ret(uyeDenetle("'EKİP'!E5", FOTO, "ayse@example.test", cift), "duplicate e-mail, second row");
  // not on the team at all, or no session address
  await ret(uyeDenetle("'EKİP'!E2", FOTO, "yabanci@example.test"), "not on the team");
  await ret(uyeDenetle("'EKİP'!E2", FOTO, ""), "no address");
  // no FOTOĞRAF column, no E-POSTA column, unreadable tab
  await ret(uyeDenetle("'EKİP'!E2", FOTO, "ayse@example.test", EKIP_SATIRLARI.map((r) => r.slice(0, 4))), "no photo column");
  await ret(uyeDenetle("'EKİP'!E2", FOTO, "ayse@example.test", EKIP_SATIRLARI.map((r, i) => (i === 0 ? ["KISA AD", "AD", "MAİL", "AKTİF", "FOTOĞRAF"] : r))), "no e-mail column");
  await ret(K.baglantiYazimlariDenetle({ yazimlar: [benim], yonetici: false, kisi: "ayse@example.test", oku: async () => { throw new Error("okunamadi"); } }), "unreadable");
  // the other protected tabs stay shut even with a photo-shaped value
  for (const sekme of ["KLASÖRLER", "TAKVİMLER", "NUMARALAR"]) await ret(uyeDenetle(`'${sekme}'!E2`, FOTO), sekme);
});

test("FOTO: yönetici EKİP'e eskisi gibi yazar; üyenin fotoğraf izni yönetici kuralını değiştirmez", async () => {
  const y = await K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "'EKİP'!E3", degerler: [[""]] }], yonetici: true, kisi: "sahip@example.test", oku: ekipOku(EKIP_SATIRLARI) });
  assert.equal(y.ok, true);
});

// ---------- M3: the settings that decide who is trusted are the administrator's ----------

const AYAR_BASLIK = ["ANAHTAR", "DEĞER"];
const AYAR_SATIRLARI = [
  AYAR_BASLIK,
  ["tema", '"acik"'],
  ["ofisOnay", "{}"],
  ["  OfisOnayGecmis ", "[]"],
  ["asistanModelleri", "{}"],
  ["driveYerleri", "{}"],
  ["temizBaslangic", '"2026-01-01"'],
  ["resmiTablo.kidem-tavani", "{}"],
  ["kilit", "15"],
];
const ayarOku = (satirlar) => async (aralik) => satirlar.slice(0, Number(/(\d+)$/.exec(aralik)?.[1] ?? 0));
const ayarDenetle = (yazimlar, { yonetici = false, satirlar = AYAR_SATIRLARI } = {}) => K.baglantiYazimlariDenetle({ yazimlar, yonetici, kisi: "ayse@example.test", oku: ayarOku(satirlar) });

test("M3: üye yönetici ayarlarının anahtarını adıyla da, satırının üzerine yazarak da yazamaz; sıradan anahtarlar açık kalır", async () => {
  // naming the key in a new or full row
  for (const anahtar of ["ofisOnay", "ofisOnayGecmis", "asistanModelleri", "driveYerleri", "temizBaslangic", "resmiTablo.aaut", "  OFISONAY  ", "RESMITABLO.kidem-tavani"]) {
    const s = await ayarDenetle([{ aralik: "'AYARLAR'!A20:B20", degerler: [[anahtar, "{}"]] }]);
    assert.deepEqual([s.ok, s.durum, s.kod], [false, 403, "baglanti_yazma_yasak"], anahtar);
  }
  // writing the value cell (or any cell) of the row that holds the key, without naming it
  for (const aralik of ["'AYARLAR'!B3", "AYARLAR!B4", "'AYARLAR'!A5:B5", "'AYARLAR'!B6", "'AYARLAR'!B7", "'AYARLAR'!B8"]) {
    const s = await ayarDenetle([{ aralik, degerler: [aralik.includes("A") ? ["x", "{}"] : ["{}"]] }]);
    assert.deepEqual([s.ok, s.kod], [false, "baglanti_yazma_yasak"], aralik);
  }
  // a block that only touches a protected row somewhere inside it
  assert.equal((await ayarDenetle([{ aralik: "'AYARLAR'!A2:B4", degerler: [["tema", "1"], ["ofisOnay", "1"], ["x", "1"]] }])).ok, false);
  // a request with one good range and one bad range is refused whole
  assert.equal((await ayarDenetle([{ aralik: "'AYARLAR'!B2", degerler: [["x"]] }, { aralik: "'AYARLAR'!B3", degerler: [["x"]] }])).ok, false);
  // ordinary keys stay open: a new row, the value of an existing ordinary row
  assert.equal((await ayarDenetle([{ aralik: "'AYARLAR'!A20:B20", degerler: [["kilit", "30"]] }])).ok, true);
  assert.equal((await ayarDenetle([{ aralik: "AYARLAR!B2", degerler: [["x"]] }])).ok, true);
  assert.equal((await ayarDenetle([{ aralik: "AYARLAR!B9", degerler: [["20"]] }])).ok, true);
  // the administrator writes all of them
  for (const aralik of ["'AYARLAR'!B3", "'AYARLAR'!A20:B20"]) assert.equal((await ayarDenetle([{ aralik, degerler: [aralik.includes("A") ? ["ofisOnay", "{}"] : ["{}"]] }], { yonetici: true })).ok, true, aralik);
  // when the tab cannot be read a member's settings write is refused (it fails closed), the administrator's is not
  const okunamaz = async () => { throw new Error("okunamadi"); };
  assert.equal((await K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "AYARLAR!B2", degerler: [["x"]] }], yonetici: false, kisi: "a@b.test", oku: okunamaz })).ok, false);
  assert.equal((await K.baglantiYazimlariDenetle({ yazimlar: [{ aralik: "AYARLAR!B2", degerler: [["x"]] }], yonetici: true, kisi: "a@b.test", oku: okunamaz })).ok, true);
});

// ---------- 16-S-03: limits that are fair ----------

test("16-S-03: the daily limit turns over at Istanbul midnight, not UTC", () => {
  let t = Date.UTC(2026, 10, 26, 20, 59, 0); // 23:59 in Istanbul on 26 Nov
  const k = K.kotaKur({ simdi: () => t, sinirlar: { ...K.KOTA, gunAzami: 1, dakikaAzami: 50 } });
  const bir = k.modelIzni({ kisi: "a@x" });
  assert.equal(bir.ok, true);
  bir.birak();
  // 00:01 in Istanbul on 27 Nov (still 26 Nov in UTC): a new day has begun, the call is allowed
  t = Date.UTC(2026, 10, 26, 21, 1, 0);
  const iki = k.modelIzni({ kisi: "a@x" });
  assert.equal(iki.ok, true);
  iki.birak();
  // 03:30 in Istanbul on 27 Nov (00:30 UTC on 27 Nov): the same Istanbul day, the limit holds; the wait runs to Istanbul midnight
  t = Date.UTC(2026, 10, 26, 23, 30, 0);
  const uc = k.modelIzni({ kisi: "a@x" });
  assert.deepEqual([uc.ok, uc.kod], [false, "kota_gun"]);
  assert.equal(uc.bekle, (Date.UTC(2026, 10, 27, 21, 0, 0) - t) / 1000);
  // a call at 23:30 UTC on day D counts on Istanbul day D+1: still counted at 02:00 Istanbul, forgotten at midnight after
  t = Date.UTC(2026, 10, 27, 20, 0, 0); // 23:00 Istanbul on 27 Nov: same day as the call at 23:30 UTC on 26 Nov
  assert.equal(k.modelIzni({ kisi: "a@x" }).kod, "kota_gun");
  t = Date.UTC(2026, 10, 27, 21, 0, 1); // 00:00:01 Istanbul on 28 Nov
  assert.equal(k.modelIzni({ kisi: "a@x" }).ok, true);
});

test("16-S-03: a failure before any text gives the counts back; a call that was answered keeps them", () => {
  const t = Date.UTC(2026, 10, 26, 10, 0, 0);
  const k = K.kotaKur({ simdi: () => t, sinirlar: { ...K.KOTA, gunAzami: 3, dakikaAzami: 2 } });
  for (let i = 0; i < 6; i++) {
    const izin = k.modelIzni({ kisi: "a@x" });
    assert.equal(izin.ok, true, `call ${i}`);
    izin.geriVer();
    izin.birak();
    izin.geriVer(); // asking twice never gives back twice
  }
  const a = k.modelIzni({ kisi: "a@x" }), b = k.modelIzni({ kisi: "a@x" });
  assert.deepEqual([a.ok, b.ok], [true, true]);
  a.birak();
  b.birak();
  assert.equal(k.modelIzni({ kisi: "a@x" }).kod, "kota_dakika");
});

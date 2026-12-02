// node --test hizmet/aktarici/oturumKapisi.test.mjs
// 2.19.2: the bytes of a backup go into an upload session ONLY when Google itself gave that exact address to this relay in the answer
// of an approved session-open. No pattern guesses the shape of Google's address; delete / trash / overwrite stay refused.
import test from "node:test";
import assert from "node:assert/strict";
import { driveIstegiDenetle, driveOncesi, driveSonrasi, oturumDefteri, silmeIstegiMi } from "./koruma.mjs";

const U = "https://www.googleapis.com/upload/drive/v3/files";
const UZUN = "A".repeat(200) + "_-" + "b".repeat(198); // 400 characters, as long as a real session id may be
const GERCEK = `${U}?uploadType=resumable&supportsAllDrives=true&fields=id&upload_id=${UZUN}&upload_protocol=resumable`;
const PUT = { method: "PUT", body: Buffer.from("zip") };
const ACMA = { method: "POST", body: JSON.stringify({ name: "KCD Yedek.zip", mimeType: "application/zip", parents: ["1AbCdEfGhIjKl"] }) };
const yanit = (status, location) => ({ status, headers: new Headers(location ? { location } : {}) });

test("2.19.2: an address of Google's real shape (a 400-character session id, upload_protocol) passes ONLY when it was issued to this relay", () => {
  const d = oturumDefteri();
  assert.equal(driveIstegiDenetle(GERCEK, PUT, d).ok, false, "not issued");
  assert.equal(driveIstegiDenetle(GERCEK, PUT).ok, false, "no ledger at all");
  driveSonrasi(`${U}?uploadType=resumable&fields=id&supportsAllDrives=true`, ACMA, yanit(200, GERCEK), d);
  assert.equal(driveIstegiDenetle(GERCEK, PUT, d).ok, true, "issued by the answer of the session-open");
  assert.equal(driveIstegiDenetle(GERCEK + "&x=1", PUT, d).ok, false, "not exactly the issued address");
  assert.equal(driveIstegiDenetle(GERCEK.replace("fields=id&", ""), PUT, d).ok, false);
});

test("2.19.2: an issued session is used once: the second PUT to it is refused", () => {
  const d = oturumDefteri();
  driveSonrasi(`${U}?uploadType=resumable`, ACMA, yanit(200, GERCEK), d);
  assert.equal(driveOncesi(GERCEK, PUT, d).ok, true);
  assert.equal(driveOncesi(GERCEK, PUT, d).ok, false);
});

test("2.19.2: only the answer of an approved session-open issues an address (not a multipart answer, not an error, not another host or a file path)", () => {
  const d = oturumDefteri();
  driveSonrasi(`${U}?uploadType=multipart&fields=id`, { method: "POST" }, yanit(200, GERCEK), d);
  driveSonrasi(`${U}?uploadType=resumable`, ACMA, yanit(400, GERCEK), d);
  driveSonrasi(`${U}?uploadType=resumable`, { method: "GET" }, yanit(200, GERCEK), d);
  assert.equal(d.boyut(), 0);
  for (const kotu of [
    "http://www.googleapis.com/upload/drive/v3/files?upload_id=abcdefgh1",
    "https://www.googleapis.com.kotu.example/upload/drive/v3/files?upload_id=abcdefgh1",
    "https://kotu@www.googleapis.com/upload/drive/v3/files?upload_id=abcdefgh1",
    "https://www.googleapis.com:8443/upload/drive/v3/files?upload_id=abcdefgh1",
    `${U}?upload_id=abcdefgh1#parca`,
    `${U}/1AbCdEfGhIjKl?uploadType=resumable&upload_id=abcdefgh1`,
    `${U}/../drive/v3/files/1AbC?upload_id=abcdefgh1`,
    `${U}?uploadType=resumable`,
    "https://storage.googleapis.com/upload/drive/v3/files?upload_id=abcdefgh1",
  ]) {
    driveSonrasi(`${U}?uploadType=resumable`, ACMA, yanit(200, kotu), d);
    assert.equal(d.boyut(), 0, kotu);
    assert.equal(driveIstegiDenetle(kotu, PUT, d).ok, false, kotu);
  }
});

test("2.19.2: the ledger forgets after its time and holds a handful of addresses at most", () => {
  let an = 1_000;
  const d = oturumDefteri({ simdi: () => an, omur: 300_000, azami: 3 });
  for (let i = 0; i < 5; i++) d.ver(`${U}?upload_id=oturum${i}xxxxx`);
  assert.equal(d.boyut(), 3);
  assert.equal(d.var(`${U}?upload_id=oturum0xxxxx`), false, "the oldest went");
  assert.equal(d.var(`${U}?upload_id=oturum4xxxxx`), true);
  an += 300_001;
  assert.equal(d.var(`${U}?upload_id=oturum4xxxxx`), false);
});

test("2.19.2: delete, trash and overwrite stay refused whatever the ledger holds", () => {
  const d = oturumDefteri();
  d.ver(GERCEK);
  for (const [adres, init] of [
    [GERCEK, { method: "DELETE" }],
    [`${U}?upload_id=abcdefgh1`, { method: "DELETE" }],
    ["https://www.googleapis.com/drive/v3/files/1AbCdEfGhIjKl", { method: "DELETE" }],
    ["https://www.googleapis.com/drive/v3/files/1AbCdEfGhIjKl/trash", { method: "POST" }],
    ["https://www.googleapis.com/drive/v3/files/1AbCdEfGhIjKl", { method: "PATCH", body: JSON.stringify({ trashed: true }) }],
    ["https://www.googleapis.com/drive/v3/files/1AbCdEfGhIjKl", { method: "PUT", body: Buffer.from("x") }],
    ["https://www.googleapis.com/drive/v3/files?emptyTrash=true", { method: "DELETE" }],
    [`${U}/1AbCdEfGhIjKl?uploadType=media`, { method: "PATCH", body: Buffer.from("x") }],
  ]) {
    assert.equal(driveOncesi(adres, init, d).ok, false, `${init.method} ${adres}`);
  }
  assert.equal(driveOncesi(GERCEK, { method: "DELETE" }, d).kod, "silme_yasak");
  assert.equal(silmeIstegiMi(GERCEK, { method: "DELETE" }), true);
  assert.equal(d.var(GERCEK), true, "a refused request does not spend the session");
});

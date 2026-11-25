import { test } from "node:test";
import assert from "node:assert/strict";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { sayfaYaniti } from "./sayfaOnbellek.mjs";

const HTML = `<!doctype html><html><head></head><body>${"KCD Hukuk ".repeat(2000)}</body></html>`;

test("the page is revalidated, not kept blindly: no-cache with an ETag", () => {
  const y = sayfaYaniti(HTML, {});
  assert.equal(y.kod, 200);
  assert.equal(y.basliklar["cache-control"], "private, no-cache");
  assert.match(y.basliklar.etag, /^"[A-Za-z0-9_-]{27}"$/);
  assert.equal(y.govde.toString("utf8"), HTML);
});

test("the same page and the browser's ETag answer 304 with no body; a changed page does not", () => {
  const etag = sayfaYaniti(HTML, {}).basliklar.etag;
  const tekrar = sayfaYaniti(HTML, { "if-none-match": etag });
  assert.equal(tekrar.kod, 304);
  assert.equal(tekrar.govde, null);
  assert.equal(sayfaYaniti(HTML, { "if-none-match": `W/${etag}` }).kod, 304);
  assert.equal(sayfaYaniti(`${HTML}<!-- yeni -->`, { "if-none-match": etag }).kod, 200);
});

test("brotli is preferred, gzip next, and both give the same page back, much smaller", () => {
  const br = sayfaYaniti(HTML, { "accept-encoding": "gzip, deflate, br" });
  assert.equal(br.basliklar["content-encoding"], "br");
  assert.equal(brotliDecompressSync(br.govde).toString("utf8"), HTML);
  const gz = sayfaYaniti(HTML, { "accept-encoding": "gzip" });
  assert.equal(gz.basliklar["content-encoding"], "gzip");
  assert.equal(gunzipSync(gz.govde).toString("utf8"), HTML);
  assert.ok(br.govde.length < Buffer.byteLength(HTML) / 10);
  assert.equal(br.basliklar.vary, "accept-encoding");
});

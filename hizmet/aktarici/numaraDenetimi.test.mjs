import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { acikNumara } from "./numaraDenetimi.mjs";

const ORNEKLER = JSON.parse(readFileSync(new URL("../../araclar/ornekler/numaralar.json", import.meta.url), "utf8")).ornekler;

// the shared samples (also run by the page: src/gizlilik/maske.test.ts); the relay's verdict on the raw text
test("the shared samples: the relay's verdict on the raw text", () => {
  for (const o of ORNEKLER) assert.equal(acikNumara(o.metin), o.sunucu, o.ad);
});

// made-up numbers; 10000000146 passes the T.C. checksum
test("an open phone or T.C. number is found, however it is written", () => {
  for (const s of ["5000000001", "212 000 00 01", "(212) 000-00-01", "+90 500 000 00 01", "0500 000 00 01", "Tel: 05000000001"]) assert.equal(acikNumara(`a ${s} b`), "telefon", s);
  for (const s of ["10000000146", "100 000 001 46", "(10000000146)."]) assert.equal(acikNumara(`a ${s} b`), "tckn", s);
});

test("a masked question, ordinary numbers and ids pass", () => {
  for (const s of [
    "[TELEFON-1] ve [TCKN-1], [11 haneli no gizlendi]", "Esas 2024/123456, 12.03.2024, 1.250.000,00 TL, 25000000,00 TL, 31.07.2026",
    "Karar.pdf [1aB5000000001xYz] [doc_2120000001]", "MERSİS 0123456789012345", "madde 212\n000 00 01", "11111111111",
  ]) assert.equal(acikNumara(s), null, s);
});

test("the AI route refuses an open number before any key or model is touched", async () => {
  const { aktariciKur, oturumImzala } = await import("./aktarici.mjs");
  const veri = mkdtempSync(join(tmpdir(), "numara-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), model: async () => assert.fail("the model must not be called") });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/model`, { method: "POST", headers: { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}`, origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify({ istem: "Ara: 0500 000 00 01" }) });
  assert.deepEqual([y.status, await y.json()], [400, { kod: "gizlenmemis_numara" }]);
  await new Promise((r) => sunucu.close(r));
});

test("2.22.4: the 00 form of a foreign number and unusual grouping are refused too; ordinary numbers are not", () => {
  for (const s of ["0044 20 7946 0958", "00442079460958", "0532 00 000 01", "532-0000-001", "5 3 2 0 0 0 0 0 0 1", "05 32 000 00 01"]) assert.equal(acikNumara(`Bak ${s} son`), "telefon", s);
  for (const s of ["5.320.000.001,00 TL", "05.12.2026 - 07.12.2026", "2026-12-04 05 Aralık", "5 100 200 300", "00123456789012345", "MERSİS 0123456789012345", "2024 2025 2026"]) assert.equal(acikNumara(`Bak ${s} son`), null, s);
});

import test from "node:test";
import assert from "node:assert/strict";
import { modelProfili } from "./modelProfili.mjs";
test("provider policies check the approved version and UTF-8 input budget before dispatch", () => {
  const p = JSON.stringify({ "test:m1": { girdiBayt: 5, ciktiToken: 18, tokenAlani: "max_completion_tokens" } });
  assert.equal(modelProfili("test", "m1", "Tür", p).ciktiToken, 18);
  assert.throws(
    () => modelProfili("test", "m2", "x", p),
    (e) => e.kod === "model_politikasi",
  );
  assert.throws(
    () => modelProfili("test", "m1", "üüü", p),
    (e) => e.kod === "istem_buyuk",
  );
});
test("an office can restrict a model version to reviewed task families", () => {
  const p = JSON.stringify({ "test:m": { girdiBayt: 600, ciktiToken: 20, gorevler: ["Rapor yaz"] } });
  assert.equal(modelProfili("test", "m", "GÖREV\nRapor yaz · Dosya\nKURALLAR", p).ciktiToken, 20);
  assert.throws(
    () => modelProfili("test", "m", "GÖREV\nBelge taslağı yaz\nRapor yaz", p),
    (e) => e.kod === "model_politikasi",
  );
});

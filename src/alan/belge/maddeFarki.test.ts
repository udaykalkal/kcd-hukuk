import { expect, it } from "vitest";
import { maddeFarklari } from "./maddeFarki";
import { atifKontrolu } from "./emsal";
it("aligns amended numbered clauses, preserves annex additions and detects moved text", () => {
  const f = maddeFarklari("1. Bedel 500\n2. Ödeme nakit\nİmza", "2. Ödeme nakit\n1. Bedel 900\nİmza\nEk A");
  expect(f.map((x) => x.tur)).toEqual(["Değişti", "Taşındı", "Aynı", "Eklendi"]);
  expect(f[0]?.sonra).toContain("900");
});
it("does not call every later clause moved when a new one is inserted", () => {
  expect(maddeFarklari("A\nB", "Ek\nA\nB").map((x) => x.tur)).toEqual(["Aynı", "Aynı", "Eklendi"]);
});
it("surfaces a typed court citation even without a registered source", () => {
  const r = atifKontrolu([], [{ id: "p", rol: "govde", metin: "Yargıtay 9. HD E. 2020/12, K. 2021/33." }], new Map());
  expect(r[0]).toMatchObject({ tamam: false, paragrafId: "p", neden: "Kaynağa bağlanmamış atıf" });
});

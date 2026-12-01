import { expect, it } from "vitest";
import { belgeButcesiAdil } from "../gizlilik/kes";
import { disaAktar, zipYap } from "./disaAktar";
import { udfMetni } from "./uyapOku";
import { wordMetni } from "./asilKopya";
import { sablonaAykiri } from "../alan/belge/agentIstem";

// 16-K1-12c: replaces "reads the last clause in two 200,000-character sources" (first-come budget) with the fair-budget behaviour
it("reads the last clause of two long sources, and of a third that the old budget would have left out", () => {
  const metin = "a".repeat(199_995) + "SONUÇ";
  const r = belgeButcesiAdil(["a", "b", "c"].map((id) => ({ id, metin })));
  expect(r.alinan.map((x) => x.metin.endsWith("SONUÇ"))).toEqual([true, true, true]);
  expect(r.atlanan).toEqual([]);
  expect(r.alinan.every((x) => x.kisaltildi)).toBe(true);
});
it("round trips XML CDATA terminators in UDF", async () => {
  const r = disaAktar([{ metin: "Bir ]]> iki" }], "udf");
  expect(r.ok && (await udfMetni(r.deger))).toBe("Bir ]]> iki");
});
it("reads a Word footnote alongside its body", async () => {
  const xml = (s: string) => new TextEncoder().encode("<w:p><w:r><w:t>" + s + "</w:t></w:r></w:p>");
  const bytes = zipYap([
    ["word/document.xml", xml("Ana metin")],
    ["word/footnotes.xml", xml("Önemli dipnot")],
  ]);
  expect(await wordMetni(bytes)).toContain("Önemli dipnot");
});
it("rejects replacing one template deviation with a different one", () => {
  const kalip = [{ id: "p", rol: "govde", metin: "Onaylı hüküm." }];
  const eski = "Onaysız hüküm.";
  expect(sablonaAykiri(kalip, [{ ...kalip[0]!, metin: eski }], "p", eski, "Başka hüküm.")).toBe(true);
});

import { describe, expect, it } from "vitest";
import { hazirla, type Istek } from "./hazirla";

const git = (parca: Partial<Istek>) => {
  const s = hazirla({ is: "cevap", soru: "Sonraki adım ne", belgeler: [], gizlenecekTutarlar: [], simdi: "2026-12-04T09:00:00Z", kim: "AY", kapi: "k1", ...parca });
  if (!s.ok) throw new Error(s.kod);
  return String(s.deger.govde.istem);
};

describe("2.22.4: the model is told when the file's folder was not read", () => {
  it("a plain question: it must not write as if it had read it, and says what it relied on", () => {
    const i = git({ klasorOkunmadi: true });
    expect(i).toContain("klasöründeki belgelerin hiçbiri bu istekte okunmadı");
    expect(i).toContain("yalnız kayıt bilgilerine dayandığını bir cümleyle söyle");
  });
  it("a text that leaves the office is never told to say so inside itself", () => {
    const i = git({ is: "eposta", klasorOkunmadi: true });
    expect(i).toContain("klasöründeki belgelerin hiçbiri bu istekte okunmadı");
    expect(i).not.toContain("yalnız kayıt bilgilerine dayandığını bir cümleyle söyle");
  });
  it("nothing is added otherwise", () => {
    expect(git({})).not.toContain("bu istekte okunmadı");
  });
});

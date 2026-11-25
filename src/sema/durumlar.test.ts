import { describe, expect, it } from "vitest";
import { dosyaGrubu } from "./durumlar";

describe("dosyaGrubu", () => {
  it("only a dosya that is neither in the appeal courts nor past its verdict is still running", () => {
    expect(["Derdest", "", "derdest", "Hazırlık"].map(dosyaGrubu)).toEqual(["suren", "suren", "suren", "suren"]);
  });
  it("İstinaf and Yargıtay are on the appeal road, however the sheet spells them", () => {
    expect(["İstinaf", "istinaf", "ISTINAF", "Yargıtay", "YARGITAY"].map(dosyaGrubu)).toEqual(Array(5).fill("kanunYolu"));
  });
  it("Karara çıktı and Kapandı are closed", () => {
    expect(["Karara çıktı", "KARARA ÇIKTI", "Kapandı", "kapandi"].map(dosyaGrubu)).toEqual(Array(4).fill("kapanan"));
  });
});

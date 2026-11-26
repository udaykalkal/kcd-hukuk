import { describe, expect, it } from "vitest";
import { KAYNAK_ADLARI, kaynakAdi } from "./kaynakAdi";

describe("kaynakAdi", () => {
  it.each([
    ["yargitay", "Yargıtay"],
    ["danistay", "Danıştay"],
    ["emsal", "UYAP Emsal"],
    ["aym_norm", "Anayasa Mahkemesi · norm denetimi"],
    ["aym_bb", "Anayasa Mahkemesi · bireysel başvuru"],
    ["ofis", "Ofis kararı"],
  ])("%s is named %s", (id, ad) => expect(kaynakAdi(id)).toBe(ad));
  it("covers every source id the service lists", () => expect(Object.keys(KAYNAK_ADLARI).sort()).toEqual(["aym_bb", "aym_norm", "danistay", "emsal", "ofis", "yargitay"]));
  it("shows an unknown id capitalised and never empty for a real id", () => {
    expect(kaynakAdi("istinaf")).toBe("İstinaf");
    expect(kaynakAdi("x_y")).toBe("X y");
    expect(kaynakAdi("")).toBe("");
  });
});

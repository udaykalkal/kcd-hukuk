import { describe, expect, it } from "vitest";
import { rolleriDogrula } from "./rolAyari";

describe("roller: Z.AI", () => {
  it("Z.AI bir rolün sağlayıcısı olarak yazılabilir; bilinmeyen sağlayıcı yazılamaz", () => {
    const rol = (saglayici: string) => ({ roller: [{ id: "a", ad: "A", varsayilanEfor: "ise_gore", adaylar: [{ saglayici, model: "glm-4.7-flash", ucretli: false }] }] });
    expect(rolleriDogrula(rol("zai"))).toBe(true);
    expect(rolleriDogrula(rol("bilinmeyen"))).toBe(false);
  });
});

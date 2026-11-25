import { describe, expect, it } from "vitest";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { HESAP_GRUPLARI, hesapGrubu, hesapKarti } from "./katalog";

describe("hesap katalog", () => {
  it("has the nine fields of law in the order of the plan", () => {
    expect(HESAP_GRUPLARI.map((g) => g.ad)).toEqual(["Usul ve genel", "İcra ve iflas", "İş hukuku", "Ceza", "Aile ve miras", "Kira ve taşınmaz", "Tazminat", "Ticaret", "Vergi ve idare"]);
  });
  it("lists each built calculator exactly once, the seven first ones among them", () => {
    const idler = HESAP_GRUPLARI.flatMap((g) => g.var.map((k) => k.id));
    expect(new Set(idler).size).toBe(idler.length);
    for (const id of ["aaut", "arabuluculuk", "asgari", "bilirkisi", "faiz", "gecikme", "infaztarihleri"]) expect(idler).toContain(id);
  });
  it("no group has an empty page: a built calculator or a Yakında line", () => {
    for (const g of HESAP_GRUPLARI) expect(g.var.length + g.yakinda.length + HESAP_MODULLERI.filter((m) => m.grup === g.ad).length).toBeGreaterThan(0);
  });
  it("finds a calculator's card and field", () => {
    expect(hesapKarti("infaztarihleri")?.ad).toBe("Koşullu salıverilme tarihleri");
    expect(hesapGrubu("infaztarihleri")).toBe("Ceza");
  });
});

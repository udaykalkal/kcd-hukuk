import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { TABLO_GRUPLARI, tabloGrubu } from "./tabloGrubu";

describe("tabloGrubu", () => {
  it("every official table lands in a group, and the read-only ones in Tatiller", () => {
    for (const t of RESMI_TABLOLAR) {
      expect(TABLO_GRUPLARI).toContain(tabloGrubu(t.ad));
      expect(tabloGrubu(t.ad) === "Tatiller").toBe(t.salt === true);
    }
  });
  it("sorts by kind", () => {
    expect(tabloGrubu("tufe-yillik")).toBe("Faiz ve endeksler");
    expect(tabloGrubu("bilirkisi")).toBe("Ücret tarifeleri");
    expect(tabloGrubu("gecikme-zammi")).toBe("Vergi, harç ve SGK");
    expect(tabloGrubu("kidem-tavani")).toBe("Çalışma");
    expect(tabloGrubu("sinai-mulkiyet-ucretleri")).toBe("Diğer");
  });
  it("every group is used", () => {
    const kullanilan = new Set(RESMI_TABLOLAR.map((t) => tabloGrubu(t.ad)));
    expect([...kullanilan].sort()).toEqual([...TABLO_GRUPLARI].sort());
  });
});

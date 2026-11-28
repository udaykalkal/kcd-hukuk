import { describe, expect, it } from "vitest";
import { ASAMA_ADIMLARI, adlandirilanAsama, gecmisDurusmaVarMi, gercekAsama } from "./sorguAsama";

const dava = (durum: string, asama = "", gecmisDurusma = false) => gercekAsama("dava", { durum, asama, gecmisDurusma });

describe("gercekAsama: the stage the stepper shows", () => {
  it("every step it can answer is one of the kind's steps", () => {
    expect(ASAMA_ADIMLARI.dava).toEqual(["Dilekçeler", "Ön inceleme", "Tahkikat", "Karar", "Kanun yolu", "Kesinleşti"]);
    for (const [durum, asama] of [["Derdest", "C3 YAPILACAK"], ["Karara çıktı", ""], ["İstinaf", ""], ["Yargıtay", ""], ["Kapandı", "Kesinleşti"]] as const) {
      expect(ASAMA_ADIMLARI.dava).toContain(dava(durum, asama));
    }
  });

  it("a dava follows its status: Karara çıktı, İstinaf and Yargıtay, Kapandı", () => {
    expect(dava("Karara çıktı")).toBe("Karar");
    expect(dava("İstinaf")).toBe("Kanun yolu");
    expect(dava("Yargıtay")).toBe("Kanun yolu");
    // publish 1.22: a closed lawsuit is not "Kesinleşti" unless its stage text says so
    expect(dava("Kapandı")).toBe("");
    expect(gercekAsama("dava", { durum: "Kapandı", asama: "Kesinleşti", gecmisDurusma: true })).toBe("Kesinleşti");
  });

  it("an open dava is at Dilekçeler before a hearing and at Tahkikat after one; the raw office code never decides", () => {
    expect(dava("Derdest", "C3 YAPILACAK")).toBe("Dilekçeler");
    expect(dava("Derdest", "C3 YAPILACAK", true)).toBe("Tahkikat");
  });

  it("the office's own words name a step when they can", () => {
    expect(dava("Derdest", "Yargılama")).toBe("Tahkikat");
    expect(dava("Derdest", "Ön inceleme duruşması")).toBe("Ön inceleme");
    expect(dava("Derdest", "Hazırlık")).toBe("Dilekçeler");
    expect(dava("Derdest", "KANUN YOLU SÜRESİ")).toBe("Kanun yolu");
  });

  it("a dava with no status and no usable text says nothing", () => {
    expect(dava("", "")).toBe("");
  });

  it("a soruşturma maps the sheet's own stage words; any closed dosya is at its last step", () => {
    expect(gercekAsama("sorusturma", { durum: "Derdest", asama: "Şikayet / ihbar", gecmisDurusma: false })).toBe("Şikâyet");
    expect(gercekAsama("sorusturma", { durum: "Derdest", asama: "Bilirkişi / delil", gecmisDurusma: false })).toBe("Delil");
    expect(gercekAsama("sorusturma", { durum: "Derdest", asama: "İddianame", gecmisDurusma: false })).toBe("KYOK veya İddianame");
    expect(gercekAsama("sorusturma", { durum: "Kapandı", asama: "KYOK", gecmisDurusma: false })).toBe("Kapandı");
    expect(gercekAsama("icra", { durum: "Kapandı", asama: "", gecmisDurusma: false })).toBe("Kapandı");
    expect(gercekAsama("icra", { durum: "Derdest", asama: "Haciz", gecmisDurusma: false })).toBe("Haciz");
  });

  it("an icra with no words stays unknown", () => {
    expect(gercekAsama("icra", { durum: "Derdest", asama: "", gecmisDurusma: false })).toBe("");
  });
});

describe("gecmisDurusmaVarMi", () => {
  it("is true only for a hearing before the day", () => {
    expect(gecmisDurusmaVarMi([{ tarih: "20.11.2026" }], "2026-11-23")).toBe(true);
    expect(gecmisDurusmaVarMi([{ tarih: "23.11.2026" }, { tarih: "30.11.2026" }], "2026-11-23")).toBe(false);
    expect(gecmisDurusmaVarMi([], "2026-11-23")).toBe(false);
  });
});

describe("adlandirilanAsama", () => {
  it("maps the office's text to a step, and says nothing when the text names none or is empty", () => {
    expect(adlandirilanAsama("dava", { durum: "Derdest", asama: "TAHKİKAT" })).toBe("Tahkikat");
    expect(adlandirilanAsama("dava", { durum: "Derdest", asama: "C22 YAPILACAK" })).toBe("");
    expect(adlandirilanAsama("dava", { durum: "Derdest", asama: "11.04.2022 tarihinde …" })).toBe("");
    expect(adlandirilanAsama("dava", { durum: "Derdest", asama: "" })).toBe("");
    expect(adlandirilanAsama("dava", { durum: "Karara çıktı", asama: "" })).toBe("Karar");
  });
});

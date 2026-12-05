import { describe, expect, it } from "vitest";
import { alintiDogrula, kapsamSatiri, uygulamaDiliVar } from "./denet";

describe("kapsamSatiri", () => {
  it("lists a shortened document", () => {
    expect(
      kapsamSatiri({
        okunan: [{ ad: "Rapor.pdf" }, { ad: "Cevap.docx" }, { ad: "Ek.pdf", kisaltildi: true }],
        secilmeyen: 14,
        gizlenenTutar: 0,
      }),
    ).toBe("Okunan: 3 belge (siz seçtiniz) · Seçilmeyen: 14 · Kısaltıldı: Ek.pdf");
  });

  it("omits the selection note when nothing was read", () => {
    expect(kapsamSatiri({ okunan: [], secilmeyen: 5, gizlenenTutar: 0 })).toBe("Okunan: 0 belge · Seçilmeyen: 5");
  });

  it("counts an unreadable document apart from the ones that were read", () => {
    expect(
      kapsamSatiri({
        okunan: [{ ad: "Rapor.pdf" }, { ad: "Tarama.pdf", okunamadi: true }],
        secilmeyen: 0,
        gizlenenTutar: 0,
      }),
    ).toBe("Okunan: 1 belge (siz seçtiniz) · Seçilmeyen: 0 · Okunamadı: Tarama.pdf");
  });

  it("notes a hidden Gelir amount", () => {
    expect(kapsamSatiri({ okunan: [{ ad: "Rapor.pdf" }], secilmeyen: 2, gizlenenTutar: 3 })).toBe(
      "Okunan: 1 belge (siz seçtiniz) · Seçilmeyen: 2 · Belgede Gelir tutarı vardı; gizlendi",
    );
  });
});

describe("alintiDogrula", () => {
  it("folds case and repeated spaces", () => {
    expect(alintiDogrula("zararı 12.500 TL olarak tespit", "…Zararı  12.500 TL olarak tespit edilmiştir.")).toBe("dogrulandi");
  });

  it("rejects a quote the document does not contain", () => {
    expect(alintiDogrula("davalının kusuru", "davacının kusuru yoktur")).toBe("dogrulanamadi");
  });

  it("rejects a quote under 10 characters", () => {
    expect(alintiDogrula("kusur", "kusur")).toBe("dogrulanamadi");
    expect(alintiDogrula("", "herhangi")).toBe("dogrulanamadi");
  });

  it("folds Turkish capitals", () => {
    expect(alintiDogrula("ŞİRKETİN İŞYERİ", "şirketin işyeri kapandı")).toBe("dogrulandi");
  });
});

describe("uygulamaDiliVar", () => {
  it("finds no internal label in a client letter", () => {
    expect(uygulamaDiliVar("Sayın Müvekkil, duruşma 03.12.2026 günü.")).toEqual([]);
  });

  it("finds a case number", () => {
    expect(uygulamaDiliVar("D-0118 sayılı dosyanız için")).toEqual(["D-0118"]);
  });

  it("keeps the first occurrence of each label", () => {
    expect(uygulamaDiliVar("Tarih [DOLDURULACAK: tarih] ve D-0118, D-0118")).toEqual(["[DOLDURULACAK", "D-0118"]);
  });

  it("keeps labels in the order they appear", () => {
    expect(uygulamaDiliVar("Onay bekliyor: kayıt no E-0501-k2")).toEqual(["Onay bekliyor", "kayıt no", "E-0501-k2"]);
  });

  it("ignores a five-digit number", () => {
    expect(uygulamaDiliVar("D-01180")).toEqual([]);
  });
});

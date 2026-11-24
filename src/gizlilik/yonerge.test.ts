import { describe, expect, it } from "vitest";
import { ISLER } from "./hazirla";
import { gorevAdi, yonerge } from "./yonerge";

const HIC = { belgeVar: false, sablonVar: false, dosyaVar: false };

describe("yönerge: what every model is told", () => {
  it("always carries the general rules and the own-judgement fallback", () => {
    for (const is of [...ISLER, "bilinmeyen-is"]) {
      const y = yonerge(is, undefined, HIC);
      expect(y).toContain("Uydurma.");
      expect(y).toContain("Türkçe yaz.");
      expect(y).toContain("gizlendi");
      expect(y).toContain("hiçbir görev tanımı isteğe tam uymuyorsa");
      // every job, every model: full care, read everything, re-read and check the own text before answering
      expect(y).toContain("en yüksek özeni göster");
      expect(y).toContain("baştan sona oku");
      expect(y).toContain("yeniden oku ve tek tek denetle");
      expect(y).toContain("Kontrol edilecekler");
    }
  });

  it("with documents: facts only from them, with a source and an exact quote; without: says it is general knowledge", () => {
    const belgeli = yonerge("cevap", undefined, { ...HIC, belgeVar: true });
    expect(belgeli).toContain("yalnız sana verilen belgelerden");
    expect(belgeli).toContain("alıntıyla, aynen göster");
    expect(belgeli).not.toContain("Sana belge verilmedi");
    const belgesiz = yonerge("cevap", undefined, HIC);
    expect(belgesiz).toContain("Sana belge verilmedi");
    expect(belgesiz).not.toContain("alıntıyla, aynen göster");
  });

  it("writing with a template: keep its structure, fill from the dosya, leave unknowns visible", () => {
    const y = yonerge("yaz", undefined, { belgeVar: true, sablonVar: true, dosyaVar: true });
    expect(y).toContain("Şablonun düzenine sadık kal");
    expect(y).toContain("başka bir dosyaya ait ad, tarih, numara ve tutarı yeni metne taşıma");
    expect(y).toContain("Tamamlanacaklar");
    expect(y).toContain("Dosya bilgileri");
    expect(yonerge("yaz", undefined, HIC)).not.toContain("Şablonun düzenine sadık kal");
    expect(yonerge("yaz", undefined, HIC)).toContain("alışılmış düzeni kullan");
  });

  it("each job has its own directions, and each report kind its own outline", () => {
    expect(yonerge("duzenle", undefined, HIC)).toContain("Yalnız istenen yeri değiştir");
    expect(yonerge("eposta", undefined, HIC)).toContain("Sonuç vaat etme");
    expect(yonerge("eksik", undefined, HIC)).toContain("Eksik belgeler");
    expect(yonerge("takvim", undefined, HIC)).toContain("Süreyi sen hesaplama");
    expect(yonerge("rapor", "Kronoloji", HIC)).toContain("tarih sırasıyla");
    expect(yonerge("rapor", "Durum", HIC)).toContain("Bugünkü aşama");
    expect(yonerge("rapor", "Durum", HIC)).not.toContain("tarih sırasıyla");
  });

  it("never names the program and never uses a request heading in capitals", () => {
    for (const is of ISLER) {
      const y = yonerge(is, "Durum", { belgeVar: true, sablonVar: true, dosyaVar: true });
      for (const yasak of ["KCD", "KURALLAR", "DOSYA BİLGİLERİ", "OKUNACAK BELGELER", "SORU", "ŞABLON\n", "Claude", "aktarıcı"]) expect(y).not.toContain(yasak);
    }
  });

  it("names the job in plain words", () => {
    expect(gorevAdi("yaz")).toBe("Belge taslağı yaz");
    expect(gorevAdi("rapor", "Kronoloji")).toBe("Rapor yaz · Kronoloji");
    expect(gorevAdi("baska")).toBe("baska");
  });
});

import { describe, expect, it } from "vitest";
import { alanYaz, tara, type TaramaSatiri } from "./index";

const ekip = ["GCB", "KCD", "AYH"];

const satirlar: TaramaSatiri[] = [
  { tur: "muvekkil", kayitNo: "M-0001", alanlar: { ad: "NUMAN ÖZBEY", telefon: "0532 123 45 67", eposta: "Numan@Firma.com", sorumlu: "Gökçe Coşkuner Bayram" } },
  { tur: "muvekkil", kayitNo: "M-0002", alanlar: { ad: "Numan Özbey", telefon: "+90 532 123 45 67", sorumlu: "GCB" } },
  { tur: "muvekkil", kayitNo: "M-0003", alanlar: { ad: "1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL", sorumlu: "Ahmet Kaya" } },
  { tur: "muvekkil", kayitNo: "M-0004", alanlar: { ad: "MARBEL MERMER LİMİTED ŞİRKETİ", tur: "tüzel kişi", durum: "AKTİF" } },
  { tur: "dosya", kayitNo: "D-0001", dosyaTuru: "dava", alanlar: { merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", konu: "ALACAK (İŞÇİ İLE İŞVEREN İLİŞKİSİNDEN KAYNAKLANAN)", durum: "derdest", karsi: "KAÇMAZ GRUP" } },
  { tur: "dosya", kayitNo: "D-0002", dosyaTuru: "arabuluculuk", alanlar: { konu: "TİCARİ", merci: "" } },
  { tur: "durusma", kayitNo: "E-0001", alanlar: { mahkeme: "İstanbul 13. İş Mahkemesi", esas: "2025/385", davaci: "ALİ VELİ", not: "17/11/2026 09:25 duruşması (Drive incelemesi — kontrol edin)" } },
  { tur: "gorev", kayitNo: "G-0001", alanlar: { gorev: "cevap dilekçesi hazırla", sorumlu: "gcb", atayan: "KCD" } },
  { tur: "toplanti", kayitNo: "G-0002", alanlar: { gorev: "Müvekkil toplantısı", sorumlu: "AB" } },
  { tur: "not", kayitNo: "N-0001", alanlar: { not: "  görüşme  yapıldı ", kim: "Ayşe Yıldız Hanım" } },
  { tur: "sure", kayitNo: "S-0001", alanlar: { sorumlu: "AYH, kcd" } },
];

describe("tara", () => {
  const s = tara(satirlar, { ekip });

  it("lists every correction as old → new", () => {
    const k = (kayitNo: string, alan: string) => s.duzeltmeler.find((d) => d.kayitNo === kayitNo && d.alan === alan);
    expect(k("M-0001", "ad")).toMatchObject({ eski: "NUMAN ÖZBEY", yeni: "Numan Özbey" });
    expect(k("M-0001", "telefon")?.yeni).toBe("+90 532 123 45 67");
    expect(k("M-0001", "eposta")?.yeni).toBe("numan@firma.com");
    expect(k("M-0001", "sorumlu")?.yeni).toBe("GCB");
    expect(k("M-0004", "ad")?.yeni).toBe("Marbel Mermer Ltd. Şti.");
    expect(k("M-0004", "tur")?.yeni).toBe("Tüzel kişi");
    expect(k("M-0004", "durum")?.yeni).toBe("Aktif");
    expect(k("D-0001", "merci")?.yeni).toBe("İstanbul 23. İş Mahkemesi");
    expect(k("D-0001", "esas")?.yeni).toBe("2025/385");
    expect(k("D-0001", "konu")?.yeni).toBe("Alacak (işçi ile işveren ilişkisinden kaynaklanan)");
    expect(k("D-0001", "durum")?.yeni).toBe("Derdest");
    expect(k("D-0001", "karsi")?.yeni).toBe("Kaçmaz Grup");
    expect(k("E-0001", "davaci")?.yeni).toBe("Ali Veli");
    expect(k("G-0001", "gorev")?.yeni).toBe("Cevap dilekçesi hazırla");
    expect(k("G-0001", "sorumlu")?.yeni).toBe("GCB");
    expect(k("N-0001", "not")?.yeni).toBe("Görüşme yapıldı");
    expect(k("N-0001", "kim")?.yeni).toBe("AYH");
    expect(k("S-0001", "sorumlu")?.yeni).toBe("AYH, KCD");
  });

  it("leaves what is already right alone", () => {
    expect(s.duzeltmeler.some((d) => d.kayitNo === "M-0002")).toBe(false);
    expect(s.duzeltmeler.some((d) => d.kayitNo === "E-0001" && d.alan === "mahkeme")).toBe(false);
    // a mediation dosya's konu is a list value: no rule
    expect(s.duzeltmeler.some((d) => d.kayitNo === "D-0002")).toBe(false);
  });

  it("asks nobody: what the rules cannot make certain is kept as typed and counted", () => {
    const b = (kayitNo: string, alan: string) => s.birakilanlar.find((x) => x.kayitNo === kayitNo && x.alan === alan);
    expect(s.sorular).toEqual([]);
    expect(b("M-0003", "sorumlu")).toMatchObject({ deger: "Ahmet Kaya", birakildi: "ekipDisi" });
    expect(b("E-0001", "not")).toMatchObject({ birakildi: "kaynakNotu" });
    expect(s.duzeltmeler.find((d) => d.kayitNo === "M-0003" && d.alan === "ad")?.yeni).toBe("Serhat Ateşcidir; Orhan Certel");
  });

  it("counts per kind and per field", () => {
    expect(s.turSayisi.muvekkil).toBe(s.duzeltmeler.filter((d) => d.tur === "muvekkil").length);
    expect(s.turSayisi.dosya).toBe(5);
    expect(s.alanSayisi["muvekkil.ad"]).toBe(3);
    expect(s.satirSayisi.muvekkil).toBe(4);
    expect(s.satirSayisi.toplanti).toBe(1);
  });

  it("is idempotent: the corrected rows give nothing more", () => {
    const duzgun = satirlar.map((r) => ({ ...r, alanlar: { ...r.alanlar, ...Object.fromEntries(s.duzeltmeler.filter((d) => d.kayitNo === r.kayitNo).map((d) => [d.alan, d.yeni])) } }));
    expect(tara(duzgun, { ekip }).duzeltmeler).toEqual([]);
  });

  it("reads only: the rows given are not touched", () => {
    expect(satirlar[0]?.alanlar.ad).toBe("NUMAN ÖZBEY");
  });
});

describe("alanYaz", () => {
  it("answers null for a field without a rule", () => {
    expect(alanYaz("dosya", "drive", "x", { ekip })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import type { KagitDosya } from "./kagit";
import { sablonTuru, SABLON_TURLERI, sablondanTaslakIcerigi, acikParcalar } from "./sablonBelge";
import { sablonaUygunMu } from "./sablonUyum";

const DOSYA: KagitDosya = { tur: "dava", kayitNo: "D-0001", merci: "İstanbul 5. Asliye Ticaret Mahkemesi", esas: "2026/41", konu: "Kira tespiti", muvekkil: "Kurgu Ltd", sifat: "Davacı", karsi: "Örnek A.Ş.", sorumlu: "Av. Ayşe" };

describe("sablonTuru", () => {
  it("knows Word, Google Docs, UDF and text files; anything else is not a template", () => {
    expect(sablonTuru("Cevap.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe("docx");
    expect(sablonTuru("Cevap", "application/vnd.google-apps.document")).toBe("gdoc");
    expect(sablonTuru("Ihtar.UDF", "application/octet-stream")).toBe("udf");
    expect(sablonTuru("not.txt", "text/plain")).toBe("txt");
    expect(sablonTuru("kimlik.pdf", "application/pdf")).toBeNull();
    expect(sablonTuru("tablo.xlsx", "")).toBeNull();
    expect(SABLON_TURLERI.docx).toBe("Word");
  });
});

describe("acikParcalar", () => {
  it("finds every convention, case-insensitive, in reading order", () => {
    const m = "[DOLDURULACAK: Müvekkil] ve [doldurulacak: konu] {{Esas No}} <<tarih>> «mahkeme» [vekil] a....... b____ c…… [1] [x]";
    expect(acikParcalar(m).map((p) => p.etiket)).toEqual(["Müvekkil", "konu", "Esas No", "tarih", "mahkeme", "vekil", "boşluk", "boşluk", "boşluk"]);
  });
  it("ignores short dots and one-letter brackets", () => {
    expect(acikParcalar("Bekleyin.. [a] [12] sonra… bitti")).toEqual([]);
  });
});

describe("sablondanTaslakIcerigi", () => {
  const METIN = ["{{Mahkeme}}", "DAVACI: [müvekkil]", "DAVALI: <<Karşı Taraf>>", "ESAS NO: «esas no»", "KONU: [konu]", "1- Taraflar arasında sözleşme vardır.", "Tarih: {{bugün}}", "Not: [Kıymetli Madde]", "Av. [vekil]"].join("\n");

  it("fills the names it knows from the dosya without a model and leaves the others marked", () => {
    const r = sablondanTaslakIcerigi(METIN, DOSYA, "2026-11-26");
    const t = r.paragraflar.map((p) => p.metin);
    expect(t[0]).toBe("İstanbul 5. Asliye Ticaret Mahkemesi");
    expect(t[1]).toBe("DAVACI: Kurgu Ltd.");
    expect(t[2]).toBe("DAVALI: Örnek A.Ş.");
    expect(t[3]).toBe("ESAS NO: 2026/41 E.");
    expect(t[4]).toBe("KONU: Kira tespiti");
    expect(t[6]).toBe("Tarih: 26.11.2026");
    expect(t[7]).toBe("Not: [DOLDURULACAK: Kıymetli Madde]");
    expect(t[8]).toBe("Av. Av. Ayşe");
    expect(r.acik).toEqual(["Kıymetli Madde"]);
    expect(r.doldurulan).toEqual(expect.arrayContaining(["müvekkil", "konu"]));
  });

  it("a known name with no fact stays marked, never invented", () => {
    const r = sablondanTaslakIcerigi("DAVACI: [müvekkil]", { ...DOSYA, muvekkil: "" }, "2026-11-26");
    expect(r.paragraflar[0]?.metin).toBe("DAVACI: [DOLDURULACAK: müvekkil]");
  });

  it("the pattern keeps the fixed text and marks every open part, so the check passes on the draft as made", () => {
    const r = sablondanTaslakIcerigi(METIN, DOSYA, "2026-11-26");
    expect(r.kalip[1]?.metin).toBe("DAVACI: [DOLDURULACAK: müvekkil]");
    expect(r.kalip[5]?.metin).toBe("1- Taraflar arasında sözleşme vardır.");
    expect(r.kalip.map((k) => k.id)).toEqual(r.paragraflar.map((p) => p.id));
    expect(sablonaUygunMu(r.kalip, r.paragraflar).uygun).toBe(true);
  });

  it("changed fixed text is caught by the check (the template's wording is kept 100 %)", () => {
    const r = sablondanTaslakIcerigi(METIN, DOSYA, "2026-11-26");
    const bozuk = r.paragraflar.map((p) => (p.metin.startsWith("1-") ? { ...p, metin: "1- Başka bir cümle." } : p));
    expect(sablonaUygunMu(r.kalip, bozuk).uygun).toBe(false);
  });

  it("drops blank lines and gives a heading, numbered items and the signature their editor roles", () => {
    const r = sablondanTaslakIcerigi("ASLİYE HUKUK MAHKEMESİ'NE\n\n1- Birinci madde.\n\nSaygılarımla,\nAv. Ali Veli", DOSYA, "2026-11-26");
    expect(r.paragraflar.map((p) => p.rol)).toEqual(["baslik", "madde", "imza", "imza"]);
  });

  it("an empty template gives one empty body paragraph", () => {
    expect(sablondanTaslakIcerigi("  \n ", DOSYA, "2026-11-26").paragraflar).toHaveLength(1);
  });
});

import { describe, expect, it } from "vitest";
import type { Kurus } from "../cekirdek/para";
import { temizMi } from "../cekirdek/temiz";
import { belgeButcesi, hazirla, type Istek, type IstekDosya } from "./hazirla";

const k = (n: number) => n as Kurus;

const DOSYA: IstekDosya = {
  kayitNo: "D-0118",
  muvekkil: "Kurgu Ltd",
  tur: "dava",
  karsi: "Deneme Ltd",
  mahkeme: "İst. 3. Asliye Hukuk",
  esas: "2026/41",
  durum: "Derdest",
  sureler: [{ baslik: "Cevap", tarih: "2026-12-02" }],
  durusmalar: [{ tarih: "2026-12-03", saat: "14:00" }],
};

function istek(parca: Partial<Istek> = {}): Istek {
  return {
    is: "cevap",
    soru: "Özetle",
    belgeler: [],
    gizlenecekTutarlar: [],
    simdi: "23.11.2026 10:00",
    kim: "AY",
    ...parca,
  };
}

function govde(parca: Partial<Istek> = {}) {
  const sonuc = hazirla(istek(parca));
  expect(sonuc.ok).toBe(true);
  if (!sonuc.ok) throw new Error(sonuc.kod);
  return sonuc.deger;
}

describe("hazirla", () => {
  it("H1 masks the Gelir amount and keeps the case name", () => {
    const deger = govde({
      soru: "Bilirkişi raporu ne diyor?",
      dosya: DOSYA,
      belgeler: [{ id: "d1", ad: "Rapor.pdf", metin: "Bilirkişi 12.500,50 TL zarar buldu.", isaretli: true }],
      gizlenecekTutarlar: [k(1250050)],
    });
    expect(temizMi(deger.govde.istem)).toBe(true);
    expect(deger.govde.istem).toContain("Kurgu Ltd");
    expect(deger.govde.istem).toContain("Rapor.pdf [d1]");
    expect(deger.govde.istem).toContain("[Gelir tutarı gizlendi] TL zarar buldu");
    expect(deger.govde.istem).not.toContain("12.500,50");
    expect(deger.govde.belgeler).toEqual([{ id: "d1", ad: "Rapor.pdf" }]);
    expect(deger.iz).toBe("23.11.2026 10:00 · AY · cevap · 1 belge · 11 haneli no gizlendi: 0 · Gelir tutarı gizlendi: 1");
    const istem = deger.govde.istem as string;
    const sira = ["GÖREV", "KURALLAR", "DOSYA BİLGİLERİ", "OKUNACAK BELGELER", "SORU"].map((b) => istem.indexOf(b));
    expect(sira.every((n, i) => n > (sira[i - 1] ?? -1))).toBe(true);
  });

  it("H2 refuses an unticked document", () => {
    const sonuc = hazirla(istek({ belgeler: [{ id: "d1", ad: "Rapor.pdf", metin: "metin", isaretli: false }] }));
    expect(sonuc).toEqual({ ok: false, kod: "belge_secilmedi", p: { ad: "Rapor.pdf" } });
  });

  it("H3 masks one standalone 11-digit run", () => {
    const deger = govde({
      belgeler: [{ id: "d1", ad: "Vekalet.pdf", metin: "Vekil 12345678901 imza, no 1234567890, 123456789012", isaretli: true }],
    });
    expect(deger.govde.istem.match(/\[11 haneli no gizlendi\]/g)).toHaveLength(1);
    expect(deger.govde.istem).toContain("1234567890");
    expect(deger.govde.istem).toContain("123456789012");
    expect(deger.iz).toContain("11 haneli no gizlendi: 1");
  });

  it("H4 refuses a blank question", () => {
    expect(hazirla(istek({ soru: "  " }))).toMatchObject({ ok: false, kod: "soru_bos" });
  });

  it("H5 leaves an amount in the question", () => {
    const deger = govde({ soru: "50.000 TL'lik talep ne olur?", gizlenecekTutarlar: [k(5_000_000)] });
    expect(deger.govde.istem).toContain("50.000 TL'lik");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 0");
  });

  it("H6 reads only the whitelist of case facts", () => {
    const dosya = { ...DOSYA, vekaletUcreti: 500000, vergiNo: "1234567890" };
    const deger = govde({ soru: "Özetle", dosya });
    expect(deger.govde.istem).not.toContain("vekaletUcreti");
    expect(deger.govde.istem).not.toContain("500000");
    expect(deger.govde.istem).not.toContain("vergiNo");
    expect(deger.govde.istem).not.toContain("1234567890");
  });

  it("H7 emsal is a job of its own: its rules ask for the one answer form and word-for-word passages", () => {
    const h = hazirla(istek({ is: "emsal" }));
    expect(h.ok).toBe(true);
    const metin = h.ok ? String(h.deger.govde.istem) : "";
    expect(metin).toContain("Emsal karar araştırması");
    expect(metin).toContain("harfi harfine kopyala");
  });

  it("H8 masks only amounts it was given", () => {
    const deger = govde({ belgeler: [{ id: "d1", ad: "Ucret.pdf", metin: "ücret 500,00 TL", isaretli: true }] });
    expect(deger.govde.istem).toContain("ücret 500,00 TL");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 0");
  });

  it("H9 masks the long spellings and leaves a shorter neighbour", () => {
    const deger = govde({
      belgeler: [{ id: "d1", ad: "Rapor.pdf", metin: "12500,50 ve 12500.50 ve 12.500", isaretli: true }],
      gizlenecekTutarlar: [k(1250050)],
    });
    expect(deger.govde.istem).toContain("[Gelir tutarı gizlendi] ve [Gelir tutarı gizlendi] ve 12.500");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 2");
  });

  it("H10 masks an 11-digit number in the office instruction", () => {
    const deger = govde({ talimat: "Kimlik 12345678901 yazma" });
    expect(deger.govde.istem).toContain("Kimlik [11 haneli no gizlendi] yazma");
  });

  it("H11 says when no document was ticked", () => {
    const deger = govde({ belgeler: [] });
    expect(deger.govde.istem).toContain("OKUNACAK BELGELER: yok (yalnız dosya bilgileri).");
    expect(deger.iz).toContain("· 0 belge ·");
  });

  it("H12 does not mask an amount glued to a digit", () => {
    const deger = govde({
      belgeler: [{ id: "d1", ad: "Rapor.pdf", metin: "x112500,50", isaretli: true }],
      gizlenecekTutarlar: [k(1250050)],
    });
    expect(deger.govde.istem).toContain("x112500,50");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 0");
  });

  it("H13 refuses an unknown job", () => {
    expect(hazirla(istek({ is: "sil" }))).toMatchObject({ ok: false, kod: "is_gecersiz" });
  });

  it("masks a whole-lira amount written with a zero kuruş part", () => {
    const deger = govde({
      belgeler: [{
        id: "d1",
        ad: "Tutar.pdf",
        metin: "50.000,00 ve 50000.00 ve 50000,00 ve 12.500,00 ve 12.500 ve 1.000,00",
        isaretli: true,
      }],
      gizlenecekTutarlar: [k(5_000_000), k(1_250_000), k(100_000)],
    });
    expect(deger.govde.istem).not.toContain("50.000");
    expect(deger.govde.istem).not.toContain("50000");
    expect(deger.govde.istem).not.toContain("12.500");
    expect(deger.govde.istem).not.toContain("1.000");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 6");
  });

  it("masks an 11-digit run and a Gelir spelling in a document title", () => {
    const kimlik = govde({
      belgeler: [{ id: "d1", ad: "Vekil 12345678901.pdf", metin: "gövde", isaretli: true }],
    });
    expect(kimlik.govde.istem).not.toContain("12345678901");
    expect(kimlik.govde.istem).toContain("[11 haneli no gizlendi]");
    expect(kimlik.govde.belgeler[0]?.ad).not.toContain("12345678901");
    expect(kimlik.iz).toContain("11 haneli no gizlendi: 1");

    const tutar = govde({
      belgeler: [{ id: "d1", ad: "Tutar 12.500,00.pdf", metin: "gövde", isaretli: true }],
      gizlenecekTutarlar: [k(1_250_000)],
    });
    expect(tutar.govde.istem).not.toContain("12.500");
    expect(tutar.govde.istem).toContain("[Gelir tutarı gizlendi]");
    expect(tutar.iz).toContain("Gelir tutarı gizlendi: 1");
  });

  it("masks a document amount and still leaves the same spelling in the question", () => {
    const deger = govde({
      soru: "50.000 TL'lik talep ne olur?",
      belgeler: [{ id: "d1", ad: "Talep.pdf", metin: "talep 50.000 TL ve 50000", isaretli: true }],
      gizlenecekTutarlar: [k(5_000_000)],
    });
    expect(deger.govde.istem).toContain("talep [Gelir tutarı gizlendi] TL ve [Gelir tutarı gizlendi]");
    expect(deger.govde.istem).toContain("SORU\n50.000 TL'lik talep ne olur?");
    expect(deger.iz).toContain("Gelir tutarı gizlendi: 2");
  });
});

describe("belgeButcesi", () => {
  const metin = (n: number) => "a".repeat(n);

  it("uses the expanded budget for three medium documents", () => {
    const sonuc = belgeButcesi([
      { id: "a", metin: metin(30_000) },
      { id: "b", metin: metin(30_000) },
      { id: "c", metin: metin(60_000) },
    ]);
    expect(sonuc.atlanan).toEqual([]);
    expect(sonuc.alinan.map((b) => [b.id, b.metin.length, b.kisaltildi])).toEqual([
      ["a", 30_000, false],
      ["b", 30_000, false],
      ["c", 60_000, false],
    ]);
  });

  it("skips the rest when fewer than 501 characters remain", () => {
    const sonuc = belgeButcesi(
      [
        { id: "a", metin: metin(10_000) },
        { id: "b", metin: metin(10_000) },
        { id: "c", metin: metin(10_000) },
      ],
      20_400,
    );
    expect(sonuc.atlanan).toEqual(["c"]);
    expect(sonuc.alinan.map((b) => b.kisaltildi)).toEqual([false, false]);
  });

  it("gives the remainder to the next document when the remainder still fits", () => {
    const sonuc = belgeButcesi(
      [
        { id: "a", metin: metin(30_000) },
        { id: "b", metin: metin(10_000) },
      ],
      30_000,
      25_000,
    );
    expect(sonuc.alinan.map((b) => [b.metin.length, b.kisaltildi])).toEqual([
      [25_000, true],
      [5_000, true],
    ]);
    expect(sonuc.atlanan).toEqual([]);
  });

  it("returns empty lists for no documents", () => {
    expect(belgeButcesi([])).toEqual({ alinan: [], atlanan: [] });
  });
});

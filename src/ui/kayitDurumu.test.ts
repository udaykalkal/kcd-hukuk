import { describe, expect, it } from "vitest";
import { hataMetni } from "../cekirdek/hata";
import { ekranKaydi, kayitSatiri, type DriveOkuma, type KayitOlgu } from "./kayitDurumu";

const ESLESEN: DriveOkuma = {
  klasorde: true,
  eslesir: true,
  yeni: true,
  ad: "BK-0001.pdf",
  kayitNo: "BK-0001",
  revizyonAyni: false,
};

function satir(olgu: KayitOlgu): string {
  return kayitSatiri(olgu);
}

describe("kayıt durumu", () => {
  it("says a disabled write and a pure preview were not saved", () => {
    expect(satir({ tur: "kapali" })).toBe("Kaydedilmedi. Yazma kapalı.");
    expect(satir({ tur: "onizleme" })).toBe("Kaydedilmedi. Yazılmadı.");
    expect(satir({ tur: "kapali" })).not.toBe("Kaydedildi.");
    expect(satir({ tur: "onizleme" })).not.toBe("Kaydedildi.");
  });

  it("keeps a chosen folder unsaved until a read-back matches", () => {
    expect(satir({ tur: "secildi" })).toBe("Kaydedilmedi. Klasör seçildi; dosya okunmadı.");
    expect(satir({ tur: "drive", yer: "kcd", okuma: null })).toBe("Kaydedilmedi. Klasör seçildi; dosya okunmadı.");
    expect(ekranKaydi("fld-1")).toEqual({ tur: "secildi" });
    expect(satir(ekranKaydi("fld-1"))).toBe("Kaydedilmedi. Klasör seçildi; dosya okunmadı.");
    expect(satir(ekranKaydi("1O28PZQTGbDKwm_mi16WGuscpx9P7owEh"))).not.toBe("Kaydedildi.");
    expect(satir(ekranKaydi(""))).toBe("Kaydedilmedi. Yazma kapalı.");
  });

  it("refuses a folder outside KCD or inside AYH without claiming a save", () => {
    const eslesenAmaRed = { tur: "drive", okuma: ESLESEN } as const;
    expect(satir({ ...eslesenAmaRed, yer: "kcd_disi" })).toBe("Kaydedilmedi. Klasör KCD dışında.");
    expect(satir({ ...eslesenAmaRed, yer: "ayh" })).toBe("Kaydedilmedi. AYH klasörüne yazılmaz.");
    expect(satir({ tur: "klasorRed", yer: "kcd_disi" })).toBe("Kaydedilmedi. Klasör KCD dışında.");
    expect(satir({ tur: "klasorRed", yer: "ayh" })).toBe("Kaydedilmedi. AYH klasörüne yazılmaz.");
  });

  it("treats a revision mismatch, a bad read-back, and a folder-id cell as not saved", () => {
    expect(satir({ tur: "revizyon" })).toBe("Kaydedilmedi. Revizyon uyuşmuyor.");
    expect(satir({ tur: "okumaUyusmaz" })).toBe("Kaydedilmedi. Okuma uyuşmuyor.");
    expect(satir({ tur: "hucreKlasor" })).toBe("Kaydedilmedi. Klasör kimliği belgeyi kaydetmez.");
    expect(satir({ tur: "cakisma" })).toBe(`Kaydedilmedi. ${hataMetni("cakisma")}`);
    expect(satir({ tur: "sayfa", eslesir: false })).toBe("Kaydedilmedi. Okuma uyuşmuyor.");
    expect(satir({
      tur: "drive",
      yer: "kcd",
      okuma: { ...ESLESEN, yeni: false, revizyonAyni: false },
    })).toBe("Kaydedilmedi. Revizyon uyuşmuyor.");
    expect(satir({
      tur: "drive",
      yer: "kcd",
      okuma: { ...ESLESEN, eslesir: false },
    })).toBe("Kaydedilmedi. Okuma uyuşmuyor.");
    expect(satir({
      tur: "drive",
      yer: "kcd",
      okuma: { ...ESLESEN, klasorde: false },
    })).toBe("Kaydedilmedi. Dosya seçilen klasörde yok.");
    expect(satir({
      tur: "drive",
      yer: "kcd",
      okuma: { ...ESLESEN, ad: "taslak.pdf" },
    })).toBe("Kaydedilmedi. Dosya adı kayıt no taşımıyor.");
  });

  it("allows Kaydedildi only from a matched sheet or Drive read-back", () => {
    const yasak: KayitOlgu[] = [
      { tur: "kapali" },
      { tur: "onizleme" },
      { tur: "cakisma" },
      { tur: "secildi" },
      { tur: "klasorRed", yer: "kcd_disi" },
      { tur: "klasorRed", yer: "ayh" },
      { tur: "revizyon" },
      { tur: "okumaUyusmaz" },
      { tur: "hucreKlasor" },
      { tur: "sayfa", eslesir: false },
      { tur: "drive", yer: "kcd", okuma: null },
      { tur: "drive", yer: "kcd_disi", okuma: null },
      { tur: "drive", yer: "ayh", okuma: null },
      { tur: "drive", yer: "kcd_disi", okuma: ESLESEN },
      { tur: "drive", yer: "ayh", okuma: ESLESEN },
      { tur: "drive", yer: "kcd", okuma: { ...ESLESEN, klasorde: false } },
      { tur: "drive", yer: "kcd", okuma: { ...ESLESEN, eslesir: false } },
      { tur: "drive", yer: "kcd", okuma: { ...ESLESEN, ad: "taslak.pdf" } },
      { tur: "drive", yer: "kcd", okuma: { ...ESLESEN, kayitNo: "" } },
      { tur: "drive", yer: "kcd", okuma: { ...ESLESEN, yeni: false, revizyonAyni: false } },
      ekranKaydi(""),
      ekranKaydi("fld-1"),
    ];
    for (const olgu of yasak) expect(satir(olgu)).not.toBe("Kaydedildi.");

    expect(satir({ tur: "sayfa", eslesir: true })).toBe("Kaydedildi.");
    expect(satir({ tur: "drive", yer: "kcd", okuma: ESLESEN })).toBe("Kaydedildi.");
    expect(satir({
      tur: "drive",
      yer: "kcd",
      okuma: { ...ESLESEN, yeni: false, revizyonAyni: true, ad: "BK-0001-v2.pdf" },
    })).toBe("Kaydedildi.");
  });
});

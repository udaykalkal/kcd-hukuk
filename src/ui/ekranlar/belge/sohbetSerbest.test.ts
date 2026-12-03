import { beforeEach, describe, expect, it } from "vitest";
import { dosyaEtkinAnahtar, dosyaGecmisi, dosyaMesajiEkle, dosyaSohbetiniSec, dosyaYeniKonusma, mesajEkle, sohbetCalisiyor, sohbetDeposu, sohbetOku, sohbetOzetleri } from "./sohbetDurum";

beforeEach(() => { sohbetDeposu.temizle(); });
const T = 1_700_000_000_000;

describe("2.22.1: conversations of the Asistan page (no file) are kept, listed and can be started anew", () => {
  it("'Yeni konuşma' keeps the conversation it leaves, starts an empty one and lists the old one", () => {
    mesajEkle("ben", "Kira artış oranı nedir", T);
    mesajEkle("model", "Şu kadardır", T + 1);
    const eski = dosyaEtkinAnahtar("");
    dosyaYeniKonusma("");
    expect(sohbetOku()).toEqual([]);
    expect(dosyaEtkinAnahtar("")).not.toBe(eski);
    const liste = sohbetOzetleri();
    expect(liste.map((s) => [s.anahtar, s.kayitNo, s.ilkSoru, s.mesajSayisi])).toEqual([[eski, "", "Kira artış oranı nedir", 2]]);
    // reopening it brings the messages back and keeps the empty one out of the list
    dosyaSohbetiniSec("", eski);
    expect(sohbetOku().map((m) => m.metin)).toEqual(["Kira artış oranı nedir", "Şu kadardır"]);
  });

  it("an empty current conversation is reused: pressing it twice piles nothing up", () => {
    mesajEkle("ben", "Soru", T);
    dosyaYeniKonusma("");
    const a = dosyaEtkinAnahtar("");
    dosyaYeniKonusma("");
    expect(dosyaEtkinAnahtar("")).toBe(a);
    expect(dosyaGecmisi("").length).toBe(1);
  });

  it("a conversation still running keeps its key, its answer lands in it, and it is listed first", () => {
    mesajEkle("ben", "Uzun soru", T);
    const calisan = dosyaEtkinAnahtar("");
    sohbetCalisiyor(calisan, true);
    dosyaYeniKonusma("");
    mesajEkle("ben", "Yeni soru", T + 99_000);
    dosyaYeniKonusma("");
    dosyaMesajiEkle("", { kim: "model", metin: "Geç gelen cevap", at: T + 5 }, calisan);
    const l = sohbetOzetleri();
    expect(l[0]).toMatchObject({ anahtar: calisan, ilkSoru: "Uzun soru", calisiyor: true, mesajSayisi: 2 });
    expect(l[1]).toMatchObject({ ilkSoru: "Yeni soru", calisiyor: false });
    sohbetCalisiyor(calisan, false);
    expect(sohbetOzetleri()[0]?.ilkSoru).toBe("Yeni soru");
  });

  it("a file's conversations are not mixed with the page's: each has its own list", () => {
    mesajEkle("ben", "Serbest soru", T);
    dosyaMesajiEkle("D-1", { kim: "ben", metin: "Dosya sorusu", at: T + 1 });
    dosyaYeniKonusma("D-1");
    dosyaYeniKonusma("");
    expect(dosyaGecmisi("").map((s) => s.ilkSoru)).toEqual(["Serbest soru"]);
    expect(dosyaGecmisi("D-1").map((s) => s.ilkSoru)).toEqual(["Dosya sorusu"]);
    expect(sohbetOzetleri().map((s) => s.kayitNo).sort()).toEqual(["", "D-1"]);
  });
});

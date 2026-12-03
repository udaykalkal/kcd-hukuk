import { beforeEach, describe, expect, it } from "vitest";
import { dosyaEtkinAnahtar, dosyaMesajiEkle, dosyaYeniKonusma, mesajEkle, sohbetAdlandir, sohbetCalisiyor, sohbetDeposu, sohbetKaldir, sohbetOku, sohbetOzetleri, tumSohbetleriKaldir } from "./sohbetDurum";

beforeEach(() => { sohbetDeposu.temizle(); });
const T = 1_700_000_000_000;

/** 2.22.2 item 5: old chats of this device (browser memory and its encrypted copy) can be removed; a Drive file is never touched. */
describe("2.22.2: removing old conversations from this device", () => {
  it("removes one conversation and leaves the others", () => {
    mesajEkle("ben", "Birinci", T);
    const bir = dosyaEtkinAnahtar("");
    dosyaYeniKonusma("");
    mesajEkle("ben", "İkinci", T + 10);
    expect(sohbetOzetleri().map((s) => s.ilkSoru)).toEqual(["İkinci", "Birinci"]);
    sohbetKaldir(bir);
    expect(sohbetOzetleri().map((s) => s.ilkSoru)).toEqual(["İkinci"]);
  });

  it("removing the open conversation of the page leaves an empty one open", () => {
    mesajEkle("ben", "Soru", T);
    sohbetKaldir(dosyaEtkinAnahtar(""));
    expect(sohbetOku()).toEqual([]);
    expect(sohbetOzetleri()).toEqual([]);
  });

  it("'Tümünü sil' removes every conversation that is not running; a running one stays until its answer is in", () => {
    mesajEkle("ben", "Birinci", T);
    dosyaYeniKonusma("");
    mesajEkle("ben", "Sürüyor", T + 10);
    const calisan = dosyaEtkinAnahtar("");
    sohbetCalisiyor(calisan, true);
    dosyaYeniKonusma("");
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "Dosyalı", at: T + 20 });
    expect(tumSohbetleriKaldir()).toBe(2);
    expect(sohbetOzetleri().map((s) => s.ilkSoru)).toEqual(["Sürüyor"]);
  });

  it("a conversation can be renamed; the name is what the list shows, an empty name gives the first question back", () => {
    mesajEkle("ben", "whats the temperature", T);
    const a = dosyaEtkinAnahtar("");
    sohbetAdlandir(a, "Hava durumu");
    expect(sohbetOzetleri()[0]).toMatchObject({ ad: "Hava durumu", ilkSoru: "whats the temperature" });
    sohbetAdlandir(a, "  ");
    expect(sohbetOzetleri()[0]?.ad).toBeUndefined();
  });
});

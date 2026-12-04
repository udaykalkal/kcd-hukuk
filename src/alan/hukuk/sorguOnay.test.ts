import { describe, expect, it } from "vitest";
import { belgeKontrolu } from "../belge/belgeKontrolu";
import { baglam } from "../dosya/sahteDepo";
import { BELGE_NOTLARI, belgeNotlariSec } from "./belgeNotlari";
import { KONTROL_KURALLARI } from "./kontrolKurallari";
import { denetimKurallari, onayliBelgeNotlari, onayliBelgeNotlariSec, onayliKontrolKurallari } from "./sorguOnay";

const onayli = (harita: Record<string, unknown>) => baglam({ ayar: [{ anahtar: "hukukiSatirOnayi", deger: JSON.stringify(harita) }] }).depo;
const YES = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" };
const METIN = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";
const kontrol = (kurallar: readonly unknown[]) => belgeKontrolu(METIN, { kaynaklar: [{ ad: "soru", metin: METIN }], kurallar: kurallar as typeof KONTROL_KURALLARI });

describe("20-K-14: the legal rows with the lawyers' confirmations", () => {
  it("with no stored confirmation the rows are today's, content for content", () => {
    const depo = baglam({}).depo;
    expect(onayliKontrolKurallari(depo)).toEqual(KONTROL_KURALLARI);
    expect(onayliBelgeNotlari(depo)).toEqual(BELGE_NOTLARI);
    expect(onayliBelgeNotlariSec(depo, "kefalet sözleşmesi", "")).toEqual(belgeNotlariSec("kefalet sözleşmesi", ""));
  });

  it("a confirmed row loses its waiting words, and the finding that rests on it becomes an error", () => {
    const once = kontrol(onayliKontrolKurallari(baglam({}).depo)).bulgular.filter((b) => b.metin.includes("6100"));
    expect(once.length).toBeGreaterThan(0);
    expect(once.every((b) => b.seviye === "uyari" && b.aciklama.includes("avukat onayı bekliyor"))).toBe(true);
    const kurallar = onayliKontrolKurallari(onayli({ A1: YES }));
    expect(kurallar[0]?.avukatOnayi).toBe("evet, AY, 03.12.2026");
    const sonra = kontrol(kurallar).bulgular.filter((b) => b.metin.includes("6100"));
    expect(sonra.length).toBe(once.length);
    expect(sonra.every((b) => b.seviye === "hata" && !b.aciklama.includes("avukat onayı bekliyor"))).toBe(true);
  });

  it("a confirmed drafting note is no longer marked as to be checked", () => {
    const soru = "kefalet sözleşmesi hazırla";
    expect(onayliBelgeNotlariSec(baglam({}).depo, soru, "").some((s) => s.includes("(doğrulanacak)"))).toBe(true);
    const sonra = onayliBelgeNotlariSec(onayli({ B1: YES }), soru, "");
    expect(sonra.find((s) => s.startsWith("Kefalet"))).not.toContain("(doğrulanacak)");
  });

  it("a confirmation of an id that no longer exists is ignored", () => {
    const depo = onayli({ A99: YES, B99: YES });
    expect(onayliKontrolKurallari(depo)).toEqual(KONTROL_KURALLARI);
    expect(onayliBelgeNotlari(depo)).toEqual(BELGE_NOTLARI);
  });

  it("the frozen rows themselves are never changed", () => {
    onayliKontrolKurallari(onayli({ A1: YES }));
    expect(KONTROL_KURALLARI[0].avukatOnayi).toBeNull();
  });
});

describe("2.24: a lawyer's yes on the counsel word (B9) reaches the paper check", () => {
  const kagit = "SANIK: Kurgu Kişi\n\nVEKİLİ: Av. Deneme";
  const seviye = (harita: Record<string, unknown> | null) =>
    belgeKontrolu(kagit, { kaynaklar: [{ ad: "soru", metin: "Kurgu Kişi" }], dosya: { muvekkil: "Kurgu Kişi", sifat: "Sanık" }, kurallar: denetimKurallari(harita ? onayli(harita) : baglam({}).depo) })
      .bulgular.filter((b) => b.tur === "sifat_ters" && b.metin === "VEKİLİ").map((b) => b.seviye);

  it("without the yes it is a warning; with it, an error", () => {
    expect(seviye(null)).toEqual(["uyari"]);
    expect(seviye({ B9: YES })).toEqual(["hata"]);
  });
});

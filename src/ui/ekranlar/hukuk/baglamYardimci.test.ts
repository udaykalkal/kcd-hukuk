import { describe, expect, it } from "vitest";
import type { HesapBaglami, Oneri } from "../../../alan/dosya/sorguHesapBaglami";
import { ekBilgiler, ipucuMetni, kesinler, satirdanListe, secilenToplam } from "./baglamYardimci";

const satir = (kayitNo: string, tarih: string, tutar: number | null, evre?: string) => ({ kayitNo, tarih, aciklama: "Tebligat gideri", tutar: tutar === null ? null : (tutar as never), ...(evre ? { evre } : {}) });
const kesin: Oneri = { alan: "acilis", deger: "2026-11-12", kaynak: "Dosya İ-0901 · Takip tarihi", tur: "kesin" };
const kural: Oneri = { alan: "mahkeme", deger: "asliye", kaynak: "Dosya İ-0901 · Mahkeme: Asliye Hukuk", tur: "kural" };
const liste: Oneri = { alan: "masraf", deger: "", kaynak: "Dosya İ-0901 · Masraf defteri", tur: "liste", satirlar: [satir("M-1", "2026-10-01", 120_000), satir("M-2", "2026-10-05", 30_050)] };
const baglam: HesapBaglami = { dosya: { no: "İ-0901", ad: "Kurgu" }, oneriler: [kesin, kural, liste], ipuclari: [] };

describe("20-UB-01: what the file offers a calculator", () => {
  it("only an exact fact is placed in a field, with its source; a rule and a list are only offered", () => {
    expect(kesinler(baglam)).toEqual({ alanlar: { acilis: "2026-11-12" }, kaynaklar: { acilis: "Dosya İ-0901 · Takip tarihi" } });
    expect(ekBilgiler(baglam).map((o) => o.alan)).toEqual(["mahkeme", "masraf"]);
  });

  it("no file, no offer", () => {
    expect(kesinler({ dosya: null, oneriler: [], ipuclari: [] })).toEqual({ alanlar: {}, kaynaklar: {} });
    expect(ekBilgiler({ dosya: null, oneriler: [kural], ipuclari: [] })).toEqual([]);
  });

  it("the sum of the ticked rows is shown, never taken without a press; a row with no amount adds nothing", () => {
    expect(secilenToplam(liste.satirlar ?? [], new Set(["M-1", "M-2"]))).toBe(150_050);
    expect(secilenToplam(liste.satirlar ?? [], new Set(["M-2"]))).toBe(30_050);
    expect(secilenToplam([satir("T-1", "2026-10-01", null)], new Set(["T-1"]))).toBe(0);
    expect(secilenToplam(liste.satirlar ?? [], new Set())).toBe(0);
  });

  it("a debtor payment becomes a row of a list by its columns' names", () => {
    expect(satirdanListe(satir("O-1", "2026-10-01", 500_000, "sonra"), [{ ad: "tarih" }, { ad: "tutar" }, { ad: "evre" }])).toEqual(["2026-10-01", "5.000,00", "sonra"]);
    expect(satirdanListe(satir("O-1", "2026-10-01", 500_000), [{ ad: "tarih" }, { ad: "tutar" }])).toEqual(["2026-10-01", "5.000,00"]);
  });

  it("two hints are one paragraph; the sentence they share is said once, at the end", () => {
    const kabul = "Müvekkil davalı: kabul edilen tutar karşı taraf lehine hükmedilen tutardır. Tutar kararda yazar; dosyada tutulmaz.";
    const ret = "Müvekkil davalı: reddedilen tutar müvekkil aleyhine reddedilen tutardır. Tutar kararda yazar; dosyada tutulmaz.";
    expect(ipucuMetni([{ metin: kabul }, { metin: ret }])).toBe("Müvekkil davalı: kabul edilen tutar karşı taraf lehine hükmedilen tutardır. Müvekkil davalı: reddedilen tutar müvekkil aleyhine reddedilen tutardır. Tutar kararda yazar; dosyada tutulmaz.");
    expect(ipucuMetni([{ metin: kabul }])).toBe(kabul);
    expect(ipucuMetni([])).toBe("");
  });
});

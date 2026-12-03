import { describe, expect, it } from "vitest";
import type { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { eslesmemisSayilari } from "../../../oturum/temizBaslangic";
type EslesmemisSonucu = NonNullable<ReturnType<typeof eslesmemisListesi>>;
import { yalnizYeniler } from "./eslesmemisYeni";

const satir = (id: string, tarih: string, tutar: number) => ({ tur: "masraf" as const, kayitNo: id, id, etiket: "Kurgu", tarih, donem: tarih.slice(0, 7), tutar: { TRY: tutar } });
const sonuc = (): EslesmemisSonucu => ({
  turler: { masraf: { satir: 4, toplam: { TRY: 400 }, gruplar: [
    { etiket: "Kurgu", satir: 3, toplam: { TRY: 300 }, yillar: ["2024", "2025"], ornekler: [], notlar: [], satirlar: [satir("X1", "2024-01-05", 100), satir("X2", "2025-11-05", 100), satir("X3", "2025-12-05", 100)] },
    { etiket: "Eski Ltd", satir: 1, toplam: { TRY: 100 }, yillar: ["2024"], ornekler: [], notlar: [], satirlar: [satir("X4", "2024-02-01", 100)] },
  ] } },
  toplamSatir: 4, otomatik: {}, otomatikSatir: 0, harita: new Map(),
}) as unknown as EslesmemisSonucu;

describe("2.22.1: the Eşleşmemiş list and the count of its line are one rule", () => {
  it("shows only the records the count counts (dated on or after the clean start), with their own totals; a group with none left goes", () => {
    const l = sonuc();
    const baslangic = "2025-01-01";
    const yeni = eslesmemisSayilari(l, "masraf", baslangic).yeni;
    const g = yalnizYeniler(l, baslangic);
    expect(yeni).toBe(2);
    expect(g.turler.masraf?.satir).toBe(yeni);
    expect(g.turler.masraf?.gruplar.map((x) => [x.etiket, x.satir, x.toplam, x.satirlar.map((r) => r.kayitNo)])).toEqual([["Kurgu", 2, { TRY: 200 }, ["X2", "X3"]]]);
    expect(g.turler.masraf?.toplam).toEqual({ TRY: 200 });
    expect(g.turler.masraf?.gruplar[0]?.yillar).toEqual(["2025"]);
  });
  it("a kind with nothing new is dropped from the view", () => {
    expect(yalnizYeniler(sonuc(), "2027-01-01").turler.masraf).toBeUndefined();
  });
});

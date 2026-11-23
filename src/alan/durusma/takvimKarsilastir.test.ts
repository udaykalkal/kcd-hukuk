import { describe, expect, it } from "vitest";
import type { TakvimOlay } from "../../cekirdek/takvim";
import { SABIT, baglam } from "../dosya/sahteDepo";
import { istenenEtkinlik } from "./etkinlik";
import { takvimKarsilastir } from "./takvimKarsilastir";

const AYAR = { takvim: "kcd", buroAdi: "KCD" };
const ctx = (s: Parameters<typeof baglam>[0] = {}) => baglam(s);
const karsilastir = (c: ReturnType<typeof baglam>, olaylar: TakvimOlay[]) => takvimKarsilastir(c.depo, olaylar, AYAR, "2026-11-30", "2026-12-07", c.bugun);
const OLAY = (p: Partial<TakvimOlay> = {}): TakvimOlay => ({ id: "ev1", takvim: "kcd", baslik: "x", yer: "", baslangic: "2026-12-03T10:30:00", bitis: "2026-12-03T11:30:00", tumGun: false, aciklama: "KCD-ID: E-0501-k2/m-durusma", katilimcilar: [], tekrarli: false, ...p });

describe("takvimKarsilastir", () => {
  it("an event that equals what is wanted is no difference", () => {
    const c = ctx();
    expect(istenenEtkinlik(c.depo, "E-0501-k2", AYAR, c.bugun)).toMatchObject({ baslangic: "2026-12-03T10:30:00" });
    expect(karsilastir(c, [OLAY()])).toEqual([]);
  });
  it("an event moved by phone is reported with both times; the record is never changed", () => {
    const c = ctx();
    expect(karsilastir(c, [OLAY({ baslangic: "2026-12-03T14:00:00", bitis: "2026-12-03T15:00:00" })])).toEqual([{ tur: "takvim_saati_farkli", kayitNo: "E-0501-k2", tablo: "03.12.2026 10:30", takvim: "03.12.2026 14:00" }]);
  });
  it("an event found by its id when the marker is gone", () => {
    const c = ctx({ durusma: [{ ...(SABIT.durusma[0] ?? {}), takvim: "ev1" }] });
    expect(karsilastir(c, [OLAY({ aciklama: "" })])).toEqual([]);
  });
  it("an event that was made and is gone from Calendar", () => {
    const c = ctx({ durusma: [{ ...(SABIT.durusma[0] ?? {}), takvim: "ev1" }] });
    expect(karsilastir(c, [])).toEqual([{ tur: "takvim_silinmis", kayitNo: "E-0501-k2" }]);
  });
  it("a hearing that never had an event is not a deletion", () => {
    expect(karsilastir(ctx(), [])).toEqual([]);
  });
  it("a timed event no hearing knows is reported as without a dosya; recurring, all-day and out-of-range ones are not", () => {
    const c = ctx();
    const bilinmeyen = OLAY({ id: "ev9", baslik: "Toplantı", aciklama: "", baslangic: "2026-12-02T09:00:00", bitis: "2026-12-02T10:00:00" });
    expect(karsilastir(c, [OLAY(), bilinmeyen])).toEqual([{ tur: "takvim_dosyasiz", olayId: "ev9", baslik: "Toplantı", tarih: "02.12.2026 09:00" }]);
    expect(karsilastir(c, [OLAY(), { ...bilinmeyen, tekrarli: true }, { ...bilinmeyen, id: "ev8", tumGun: true, baslangic: "2026-12-02", bitis: "2026-12-03" }, { ...bilinmeyen, id: "ev7", baslangic: "2026-12-20T09:00:00" }])).toEqual([]);
  });
  it("an event with no marker at the hearing's hour that names its dosya is the same hearing twice", () => {
    const c = ctx();
    const ikiz = OLAY({ id: "ev5", baslik: "Duruşma 2026/41", aciklama: "" });
    expect(karsilastir(c, [ikiz])).toEqual([{ tur: "takvim_cift", kayitNo: "E-0501-k2", olayId: "ev5" }]);
  });
  it("a hearing outside the range, or already past, is not judged", () => {
    const c = ctx({ durusma: [{ ...(SABIT.durusma[0] ?? {}), takvim: "ev1", tarih: "20.12.2026" }] });
    expect(karsilastir(c, [])).toEqual([]);
  });
});

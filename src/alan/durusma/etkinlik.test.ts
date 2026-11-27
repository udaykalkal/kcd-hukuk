import { describe, expect, it } from "vitest";
import { SABIT, baglam } from "../dosya/sahteDepo";
import { istenenEtkinlik } from "./etkinlik";

const AYAR = { takvim: "KCD Duruşmalar", buroAdi: "KCD" };
const ctx = (s: Parameters<typeof baglam>[0] = {}) => baglam({ ekipEposta: { AY: "ay@kcd.test" }, ...s });
const sor = (s: Parameters<typeof baglam>[0] = {}, no = "E-0501-k2", ayar: { takvim: string | null; buroAdi: string } = AYAR) => {
  const c = ctx(s);
  return istenenEtkinlik(c.depo, no, ayar, c.bugun);
};

describe("istenenEtkinlik", () => {
  it("R1 the event of an upcoming hearing: calendar, title, place, one hour, description with the marker, the guest with an e-mail", () => {
    expect(sor()).toEqual({
      takvim: "KCD Duruşmalar",
      baslik: "Duruşma · D-0118 · Kurgu Ltd",
      yer: "İst. 3. Asliye Hukuk",
      baslangic: "2026-12-03T10:30:00",
      bitis: "2026-12-03T11:30:00",
      tumGun: false,
      saatDilimi: "Europe/Istanbul",
      aciklama: "KCD\nD-0118 · D-0118\nKCD-ID: E-0501-k2/m-durusma",
      katilimcilar: ["ay@kcd.test"],
      renk: "10",
      isaret: "KCD-ID: E-0501-k2/m-durusma",
    });
  });
  it("U9: a hearing of an arabuluculuk dosya takes the arabuluculuk colour (Flamingo)", () => {
    const arab = { kayit: "D-0201", buro: "KCD", durum: "Derdest", sorumlu: "AY", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
    expect(sor({ arabuluculuk: [arab], durusma: [{ ...(SABIT.durusma[0] ?? {}), dosya: "D-0201" }] })).toMatchObject({ renk: "4" });
  });
  it("R2 an e-hearing says so in the title", () => {
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), sekil: "e-Duruşma" }] })).toMatchObject({ baslik: "Duruşma · D-0118 (E-duruşma) · Kurgu Ltd" });
  });
  it("R3 with no time the event is the whole day", () => {
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), saat: "" }] })).toMatchObject({ baslangic: "2026-12-03", bitis: "2026-12-04", tumGun: true });
  });
  it("R4 a record that is gone wants no event", () => {
    expect(sor({ durusma: [] }, "E-0501-k2")).toBe("yok");
  });
  it("R5 a hearing with a result is left alone as history", () => {
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), sonucTur: "Ertelendi" }] })).toBe("dokunma");
  });
  it("R6 a past one is history too: never made, and only an entry still standing ahead follows its day", () => {
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), tarih: "16.11.2026" }] })).toMatchObject({ baslangic: "2026-11-16T10:30:00", yalnizVarsa: true, yalnizGunuIleride: expect.any(String) });
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), tarih: "16.11.2026", takvim: "yok" }] })).toBe("dokunma");
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), tarih: "16.11.2026" }] }, "E-0501-k2", { takvim: null, buroAdi: "KCD" })).toBe("dokunma");
  });
  it("R7 a guest with no e-mail is left out of the attendees", () => {
    expect(sor({ durusma: [{ ...(SABIT.durusma[0] ?? {}), katilan: "AY, SK" }] })).toMatchObject({ katilimcilar: ["ay@kcd.test"] });
  });
  it("waits when no calendar is chosen for the büro", () => {
    expect(sor({}, "E-0501-k2", { takvim: null, buroAdi: "KCD" })).toBe("takvim_yok");
  });
});

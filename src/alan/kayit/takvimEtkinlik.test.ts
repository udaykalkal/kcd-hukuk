import { describe, expect, it } from "vitest";
import { SABIT, baglam } from "../dosya/sahteDepo";
import { istenenEtkinlik } from "../durusma/etkinlik";
import { ayrintiAnahtariYaz, takvimSec, zamanAraligi, type TakvimTanimi } from "../takvimOrtak";
import { istenenGorev, istenenKayit, istenenToplanti, type KayitAyari } from "./takvimEtkinlik";
import type { GorevKaydi } from "./tipler";

const AYAR: KayitAyari = { takvim: "gorev-takvimi", buroAdi: "KCD", dosyaNo: "D-0118", dosyaAdi: "Alacak davası", muvekkil: "Kurgu Ltd", ekipEposta: { AY: "ay@kcd.test", SK: "sk@kcd.test" } };
const G = (ek: Partial<GorevKaydi> = {}): GorevKaydi => ({ kayitNo: "G-0001-k1" as never, is: "Dilekçe", durum: "Açık", son: "2026-12-03", sorumlu: "AY", takvimKimligi: "ekle", ...ek });

describe("takvimSec", () => {
  const T: TakvimTanimi = {
    takvimler: { KCD: { durusma: "kcd-d", gorev: "kcd-g" }, AYH: { gorev: "ayh" }, TEK: { durusma: "tek-d" } },
    saltOkunur: ["kcd-g"],
    anaBuro: "KCD",
    burolar: [{ kod: "KCD", ad: "Örnek" }],
  };
  it("duruşma and toplantı go to the duruşma calendar, görev and süre to the görev calendar", () => {
    expect(takvimSec(T, "KCD", "durusma")).toBe("kcd-d");
    expect(takvimSec(T, "KCD", "toplanti")).toBe("kcd-d");
    expect(takvimSec({ ...T, saltOkunur: [] }, "KCD", "gorev")).toBe("kcd-g");
    expect(takvimSec({ ...T, saltOkunur: [] }, "KCD", "sure")).toBe("kcd-g");
  });
  it("a büro with one calendar sends everything to it; no büro means the main büro", () => {
    expect(takvimSec(T, "AYH", "durusma")).toBe("ayh");
    expect(takvimSec(T, "TEK", "gorev")).toBe("tek-d");
    expect(takvimSec(T, "", "toplanti")).toBe("kcd-d");
  });
  it("a calendar that may not be written, or none bound, is none", () => {
    expect(takvimSec(T, "KCD", "gorev")).toBeNull();
    expect(takvimSec(T, "YOK", "gorev")).toBeNull();
    expect(takvimSec(null, "KCD", "gorev")).toBeNull();
  });
});

describe("zamanAraligi", () => {
  it("a day alone is all-day, an hour is one hour, 23:30 ends at the end of the day", () => {
    expect(zamanAraligi("2026-12-03", "")).toEqual({ baslangic: "2026-12-03", bitis: "2026-12-04", tumGun: true });
    expect(zamanAraligi("2026-12-03", "10:30")).toEqual({ baslangic: "2026-12-03T10:30:00", bitis: "2026-12-03T11:30:00", tumGun: false });
    expect(zamanAraligi("2026-12-03", "23:30").bitis).toBe("2026-12-03T23:59:00");
  });
});

describe("ayrintiAnahtariYaz", () => {
  it("sets one key and keeps the others; an empty value removes it; a cell that is not an object is never overwritten", () => {
    expect(ayrintiAnahtariYaz("", "takvimKimligi", "ekle")).toBe('{"takvimKimligi":"ekle"}');
    expect(ayrintiAnahtariYaz('{"bitis":"x"}', "takvimKimligi", "ev_1")).toBe('{"bitis":"x","takvimKimligi":"ev_1"}');
    expect(ayrintiAnahtariYaz('{"takvimKimligi":"ev_1"}', "takvimKimligi", "")).toBe("");
    expect(ayrintiAnahtariYaz("bozuk", "takvimKimligi", "ekle")).toBeNull();
    expect(ayrintiAnahtariYaz("[1]", "takvimKimligi", "ekle")).toBeNull();
  });
});

describe("istenenGorev", () => {
  it("titled by its kind, green, all-day on its day, with the sorumlu and the chosen teammates invited, the marker last", () => {
    expect(istenenGorev(G({ takvimKimligi: "ekle|SK|" }), AYAR)).toMatchObject({
      takvim: "gorev-takvimi",
      baslik: "Görev · Dilekçe · Kurgu Ltd",
      baslangic: "2026-12-03",
      bitis: "2026-12-04",
      tumGun: true,
      renk: "5",
      katilimcilar: ["ay@kcd.test", "sk@kcd.test"],
      aciklama: "KCD\nD-0118 · Alacak davası\nKCD-ID: G-0001-k1/m-gorev",
      isaret: "KCD-ID: G-0001-k1/m-gorev",
    });
  });
  it("the title names the dosya no when there is no müvekkil; a name the team does not know is skipped", () => {
    expect(istenenGorev(G({ takvimKimligi: "ekle|XX" }), { ...AYAR, muvekkil: "" })).toMatchObject({ baslik: "Görev · Dilekçe · D-0118", katilimcilar: ["ay@kcd.test"] });
  });
  it("with an hour it is a timed hour", () => {
    expect(istenenGorev(G({ saat: "09:00" }), AYAR)).toMatchObject({ tumGun: false, baslangic: "2026-12-03T09:00:00", bitis: "2026-12-03T10:00:00" });
  });
  it("no day, a switched-off or empty cell, a cancelled görev and a missing one want no event", () => {
    expect(istenenGorev(G({ son: null }), AYAR)).toBe("yok");
    expect(istenenGorev(G({ takvimKimligi: "yok" }), AYAR)).toBe("yok");
    expect(istenenGorev(G({ takvimKimligi: "" }), AYAR)).toBe("yok");
    expect(istenenGorev(G({ durum: "İptal" }), AYAR)).toBe("yok");
    expect(istenenGorev(undefined, AYAR)).toBe("yok");
  });
  it("a finished görev keeps its event with a tick, and none is made for it", () => {
    expect(istenenGorev(G({ durum: "Tamamlandı" }), AYAR)).toMatchObject({ baslik: "✓ Görev · Dilekçe · Kurgu Ltd", yalnizVarsa: true });
  });
  it("no writable calendar: the record is unaffected", () => {
    expect(istenenGorev(G(), { ...AYAR, takvim: null })).toBe("takvim_yok");
  });
});

describe("istenenToplanti", () => {
  const T = (ek: Partial<GorevKaydi> = {}) => G({ tur: "Toplantı", is: "Müvekkil görüşmesi", saat: "10:00", ...ek });
  it("blue, an hour, titled Toplantı", () => {
    expect(istenenToplanti(T(), { ...AYAR, takvim: "durusma-takvimi" }, "2026-12-01")).toMatchObject({ baslik: "Toplantı · Müvekkil görüşmesi · Kurgu Ltd", renk: "7", baslangic: "2026-12-03T10:00:00", bitis: "2026-12-03T11:00:00", takvim: "durusma-takvimi" });
  });
  it("U9: a toplantı of an arabuluculuk dosya takes the arabuluculuk colour (Flamingo), a görev keeps Kum", () => {
    expect(istenenToplanti(T(), { ...AYAR, takvim: "durusma-takvimi", arabuluculuk: true }, "2026-12-01")).toMatchObject({ renk: "4" });
    expect(istenenGorev(G(), { ...AYAR, arabuluculuk: true })).toMatchObject({ renk: "5" });
  });
  it("a past or finished toplantı is left alone; a görev is not a toplantı", () => {
    expect(istenenToplanti(T(), AYAR, "2026-12-04")).toBe("dokunma");
    expect(istenenToplanti(T({ durum: "Tamamlandı" }), AYAR, "2026-12-01")).toBe("dokunma");
    expect(istenenToplanti(G(), AYAR, "2026-12-01")).toBe("yok");
    expect(istenenGorev(T(), AYAR)).toBe("yok");
    expect(istenenKayit(T(), AYAR, "2026-12-01")).toMatchObject({ renk: "7" });
  });
});

describe("a hearing's choice cell", () => {
  const sor = (takvim: string) => {
    const c = baglam({ ekipEposta: { AY: "ay@kcd.test", SK: "sk@kcd.test" }, durusma: [{ ...(SABIT.durusma[0] ?? {}), takvim }] });
    return istenenEtkinlik(c.depo, "E-0501-k2", { takvim: "kcd-d", buroAdi: "KCD" }, c.bugun);
  };
  it("empty and `ekle` want an event, an id keeps it, `yok` cancels it, the names after | are invited", () => {
    expect(sor("")).toMatchObject({ renk: "10" });
    expect(sor("ekle")).toMatchObject({ renk: "10" });
    expect(sor("ev_1")).toMatchObject({ renk: "10" });
    expect(sor("yok")).toBe("yok");
    expect(sor("ev_1|SK")).toMatchObject({ katilimcilar: ["ay@kcd.test", "sk@kcd.test"] });
  });
});

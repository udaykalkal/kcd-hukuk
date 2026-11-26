import { describe, expect, it } from "vitest";
import type { BekleyenOge } from "../../oturum/bekleyen";
import { baslamaHarfleri, okunduMetni, profilGorunumu, ustCipler } from "./kabukDurum";

const oge = (o: Partial<BekleyenOge> = {}): BekleyenOge => ({ id: "k1", cihaz: "mac1", kim: "AY", at: "2026-11-25T10:00:00Z", plan: {} as never, durum: "bekliyor", neden: "ag" as never, cakismalar: [], deneme: 1, sonraki: null, oncekiOturum: false, ...o }) as BekleyenOge;
const SIMDI = Date.parse("2026-11-25T10:01:00Z");

describe("top-bar chips show only what waits or failed (U16)", () => {
  it("shows nothing when the tables were read and nothing waits", () => {
    expect(ustCipler({ asama: "bagli", okundu: true, ilerleme: null, bekleyen: [], cihaz: "mac1", simdi: SIMDI })).toEqual([]);
  });
  it("names the waiting count in plain words", () => {
    const c = ustCipler({ asama: "bagli", okundu: true, ilerleme: null, bekleyen: [oge(), oge({ id: "k2" })], cihaz: "mac1", simdi: SIMDI });
    expect(c).toEqual([{ metin: "2 değişiklik yazılmayı bekliyor", uyari: true, ikon: "cloudOff" }]);
  });
  it("keeps the failure text once a change has waited too long or conflicts", () => {
    const eski = ustCipler({ asama: "bagli", okundu: true, ilerleme: null, bekleyen: [oge()], cihaz: "mac1", simdi: SIMDI + 5 * 60_000 });
    expect(eski[0]?.metin).toBe("1 değişiklik kayıtlara yazılamadı");
    const cakisma = ustCipler({ asama: "bagli", okundu: true, ilerleme: null, bekleyen: [oge({ durum: "cakisma" })], cihaz: "mac1", simdi: SIMDI });
    expect(cakisma[0]?.metin).toBe("1 değişiklik kayıtlara yazılamadı");
  });
  it("ignores another device's waiting changes", () => {
    expect(ustCipler({ asama: "bagli", okundu: true, ilerleme: null, bekleyen: [oge({ cihaz: "mac2" })], cihaz: "mac1", simdi: SIMDI })).toEqual([]);
  });
  it("shows the connection failure, the reading progress and the not-connected state", () => {
    expect(ustCipler({ asama: "ulasilamadi", okundu: false, ilerleme: null, bekleyen: [], cihaz: "mac1", simdi: SIMDI })[0]).toMatchObject({ metin: "Büro kayıtlarına ulaşılamadı", uyari: true });
    expect(ustCipler({ asama: "okunuyor", okundu: false, ilerleme: { okunan: 2, toplam: 9 }, bekleyen: [], cihaz: "mac1", simdi: SIMDI })[0]).toMatchObject({ metin: "Okunuyor · 2 / 9", uyari: false });
    expect(ustCipler({ asama: "bos", okundu: false, ilerleme: null, bekleyen: [], cihaz: "mac1", simdi: SIMDI })[0]).toMatchObject({ metin: "Bağlı değil", uyari: true });
  });
});

describe("profile in the rail (U16)", () => {
  it("takes initials from the name, and the office below", () => {
    expect(baslamaHarfleri("Ayşe Yılmaz")).toBe("AY");
    expect(baslamaHarfleri("ışık")).toBe("I");
    expect(baslamaHarfleri("")).toBe("");
    const g = profilGorunumu({ kisa: "AY", ekip: [{ kisa: "AY", ad: "Ayşe Yılmaz", buro: "KCD" }], burolar: [{ kod: "KCD", ad: "KCD Hukuk" }], tercihKisi: "" });
    expect(g).toEqual({ bas: "AY", ad: "Ayşe Yılmaz", ofis: "KCD Hukuk" });
  });
  it("falls back to the short code, then to this computer", () => {
    expect(profilGorunumu({ kisa: "AY", ekip: [], burolar: [], tercihKisi: "" })).toEqual({ bas: "AY", ad: "AY", ofis: "" });
    expect(profilGorunumu({ kisa: "", ekip: [], burolar: [], tercihKisi: "" })).toEqual({ bas: "·", ad: "Bu bilgisayar", ofis: "" });
  });
  it("words the quiet dot's tooltip with the hour", () => {
    expect(okunduMetni(new Date(2026, 10, 25, 9, 5))).toBe("Kayıtlar okundu · 09:05");
  });
});

import { describe, expect, it } from "vitest";
import type { KomutYaniti } from "./komutKos";
import { alindi, kaydedildi, kendiYazilir } from "./kayitSonucu";

const y = (durum: string): KomutYaniti => ({ yanit: { durum, komutId: "k" } as KomutYaniti["yanit"], uyarilar: [], etkinlik: null, geriAlinabilir: false });

describe("what an answer allows a screen to do (F02)", () => {
  it.each([
    ["yazildi", true, true, true],
    ["bekliyor", false, true, true],
    ["kismen", false, true, true],
    ["cakisma", false, true, false],
    ["reddedildi", false, false, false],
  ])("%s: saved %s, taken %s, writes itself %s", (durum, a, b, c) => {
    expect([kaydedildi(y(durum)), alindi(y(durum)), kendiYazilir(y(durum))]).toEqual([a, b, c]);
  });

  it("no answer at all is none of them", () => {
    expect([kaydedildi(null), alindi(null), kendiYazilir(null)]).toEqual([false, false, false]);
  });

  it("no screen decides success from 'not refused' by itself", () => {
    const kaynak = import.meta.glob(["../ui/**/*.{ts,tsx}", "../servis/**/*.ts", "!../**/*.test.{ts,tsx}"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(kaynak).length).toBeGreaterThan(100);
    const kendiKarar = Object.entries(kaynak).filter(([, s]) => /durum !== "reddedildi"/.test(s)).map(([ad]) => ad);
    expect(kendiKarar).toEqual([]);
  });
});

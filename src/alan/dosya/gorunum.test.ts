import { describe, expect, it } from "vitest";
import { durumSatiri, olayOnerileri, ZINCIR } from "./gorunum";

describe("durumSatiri", () => {
  it("a dava with a decision stands on Karar", () => {
    const s = durumSatiri("dava", "Karara çıktı", "");
    expect(s.adimlar).toEqual([...ZINCIR.dava]);
    expect(s.adimlar[s.simdiki]).toBe("Karar");
    expect(s.isaret).toBe("Onay bekliyor");
  });
  it("a soruşturma stands where its AŞAMA says", () => {
    expect(durumSatiri("sorusturma", "Derdest", "İfade").simdiki).toBe(1);
    expect(durumSatiri("sorusturma", "Derdest", "Şikayet / ihbar").simdiki).toBe(0);
    expect(durumSatiri("sorusturma", "Derdest", "Bilirkişi / delil").simdiki).toBe(2);
  });
  it("a closed icra stands on Kapandı; an open dava with no word for a step is not guessed", () => {
    expect(durumSatiri("icra", "Kapandı", "").simdiki).toBe(6);
    expect(durumSatiri("dava", "Derdest", "").simdiki).toBe(-1);
  });
});

describe("olayOnerileri", () => {
  it("names the clock and where it starts, with no day count", () => {
    const o = olayOnerileri("dava", "karar");
    expect(o).toEqual([{ baslik: "Kanun yolu süresi (istinaf)", kural: "istinaf", baslangic: "gerekçeli karar tebliğinden başlar" }]);
    expect(JSON.stringify(olayOnerileri("sorusturma", "kyok"))).not.toMatch(/\d/);
  });
  it("proposes nothing for an event that starts no clock", () => {
    expect(olayOnerileri("dava", "derdest")).toEqual([]);
    expect(olayOnerileri("arabuluculuk", "sonTutanak")).toEqual([]);
  });
});

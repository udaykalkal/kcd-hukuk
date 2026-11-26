import { describe, expect, it } from "vitest";
import { selam } from "./selam";

// Istanbul is UTC+3 all year (no daylight saving since 2016).
const saat = (hhmm: string) => new Date(`2026-11-26T${hhmm}:00+03:00`);

describe("selam: the greeting follows the Istanbul time of day", () => {
  it("morning 05:00–11:59 is Günaydın", () => {
    expect(selam(saat("05:00"))).toBe("Günaydın");
    expect(selam(saat("08:30"))).toBe("Günaydın");
    expect(selam(saat("11:59"))).toBe("Günaydın");
  });
  it("daytime 12:00–17:59 is İyi günler", () => {
    expect(selam(saat("12:00"))).toBe("İyi günler");
    expect(selam(saat("15:45"))).toBe("İyi günler");
    expect(selam(saat("17:59"))).toBe("İyi günler");
  });
  it("evening 18:00–22:59 is İyi akşamlar", () => {
    expect(selam(saat("18:00"))).toBe("İyi akşamlar");
    expect(selam(saat("22:59"))).toBe("İyi akşamlar");
  });
  it("night 23:00–04:59 is İyi geceler", () => {
    expect(selam(saat("23:00"))).toBe("İyi geceler");
    expect(selam(saat("00:15"))).toBe("İyi geceler");
    expect(selam(saat("04:59"))).toBe("İyi geceler");
  });
  it("uses Istanbul time whatever the device's time zone: 21:00 UTC is already midnight in Istanbul", () => {
    expect(selam(new Date("2026-11-26T21:00:00Z"))).toBe("İyi geceler");
    expect(selam(new Date("2026-11-26T05:30:00Z"))).toBe("Günaydın"); // 08:30 Istanbul
  });
});

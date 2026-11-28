import { describe, expect, it } from "vitest";
import type { Kurus } from "./para";
import { sayiYazi, tutarYazi } from "./sayiYazi";

describe("sayiYazi", () => {
  it.each([[0, "sıfır"], [1, "bir"], [100, "yüz"], [215, "iki yüz on beş"], [1000, "bin"], [1001, "bin bir"], [10_000, "on bin"], [25_000, "yirmi beş bin"], [100_000, "yüz bin"], [1_000_000, "bir milyon"], [2_350_407, "iki milyon üç yüz elli bin dört yüz yedi"], [1_000_000_000, "bir milyar"]])("%i", (n, y) => {
    expect(sayiYazi(n)).toBe(y);
  });
});

describe("tutarYazi", () => {
  it("writes the figure and the words, with kuruş only when there are some", () => {
    expect(tutarYazi(2_500_000 as Kurus)).toBe("25.000,00 TL (yirmi beş bin Türk Lirası)");
    expect(tutarYazi(150_075 as Kurus)).toBe("1.500,75 TL (bin beş yüz Türk Lirası yetmiş beş kuruş)");
  });
});

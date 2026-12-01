import { describe, expect, it } from "vitest";
import { hataMetni } from "./hata";

describe("18-SON-02: a refused model key says whose key it was", () => {
  it("an office key and the lawyer's own key each have their sentence; unknown keeps today's", () => {
    expect(hataMetni("anahtar_red", { kaynak: "ofis" })).toBe("Ofis modeli şu an çalışmıyor. Yöneticiye haber verin.");
    expect(hataMetni("anahtar_red", { kaynak: "kendi" })).toBe("Anahtarınız kabul edilmedi.");
    expect(hataMetni("anahtar_red")).toBe("Anahtar kabul edilmedi.");
    expect(hataMetni("anahtar_red", { kaynak: "baska" })).toBe("Anahtar kabul edilmedi.");
  });
});

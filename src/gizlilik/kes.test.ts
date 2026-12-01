import { describe, expect, it } from "vitest";
import { akilliKes, belgeButcesiAdil } from "./kes";

const satir = (n: number, ek = "") => `${"Usul işlemleri tutanağa geçirildi. ".repeat(Math.ceil(n / 35)).slice(0, n)}${ek}`;
/** A long judgment: filler minutes, a distinctive paragraph in the middle, the ruling at the very end. */
function karar(uzunluk: number, orta = "ORTA-ARANAN-SOZCUK geçen paragraf", hukum = "HÜKÜM: 1- Davanın KISMEN KABULÜ ile 418.750,00 TL'nin tahsiline, 2- İstinaf yolu 2 hafta açık"): string {
  const parcalar: string[] = [];
  const ortaYer = Math.floor(uzunluk / 2);
  let n = 0;
  while (n < uzunluk - 3_500) {
    const p = n <= ortaYer && n + 400 > ortaYer ? `${orta}. ${satir(300)}` : satir(400);
    parcalar.push(p);
    n += p.length + 2;
  }
  parcalar.push(hukum);
  return parcalar.join("\n\n");
}

describe("akilliKes: beginning, the relevant middle, the end", () => {
  it("a short text is returned whole", () => {
    expect(akilliKes("kısa metin", 1000)).toBe("kısa metin");
  });

  it("keeps the beginning, the end and a middle paragraph that matches the question, with a marked gap, inside the share", () => {
    const m = karar(320_000);
    const k = akilliKes(m, 100_000, "ORTA-ARANAN-SOZCUK nerede geçiyor");
    expect(k.length).toBeLessThanOrEqual(100_000);
    expect(k.startsWith(m.slice(0, 500))).toBe(true);
    expect(k).toContain("418.750,00 TL");
    expect(k).toContain("İstinaf yolu 2 hafta açık");
    expect(k).toContain("ORTA-ARANAN-SOZCUK");
    expect(k).toContain("kısaltıldı");
  });

  it("finds the match in a middle that has no blank lines at all (a scanned page)", () => {
    const duz = `${"a".repeat(150_000)} ARANAN-KELIME burada ${"b".repeat(150_000)} HÜKÜM: kabul`;
    const k = akilliKes(duz, 60_000, "ARANAN-KELIME");
    expect(k.length).toBeLessThanOrEqual(60_000);
    expect(k).toContain("ARANAN-KELIME");
    expect(k.endsWith("HÜKÜM: kabul")).toBe(true);
  });

  it("with dates asked for, every paragraph that carries a date is preferred to an ordinary one", () => {
    const parcalar = Array.from({ length: 400 }, (_, i) => (i === 123 ? "Tebliğ 12.03.2025 tarihinde yapıldı." : satir(300)));
    const m = parcalar.join("\n\n");
    const k = akilliKes(m, 40_000, "", { tarihleriKoru: true });
    expect(k).toContain("12.03.2025");
    expect(k.length).toBeLessThanOrEqual(40_000);
  });
});

describe("belgeButcesiAdil: no ticked document is dropped, the share is fair", () => {
  const metin = (n: number) => "a".repeat(n);

  it("three medium documents go whole", () => {
    const s = belgeButcesiAdil([
      { id: "a", metin: metin(30_000) },
      { id: "b", metin: metin(30_000) },
      { id: "c", metin: metin(60_000) },
    ]);
    expect(s.atlanan).toEqual([]);
    expect(s.alinan.map((b) => [b.id, b.metin.length, b.kisaltildi])).toEqual([["a", 30_000, false], ["b", 30_000, false], ["c", 60_000, false]]);
  });

  // replaces "skips the rest when fewer than 501 characters remain": a ticked document is shortened, not dropped
  it("three long documents all appear, each shortened to a share, none dropped", () => {
    const s = belgeButcesiAdil([
      { id: "a", ad: "Karar.pdf", metin: karar(300_000) },
      { id: "b", ad: "Rapor.pdf", metin: karar(300_000) },
      { id: "c", ad: "Dilekçe.pdf", metin: karar(300_000) },
    ]);
    expect(s.atlanan).toEqual([]);
    expect(s.alinan.map((b) => b.id)).toEqual(["a", "b", "c"]);
    const toplam = s.alinan.reduce((t, b) => t + b.metin.length, 0);
    expect(toplam).toBeLessThanOrEqual(360_000);
    for (const b of s.alinan) {
      expect(b.kisaltildi).toBe(true);
      expect(b.metin).toContain("418.750,00 TL");
    }
  });

  // replaces "gives the remainder to the next document": the short one goes whole first, the long one gets what is left
  it("a short document goes whole and the long one gets the rest", () => {
    const s = belgeButcesiAdil([{ id: "a", metin: metin(30_000) }, { id: "b", metin: metin(10_000) }], 30_000, 25_000);
    expect(s.alinan.map((b) => [b.id, b.kisaltildi])).toEqual([["a", true], ["b", false]]);
    expect(s.alinan[1]?.metin.length).toBe(10_000);
    expect(s.alinan[0]?.metin.length).toBeLessThanOrEqual(20_000);
    expect(s.alinan[0]?.metin.length).toBeGreaterThan(14_000);
    expect(s.atlanan).toEqual([]);
  });

  it("a document whose share would be under 500 characters is listed in atlanan", () => {
    const s = belgeButcesiAdil([{ id: "a", metin: metin(10_000) }, { id: "b", metin: metin(10_000) }, { id: "c", metin: metin(10_000) }], 900);
    expect(s.atlanan.length).toBeGreaterThan(0);
    expect(s.alinan.length + s.atlanan.length).toBe(3);
  });

  it("the legal weight decides the split between two oversized documents", () => {
    const s = belgeButcesiAdil([{ id: "k", ad: "Gerekçeli karar.pdf", metin: metin(400_000) }, { id: "e", ad: "Makbuz.pdf", metin: metin(400_000) }], 200_000, 200_000);
    const pay = Object.fromEntries(s.alinan.map((b) => [b.id, b.metin.length]));
    expect(pay.k!).toBeGreaterThan(pay.e!);
  });

  it("returns empty lists for no documents", () => {
    expect(belgeButcesiAdil([])).toEqual({ alinan: [], atlanan: [] });
  });
});

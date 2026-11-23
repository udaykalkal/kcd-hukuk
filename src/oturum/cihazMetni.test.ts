import { describe, expect, it } from "vitest";
import { cihazMetniKur, olayKapsami, yasliMi, YASLANMA_GUN, type CihazMetniDeposu } from "./cihazMetni";

const GUN = 86_400_000;
const SIMDI = new Date("2026-11-23T10:00:00Z");

describe("when text on this computer is cleared", () => {
  it("empties everything on Çıkış and when another person takes the keyboard", () => {
    expect(olayKapsami("cikis")).toBe("hepsi");
    expect(olayKapsami("profil_degisti")).toBe("hepsi");
  });
  it("only drops the old on opening and on the clock", () => {
    expect(olayKapsami("acilis")).toBe("yaslilar");
    expect(olayKapsami("zaman")).toBe("yaslilar");
  });
  it("keeps the limit at 30 days", () => {
    expect(YASLANMA_GUN).toBe(30);
  });
});

describe("yasliMi", () => {
  it("is old after more than 30 whole days, not at exactly 30", () => {
    expect(yasliMi(SIMDI.getTime() - 30 * GUN, SIMDI)).toBe(false);
    expect(yasliMi(SIMDI.getTime() - 30 * GUN - 1, SIMDI)).toBe(true);
    expect(yasliMi(SIMDI.getTime() - 1 * GUN, SIMDI)).toBe(false);
  });
  it("treats an unknown age as old, so unknown text is not kept", () => {
    expect(yasliMi(undefined, SIMDI)).toBe(true);
    expect(yasliMi(Number.NaN, SIMDI)).toBe(true);
  });
  it("uses the days it is given", () => {
    expect(yasliMi(SIMDI.getTime() - 2 * GUN, SIMDI, 1)).toBe(true);
  });
});

/** A store of items made `yaslar` days before SIMDI, each with a fixed creation time. */
function depo(yaslar: number[]): CihazMetniDeposu & { kalan(): number[] } {
  let l = yaslar.map((y) => ({ y, at: SIMDI.getTime() - y * GUN }));
  return {
    temizle: () => {
      const n = l.length;
      l = [];
      return n;
    },
    yasliTemizle: (simdi, gun) => {
      const k = l.filter((x) => !yasliMi(x.at, simdi, gun));
      const n = l.length - k.length;
      l = k;
      return n;
    },
    kalan: () => l.map((x) => x.y),
  };
}

describe("registry", () => {
  it("clears every registered store on Çıkış and reports how many items went", () => {
    const m = cihazMetniKur();
    const a = depo([1, 40]);
    const b = depo([5]);
    m.kaydet(a);
    m.kaydet(b);
    expect(m.olay("cikis", SIMDI)).toBe(3);
    expect(a.kalan()).toEqual([]);
    expect(b.kalan()).toEqual([]);
  });

  it("drops only the old items on opening and on the clock", () => {
    const m = cihazMetni2();
    expect(m.m.olay("acilis", SIMDI)).toBe(1);
    expect(m.a.kalan()).toEqual([1, 29]);
    expect(m.m.olay("zaman", new Date(SIMDI.getTime() + 2 * GUN))).toBe(1);
    expect(m.a.kalan()).toEqual([1]);
  });

  it("stops touching a store that was unregistered", () => {
    const m = cihazMetniKur();
    const a = depo([1]);
    const sil = m.kaydet(a);
    sil();
    expect(m.olay("cikis", SIMDI)).toBe(0);
    expect(a.kalan()).toEqual([1]);
  });

  it("does nothing without stores, and never touches the waiting list (it is not registered here)", () => {
    expect(cihazMetniKur().olay("cikis", SIMDI)).toBe(0);
  });
});

function cihazMetni2() {
  const m = cihazMetniKur();
  const a = depo([1, 29, 31]);
  m.kaydet(a);
  return { m, a };
}

import { describe, expect, it } from "vitest";
import { talimatEkle, talimatlariOku, talimatlariYaz } from "./agentTalimat";

function depo() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("the Agent instruction history", () => {
  it("puts the newest first, drops a repeat and keeps ten", () => {
    let l: string[] = [];
    for (let i = 1; i <= 12; i += 1) l = talimatEkle(l, `talimat ${i}`);
    expect(l).toHaveLength(10);
    expect(l[0]).toBe("talimat 12");
    expect(talimatEkle(l, " talimat 5 ")[0]).toBe("talimat 5");
    expect(talimatEkle(l, "talimat 5").filter((x) => x === "talimat 5")).toHaveLength(1);
    expect(talimatEkle(l, "   ")).toEqual(l);
  });

  it("is kept per person and survives a reload", () => {
    const d = depo();
    expect(talimatlariYaz(d, "Ayse@Example.test", ["daha kısa yaz"])).toBe(true);
    expect(talimatlariOku(d, "ayse@example.test")).toEqual(["daha kısa yaz"]);
    expect(talimatlariOku(d, "mehmet@example.test")).toEqual([]);
  });

  it("reads nothing from a damaged store and writes nothing without a person", () => {
    const d = depo();
    d.setItem("kcd2:agentTalimat:a@b.c", "{bozuk");
    expect(talimatlariOku(d, "a@b.c")).toEqual([]);
    expect(talimatlariYaz(d, "", ["x"])).toBe(false);
    expect(talimatlariOku(d, "")).toEqual([]);
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ListeKarti, ListeSatiri } from "./Liste";
import { Tablo } from "./Tablo";
import { gorunenAralik } from "./sanal";

afterEach(cleanup);

describe("gorunenAralik", () => {
  const ofset = (i: number) => i * 50;
  it("keeps the rows on screen and a few around them", () => {
    expect(gorunenAralik(400, ofset, 0, 500, 2)).toEqual({ bas: 0, son: 12 });
    expect(gorunenAralik(400, ofset, 1000, 1500, 2)).toEqual({ bas: 18, son: 32 });
    expect(gorunenAralik(400, ofset, 19000, 19500, 2)).toEqual({ bas: 378, son: 392 });
  });
  it("is empty for an empty list", () => {
    expect(gorunenAralik(0, ofset, 0, 500)).toEqual({ bas: 0, son: 0 });
  });
});

describe("long lists draw only the rows on screen", () => {
  it("a list of 400 rows draws far fewer and says each row's place", () => {
    const satirlar = Array.from({ length: 400 }, (_, i) => <ListeSatiri key={i} ton="deniz" baslik={`Dosya ${i + 1}`} href={`#k=${i}`} />);
    const { container } = render(<ListeKarti etiket="Davalar listesi">{satirlar}</ListeKarti>);
    const cizilen = container.querySelectorAll("li.ls");
    expect(cizilen.length).toBeGreaterThan(0);
    expect(cizilen.length).toBeLessThan(60);
    expect(screen.getByText("Dosya 1")).toBeTruthy();
    expect(cizilen[0]?.getAttribute("aria-setsize")).toBe("400");
    expect(cizilen[0]?.getAttribute("aria-posinset")).toBe("1");
  });

  it("a list of 100 rows or fewer is drawn whole", () => {
    const satirlar = Array.from({ length: 100 }, (_, i) => <ListeSatiri key={i} ton="deniz" baslik={`Dosya ${i + 1}`} />);
    const { container } = render(<ListeKarti etiket="Küçük liste">{satirlar}</ListeKarti>);
    expect(container.querySelectorAll("li.ls")).toHaveLength(100);
  });

  it("a table of 300 rows draws only a window of them", () => {
    const satirlar = Array.from({ length: 300 }, (_, i) => ({ id: String(i), ad: `Satır ${i}` }));
    const { container } = render(<Tablo ad="deneme" etiket="Deneme tablosu" sutunlar={[{ id: "ad", baslik: "Ad", hucre: (s: { ad: string }) => s.ad, satirBasi: true }]} satirlar={satirlar} anahtar={(s) => s.id} />);
    const cizilen = container.querySelectorAll("tbody tr:not([data-bosluk])");
    expect(cizilen.length).toBeGreaterThan(0);
    expect(cizilen.length).toBeLessThan(60);
  });
});

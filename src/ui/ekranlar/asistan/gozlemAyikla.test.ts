import { describe, expect, it } from "vitest";
import { gozlemler } from "./gozlemAyikla";

describe("the observations of a review", () => {
  it("keeps the lines that name a paragraph, with its number; 0 and none are left out", () => {
    const r = gozlemler("Gözlemler:\n- Paragraf 2: tutar çelişiyor\n1) (paragraf: 5) dayanak yok\n- Sonuç bölümü eksik (paragraf 0)\n- Genel not");
    expect(r.map((x) => x.sira)).toEqual([2, 5]);
    expect(r[0]?.satir).toBe("Paragraf 2: tutar çelişiyor");
  });
});

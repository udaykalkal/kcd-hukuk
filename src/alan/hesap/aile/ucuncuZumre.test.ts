import { describe, expect, it } from "vitest";
import { mirasTanim } from "./miras";

/**
 * 17-K-03 (open question b): third zümre (TMK m.497) when a grandparent is alive. A dead grandparent's half-share goes to his or her
 * descendants (uncles, aunts and their children), which the form cannot name; so unless all four grandparents are alive the tool
 * gives NO result (gizli.test.ts F04 pins the refusals). This pins the one case it does compute, with the worked figures.
 */
const bos = { es: "hayir", altsoy: "0", anne: "olu-yok", baba: "olu-yok" };
const paylar = (r: ReturnType<typeof mirasTanim.hesapla>): string[] => {
  if (!r.ok) throw new Error(`sonuç beklenirdi: ${JSON.stringify(r)}`);
  return (r.sonuc.kalemler ?? []).map((k) => `${k.ad}=${k.deger}`);
};

describe("third zümre with grandparents", () => {
  it("all four alive, no spouse: each takes one quarter", () => {
    expect(paylar(mirasTanim.hesapla({ ...bos, buyukAnne: "2", buyukBaba: "2" }))).toEqual([
      "Anne tarafı büyük ana-baba 1=1/4",
      "Anne tarafı büyük ana-baba 2=1/4",
      "Baba tarafı büyük ana-baba 1=1/4",
      "Baba tarafı büyük ana-baba 2=1/4",
    ]);
  });

  it("all four alive with a spouse: the spouse takes three quarters, each grandparent one sixteenth", () => {
    expect(paylar(mirasTanim.hesapla({ ...bos, es: "evet", buyukAnne: "2", buyukBaba: "2" }))).toEqual([
      "Sağ kalan eş=3/4",
      "Anne tarafı büyük ana-baba 1=1/16",
      "Anne tarafı büyük ana-baba 2=1/16",
      "Baba tarafı büyük ana-baba 1=1/16",
      "Baba tarafı büyük ana-baba 2=1/16",
    ]);
  });

  it("one grandparent missing: no figure, the reason names uncles and aunts", () => {
    for (const [a, b] of [["1", "2"], ["2", "1"], ["1", "0"], ["0", "1"], ["1", "1"]]) {
      const r = mirasTanim.hesapla({ ...bos, buyukAnne: a, buyukBaba: b });
      expect(r.ok, `${a}/${b}`).toBe(false);
      expect(JSON.stringify(r)).toMatch(/amca/i);
    }
  });
});

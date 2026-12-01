import { describe, expect, it } from "vitest";
import { butceProfilden, modelButcesi, VARSAYILAN_BUTCE } from "./modelButcesi";

describe("modelButcesi: how much text a model gets in one request", () => {
  it("an unknown or empty model gets the default 360,000 / 200,000", () => {
    expect(VARSAYILAN_BUTCE).toEqual({ toplam: 360_000, her: 200_000 });
    expect(modelButcesi("")).toEqual(VARSAYILAN_BUTCE);
    expect(modelButcesi("hic-duyulmamis-model")).toEqual(VARSAYILAN_BUTCE);
  });
  it("a model in the table gets its own budget; a copy is returned, not the table's object", () => {
    const tablo = { "kucuk-model": { toplam: 60_000, her: 40_000 } };
    expect(modelButcesi("kucuk-model", tablo)).toEqual({ toplam: 60_000, her: 40_000 });
    expect(modelButcesi("kucuk-model", tablo)).not.toBe(tablo["kucuk-model"]);
  });
  it("a budget from a relay profile (input bytes): leaves room for the rules and the answer, never above the default", () => {
    const b = butceProfilden(1_000_000);
    expect(b.toplam).toBeLessThanOrEqual(360_000);
    expect(b.her).toBeLessThanOrEqual(b.toplam);
    const kucuk = butceProfilden(120_000);
    expect(kucuk.toplam).toBeLessThan(120_000);
    expect(kucuk.toplam).toBeGreaterThan(0);
    expect(kucuk.her).toBeLessThanOrEqual(kucuk.toplam);
    expect(butceProfilden(10)).toEqual({ toplam: 5_000, her: 5_000 });
  });
});

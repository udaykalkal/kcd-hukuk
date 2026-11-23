import { describe, expect, it } from "vitest";
import { sureOnizle } from "./sureOnizleme";

describe("sureOnizle", () => {
  it("stays quiet until a day is typed", () => {
    const bos = sureOnizle("hmk_cevap", "fiziki", "", "2026-11-22");
    expect(bos.buyuk).toBe("—");
    expect(bos.metin).toBe("");
  });

  it("says how to write a day that cannot be read", () => {
    expect(sureOnizle("hmk_cevap", "fiziki", "32.11.2026", "2026-11-22").metin).toBe(
      "Ulaşma gününü GG.AA.YYYY yazın, örnek 22.11.2026.",
    );
  });

  it("shows the safe day the engine already returns", () => {
    const sonuc = sureOnizle("iik_itiraz", "fiziki", "02.11.2026", "2026-11-22");
    expect(sonuc.metin).toBe("");
    expect(sonuc.buyuk).toBe("09.11.2026");
    expect(sonuc.alt).toContain("Kaydedilmedi");
  });
});

import { describe, expect, it } from "vitest";
import { sahteKaynak } from "./sahteKaynak";

describe("sahteKaynak", () => {
  it("?sahte=yonetici makes the made-up person a yönetici (test-only); without it nobody is", async () => {
    const y = await sahteKaynak("?sahte=yonetici").anahtarKasasi?.durum();
    expect(y?.ok && y.deger.yonetici).toBe(true);
    expect(sahteKaynak("").anahtarKasasi).toBeUndefined();
  });
});

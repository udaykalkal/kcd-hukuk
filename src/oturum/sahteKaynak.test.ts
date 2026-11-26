// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { isaretciOku } from "./isaretci";
import { sahteKaynak, sahteKaynakHazir } from "./sahteKaynak";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";

describe("sahteKaynak", () => {
  it("?sahte=yonetici makes the made-up person a yönetici (test-only); without it nobody is", async () => {
    const y = await sahteKaynak("?sahte=yonetici").anahtarKasasi?.durum();
    expect(y?.ok && y.deger.yonetici).toBe(true);
    expect(sahteKaynak("").anahtarKasasi).toBeUndefined();
  });
});

describe("sahteKaynakHazir", () => {
  it("opens with the office already named, as behind the relay", async () => {
    const k = await sahteKaynakHazir("");
    expect(await isaretciOku(k.depo)).toMatchObject({ ok: true, deger: { id: SAHTE_BAGLANTI_DOSYASI } });
  });
});

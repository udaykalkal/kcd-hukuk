import { describe, expect, it } from "vitest";
import { buroAktarici } from "./buro";
import type { Getir } from "./oauth";

const getir = (status: number, govde: unknown, iz: unknown[] = []): Getir => async (url, secenek) => {
  iz.push([url, JSON.parse(String(secenek?.body ?? "null"))]);
  return { status, json: async () => govde } as Awaited<ReturnType<Getir>>;
};

describe("the page's calls to Büro ekle", () => {
  it("posts what is asked and reads Google's answer back", async () => {
    const iz: unknown[] = [];
    const k = buroAktarici(getir(200, { ok: true, ad: "Takvim", yazilir: false }, iz));
    expect(await k.takvimDene("a@b.com")).toEqual({ ok: true, deger: { ad: "Takvim", yazilir: false } });
    await k.klasorDene("adres", "sablon", "YDN");
    await k.anahtar({ kod: "YDN", kapali: true });
    expect(iz).toEqual([
      ["/aktarici/buro", { is: "takvim-dene", takvim: "a@b.com" }],
      ["/aktarici/buro", { is: "klasor-dene", adres: "adres", tur: "sablon", kod: "YDN" }],
      ["/aktarici/buro", { is: "anahtar", kod: "YDN", kapali: true }],
    ]);
  });

  it("a refusal keeps its code and says which box it is about", async () => {
    const k = buroAktarici(getir(409, { ok: false, kod: "buro_klasor_bagli", neden: "muvekkil" }));
    expect(await k.kaydet({ yeni: true, kod: "YDN", ad: "x", renk: "#000000", klasorYazma: true })).toMatchObject({ ok: false, kod: "buro_klasor_bagli", p: { neden: "muvekkil" } });
  });

  it("not the administrator, a refusal the page has no words for, and no network", async () => {
    expect(await buroAktarici(getir(403, { ok: false, kod: "yonetici_degil" })).takvimDene("x")).toMatchObject({ ok: false, kod: "db_yonetici_degil" });
    expect((await buroAktarici(getir(500, null)).takvimDene("x")).ok).toBe(false);
    const kopuk: Getir = async () => {
      throw new Error("yok");
    };
    expect(await buroAktarici(kopuk).takvimDene("x")).toMatchObject({ ok: false, kod: "baglanti_yok" });
  });
});

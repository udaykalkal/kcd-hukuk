import { describe, expect, it } from "vitest";
import { aktariciDurumu, sheetsAktarici } from "./aktarici";
import type { Getir } from "./oauth";

const yanit = (status: number, govde: unknown) => ({ status, json: async () => govde });

describe("aktarıcı", () => {
  it("durum: yalnız açık bir evet aktarıcıdır", async () => {
    expect(await aktariciDurumu(async () => yanit(200, { aktarici: true, giris: true, baglanti: "abc" }))).toEqual({ giris: true, baglanti: "abc", kisi: null });
    expect(await aktariciDurumu(async () => yanit(200, { aktarici: true, kisi: "a@example.test" }))).toEqual({ giris: false, baglanti: null, kisi: "a@example.test" });
    expect(await aktariciDurumu(async () => yanit(404, {}))).toBeNull();
    expect(await aktariciDurumu(async () => yanit(200, { baska: 1 }))).toBeNull();
    expect(
      await aktariciDurumu(async () => ({
        status: 200,
        json: async () => {
          throw new Error("html");
        },
      })),
    ).toBeNull();
    expect(
      await aktariciDurumu(async () => {
        throw new Error("ağ");
      }),
    ).toBeNull();
  });

  it("Sheets istekleri aktarıcıya gider, Google'a doğrudan gitmez", async () => {
    const adresler: string[] = [];
    const getir: Getir = async (url) => {
      adresler.push(url);
      return yanit(200, { values: [["x"]] });
    };
    const s = await sheetsAktarici(getir).oku("dosya1", "A1");
    expect(s).toEqual({ ok: true, deger: [["x"]] });
    expect(adresler).toEqual(["/aktarici/sheets/v4/spreadsheets/dosya1/values/A1"]);
  });

  it("aktarıcıda giriş yoksa giris_yok", async () => {
    const s = await sheetsAktarici(async () => yanit(401, { kod: "giris_yok" })).oku("dosya1", "A1");
    expect(s).toMatchObject({ ok: false, kod: "giris_yok" });
  });
});

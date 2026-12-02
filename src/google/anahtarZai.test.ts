import { describe, expect, it } from "vitest";
import { anahtarDene, modelAktarici, modelSecenekleri } from "./aktarici";
import { hataMetni } from "../cekirdek/hata";

const yanit = (status: number, govde: unknown) => ({ status, json: async () => govde });

describe("ikinci anahtar: Z.AI", () => {
  it("modelSecenekleri: bir anahtarın ücretsiz modelleri sayfaya ulaşır", async () => {
    const s = await modelSecenekleri(async () => yanit(200, { saglayici: "zai", modeller: [], gruplar: [{ anahtar: "ofis:z", kapsam: "ofis", saglayici: "zai", modeller: ["glm-4.7-flash"], ucretsiz: ["glm-4.7-flash"] }] }));
    expect(s).toMatchObject({ ok: true, deger: { gruplar: [{ ucretsiz: ["glm-4.7-flash"] }] } });
  });

  it("Dene: yalnız ücretsiz deneme istenir; denenemeyen sağlayıcı bunu söyler; ret sağlayıcının sözünü taşır", async () => {
    const govdeler: unknown[] = [];
    const r = await anahtarDene(async (_u, init) => (govdeler.push(JSON.parse(init.body ?? "{}")), yanit(200, { denenemedi: true })), { anahtar: "ofis:z", ucretsiz: true } as never);
    expect(govdeler).toEqual([{ anahtar: "ofis:z", ucretsiz: true }]);
    expect(r).toEqual({ ok: true, deger: { model: "", denenemedi: true } });
    expect(await anahtarDene(async () => yanit(401, { kod: "anahtar_red", ayrinti: "Authentication failed" }), { anahtar: "ofis:z", ucretsiz: true } as never)).toEqual({ ok: false, kod: "anahtar_red", p: { ayrinti: "Authentication failed" } });
  });

  it("soru: boş bakiye sınır gibi söylenmez; ret nedenini söyler ve ne yapılacağını", async () => {
    const host = modelAktarici(async () => ({ status: 429, json: async () => ({ kod: "bakiye_yok" }) }) as never);
    await expect(host.sample("x", {} as never)).rejects.toThrow("bakiye_yok");
    expect(hataMetni("bakiye_yok")).toMatch(/ücretsiz/);
    const red = hataMetni("anahtar_red", { ayrinti: "Authentication failed" });
    expect(red).toMatch(/Authentication failed/);
    expect(red).toMatch(/Anahtarı yenile/);
    expect(hataMetni("anahtar_red")).toBe("Anahtar kabul edilmedi.");
  });
});

describe("Command Code (documented shapes, not observed)", () => {
  it("kredi yok: anahtar yanlış denmez; ne yapılacağı söylenir; anahtar_red ayrı kalır", async () => {
    const m = hataMetni("kredi_yok");
    expect(m).toMatch(/anahtar doğru/i);
    expect(m).toMatch(/kredi/);
    expect(m).not.toMatch(/kabul edilmedi/);
    const host = modelAktarici(async () => ({ status: 502, json: async () => ({ kod: "kredi_yok" }) }) as never);
    await expect(host.sample("x", {} as never)).rejects.toThrow("kredi_yok");
    expect(await anahtarDene(async () => yanit(502, { kod: "kredi_yok", ayrinti: "Go plan has no credits" }), { anahtar: "ofis:c", ucretsiz: true } as never)).toEqual({ ok: false, kod: "kredi_yok", p: { ayrinti: "Go plan has no credits" } });
    expect(hataMetni("anahtar_red", { ayrinti: "Invalid API key" })).toMatch(/Studio/);
  });
});

import { describe, expect, it } from "vitest";
import { roller } from "../../../oturum/asistanModeller";
import { ofisModelleri } from "./RollerKarti";
import { ayarMetni } from "./rolDuzenle";

describe("ikinci anahtar: Z.AI, roller", () => {
  it("Z.AI bir rolün sağlayıcısı olarak kabul edilir; başka adresli anahtar adayda anahtarını da taşır", () => {
    const m = { baglanti: { ayarlar: { asistanModelleri: { roller: [{ id: "a", ad: "A", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "diger", model: "m", ucretli: true, anahtar: "ofis:b2" }] }] } } } } as never;
    expect(roller(m)[0]!.adaylar[0]).toMatchObject({ saglayici: "diger", anahtar: "ofis:b2" });
  });

  it("ofis modelleri: Z.AI kendi adıyla gelir, başka adresli anahtarın modeli anahtarını da söyler, ücretsizler işaretlidir", () => {
    const g = (anahtar: string, saglayici: string, modeller: string[], ucretsiz?: string[]) => ({ anahtar, kapsam: "ofis" as const, ad: "", saglayici, son4: "", varsayilan: "", modeller, ...(ucretsiz ? { ucretsiz } : {}) });
    const s = ofisModelleri([g("ofis:z", "zai", ["glm-4.7-flash", "glm-5.4"], ["glm-4.7-flash"]), g("ofis:d1", "diger", ["m"]), g("ofis:d2", "diger", ["m"])]);
    expect(s.filter((x) => x.aday.saglayici === "zai").map((x) => x.aday.model)).toEqual(["glm-4.7-flash", "glm-5.4"]);
    expect(s.find((x) => x.aday.model === "glm-4.7-flash")!.ek).toMatch(/ücretsiz/i);
    expect(s.find((x) => x.aday.model === "glm-5.4")!.ek).not.toMatch(/ücretsiz/i);
    // two keys of "another address" with the same model name are two entries, each naming its key
    expect(s.filter((x) => x.aday.saglayici === "diger").map((x) => (x.aday as { anahtar?: string }).anahtar)).toEqual(["ofis:d1", "ofis:d2"]);
  });

  it("ayar metni başka adresli adayın anahtarını yazar, bilinen sağlayıcıdakini yazmaz", () => {
    const yaz = JSON.parse(ayarMetni([{ id: "r", ad: "R", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "diger", model: "m", ucretli: true, anahtar: "ofis:d2" }, { saglayici: "zai", model: "glm-4.7-flash", ucretli: false, anahtar: "ofis:z" }] }], () => "")) as { roller: { adaylar: Record<string, unknown>[] }[] };
    expect(yaz.roller[0]!.adaylar[0]).toMatchObject({ anahtar: "ofis:d2" });
    expect(yaz.roller[0]!.adaylar[1]).not.toHaveProperty("anahtar");
  });
});

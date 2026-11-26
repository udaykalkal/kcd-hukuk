import { describe, expect, it } from "vitest";
import { asistanModelAdi, asistanSecenekleri, varsayilanModel } from "./asistanModeller";
import type { Magaza } from "./baglan";

const magaza = (ayarlar: Record<string, unknown>): Magaza => ({ baglanti: { ayarlar } }) as unknown as Magaza;
const H = { anahtar: "ofis:1", model: "model-hizli" };
const A = { anahtar: "ofis:1", model: "model-guclu" };

describe("asistanSecenekleri", () => {
  it("offers the two names the office gave, fast first", () => {
    expect(asistanSecenekleri(magaza({ asistanModelleri: { ayrintili: A, hizli: H } }))).toEqual([
      { id: "hizli", ad: "Hızlı", ...H },
      { id: "ayrintili", ad: "Ayrıntılı", ...A },
    ]);
  });

  it("offers only what is set, and nothing when the office set nothing or the value is broken", () => {
    expect(asistanSecenekleri(magaza({ asistanModelleri: { hizli: H } })).map((x) => x.id)).toEqual(["hizli"]);
    expect(asistanSecenekleri(magaza({}))).toEqual([]);
    expect(asistanSecenekleri(null)).toEqual([]);
    expect(asistanSecenekleri(magaza({ asistanModelleri: { hizli: { anahtar: "", model: "m" }, ayrintili: "x" } }))).toEqual([]);
    expect(asistanSecenekleri(magaza({ asistanModelleri: "x" }))).toEqual([]);
  });
});

describe("asistanModelAdi", () => {
  it("names a model by the office's word when it is one of the two, else null", () => {
    const m = magaza({ asistanModelleri: { hizli: H, ayrintili: A } });
    expect(asistanModelAdi(m, "model-guclu")).toBe("Ayrıntılı");
    expect(asistanModelAdi(m, "baska")).toBeNull();
  });
});

describe("varsayilanModel", () => {
  it("keeps the person's own choice, and falls back to the office's Hızlı (then Ayrıntılı) when the person chose none", () => {
    const m = magaza({ asistanModelleri: { hizli: H, ayrintili: A } });
    expect(varsayilanModel({ model: "kendi", anahtar: "k" }, m)).toEqual({ model: "kendi", anahtar: "k" });
    expect(varsayilanModel({ model: "", anahtar: "" }, m)).toEqual({ model: "model-hizli", anahtar: "ofis:1" });
    expect(varsayilanModel({ model: "", anahtar: "" }, magaza({ asistanModelleri: { ayrintili: A } }))).toEqual({ model: "model-guclu", anahtar: "ofis:1" });
    expect(varsayilanModel({ model: "", anahtar: "" }, magaza({}))).toEqual({ model: "", anahtar: "" });
    expect(varsayilanModel({ model: "", anahtar: "" }, null)).toEqual({ model: "", anahtar: "" });
  });
});

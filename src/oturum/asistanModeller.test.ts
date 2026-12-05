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
  it("keeps the person's own choice, and otherwise answers with the office's Ayrıntılı, also over an old choice of Hızlı (05.12.2026)", () => {
    const m = magaza({ asistanModelleri: { hizli: H, ayrintili: A } });
    const buro = { model: "model-guclu", anahtar: "ofis:1" };
    expect(varsayilanModel({ model: "kendi", anahtar: "k" }, m)).toEqual({ model: "kendi", anahtar: "k" });
    expect(varsayilanModel({ model: "", anahtar: "" }, m)).toEqual(buro);
    expect(varsayilanModel({ model: "model-hizli", anahtar: "ofis:1" }, m)).toEqual(buro);
    expect(varsayilanModel({ model: "", anahtar: "" }, magaza({ asistanModelleri: { hizli: H } }))).toEqual({ model: "model-hizli", anahtar: "ofis:1" });
    expect(varsayilanModel({ model: "", anahtar: "" }, magaza({}))).toEqual({ model: "", anahtar: "" });
    expect(varsayilanModel({ model: "", anahtar: "" }, null)).toEqual({ model: "", anahtar: "" });
  });
});

// ---- 19-K-01: roles (contract C-rol) ----
import { istekRolu, rolDegeri, rolKimligi, rolModelAdi, rolSecenekleri, roller, rolleriDogrula, rolIstegi } from "./asistanModeller";

const yeni = (r: unknown[]) => magaza({ asistanModelleri: { roller: r } });
const adayA = { saglayici: "anthropic", model: "claude-x", ucretli: false };

describe("roller (19-K-01)", () => {
  it("reads the new form and keeps the order", () => {
    const m = yeni([
      { id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [adayA] },
      { id: "derin", ad: "Derin", varsayilanEfor: "high", adaylar: [adayA, { saglayici: "openai", model: "g", ucretli: true }] },
    ]);
    expect(roller(m).map((r) => [r.id, r.varsayilanEfor, r.adaylar.length])).toEqual([["hizli", "low", 1], ["derin", "high", 2]]);
  });

  it("converts the old setting on every read: hizli and ayrintili become roles, a candidate is paid until marked free", () => {
    const r = roller(magaza({ asistanModelleri: { ayrintili: A, hizli: H } }));
    expect(r.map((x) => [x.id, x.ad, x.varsayilanEfor])).toEqual([["hizli", "Hızlı", "ise_gore"], ["ayrintili", "Ayrıntılı", "high"]]);
    expect(r[0]!.adaylar).toEqual([{ saglayici: "diger", model: "model-hizli", ucretli: true, anahtar: "ofis:1" }]);
  });

  it("two roles on one model are two distinct choices, the deep one first", () => {
    const m = yeni([
      { id: "a", ad: "Hızlı", varsayilanEfor: "low", adaylar: [adayA] },
      { id: "b", ad: "Düşünen", varsayilanEfor: "high", adaylar: [adayA] },
    ]);
    const s = rolSecenekleri(m);
    expect(s.map((x) => x.deger)).toEqual(["rol:b", "rol:a"]);
    expect(new Set(s.map((x) => x.deger)).size).toBe(2);
  });

  it("a model entry is Ücretli unless the administrator marked it free", () => {
    const r = roller(yeni([{ id: "a", ad: "A", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "m" }, { saglayici: "groq", model: "n", ucretli: false }] }]));
    expect(r[0]!.adaylar.map((c) => c.ucretli)).toEqual([true, false]);
    expect(rolSecenekleri(yeni([{ id: "a", ad: "A", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "m" }] }]))[0]!.ucretli).toBe(true);
  });

  it("skips broken roles and returns none for a broken setting", () => {
    expect(roller(yeni([{ id: "bad id!", ad: "x", varsayilanEfor: "low", adaylar: [adayA] }, { id: "ok", ad: "", varsayilanEfor: "zz", adaylar: [adayA] }, { id: "bos", ad: "B", varsayilanEfor: "low", adaylar: [] }]))).toEqual([]);
    expect(roller(magaza({ asistanModelleri: "x" }))).toEqual([]);
    expect(roller(null)).toEqual([]);
  });

  it("value helpers: rol:<id> round-trips, names are the office's words", () => {
    expect(rolDegeri("hizli")).toBe("rol:hizli");
    expect(rolKimligi("rol:hizli")).toBe("hizli");
    expect(rolKimligi("claude-x")).toBeNull();
    const m = yeni([{ id: "a", ad: "Dilekçe", varsayilanEfor: "low", adaylar: [adayA] }, { id: "ayrintili", ad: "Ayrıntılı", varsayilanEfor: "high", adaylar: [adayA] }]);
    expect(rolModelAdi(m, "rol:a")).toBe("Dilekçe");
    expect(rolModelAdi(m, "rol:ayrintili")).toBe("Büro modeli");
    expect(rolModelAdi(m, "rol:zz")).toBeNull();
  });

  it("the request names the role and never a key or model", () => {
    expect(rolIstegi("rol:a")).toEqual({ rol: "a" });
    expect(rolIstegi("claude-x")).toBeNull();
  });

  it("validates the written setting: new form, old form, nothing else", () => {
    expect(rolleriDogrula({ roller: [{ id: "a", ad: "A", varsayilanEfor: "ise_gore", adaylar: [adayA] }] })).toBe(true);
    expect(rolleriDogrula({ hizli: H })).toBe(true);
    expect(rolleriDogrula({ roller: [{ id: "a", ad: "A", varsayilanEfor: "x", adaylar: [adayA] }] })).toBe(false);
    expect(rolleriDogrula({ roller: [{ id: "a", ad: "A", varsayilanEfor: "low", adaylar: [{ saglayici: "yok", model: "m" }] }] })).toBe(false);
    expect(rolleriDogrula({ roller: new Array(13).fill({ id: "a", ad: "A", varsayilanEfor: "low", adaylar: [adayA] }) })).toBe(false);
    expect(rolleriDogrula("x")).toBe(false);
  });
});

describe("the deep role answers (05.12.2026)", () => {
  const r = (id: string, varsayilanEfor = "ise_gore") => ({ id, ad: id, varsayilanEfor, adaylar: [adayA] });

  it("Ayrıntılı answers when nothing is chosen, and Hızlı is neither offered nor sent any more", () => {
    const m = yeni([r("hizli"), r("ayrintili", "high"), r("dilekce")]);
    expect(rolSecenekleri(m).map((x) => x.id)).toEqual(["ayrintili", "dilekce"]);
    expect(istekRolu({ model: "" }, m)).toBe("ayrintili");
    expect(istekRolu({ model: "rol:hizli" }, m)).toBe("ayrintili");
    expect(istekRolu({ model: "rol:dilekce" }, m)).toBe("dilekce");
    expect(roller(m).map((x) => x.id)).toContain("hizli"); // the office's setting itself is not touched
  });

  it("without a role called ayrintili, the one once set to Derin answers, else the first; nothing is hidden", () => {
    expect(istekRolu({ model: "" }, yeni([r("a"), r("b", "high")]))).toBe("b");
    expect(istekRolu({ model: "" }, yeni([r("hizli"), r("b")]))).toBe("hizli");
    expect(rolSecenekleri(yeni([r("hizli"), r("b", "high")])).map((x) => x.id)).toEqual(["b", "hizli"]);
  });
});

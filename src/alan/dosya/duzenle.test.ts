import { describe, expect, it } from "vitest";
import { dosyaAlanDuzenle, type DosyaDuzenleGirdi } from "./komut";
import { SABIT, SEKME, baglam, hucreler } from "./sahteDepo";

const G = (p: Partial<DosyaDuzenleGirdi>): DosyaDuzenleGirdi => ({ komutId: "k1", dosya: "D-0118", alan: "karsi", deger: "Deneme Ltd. Şti.", ...p });
const kod = (r: ReturnType<typeof dosyaAlanDuzenle>) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });
function plan(r: ReturnType<typeof dosyaAlanDuzenle>) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}

describe("dosyaAlanDuzenle: plan", () => {
  it("the other side follows on the future hearing", () => {
    const r = plan(dosyaAlanDuzenle(baglam(), G({})));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ karsi: ["Deneme Ltd", "Deneme Ltd. Şti."] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({ davali: ["Deneme Ltd", "Deneme Ltd. Şti."] });
    expect(r.plan.kirli).toEqual([{ dosya: "fDur", sekmeId: SEKME.durusma, kayitNo: "E-0501-k2" }]);
  });

  it("moving to another müvekkil changes the label, both counts and the mirrored party", () => {
    const r = plan(dosyaAlanDuzenle(baglam(), G({ alan: "m", deger: "M-0009" })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ muvekkilNo: ["M-0007", "M-0009"], muvekkil: ["Kurgu Ltd", "Örnek Yapı A.Ş."] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "1"], toplam: ["3", "2"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0009")).toEqual({ derdest: ["0", "1"], toplam: ["0", "1"] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({ davaci: ["Kurgu Ltd", "Örnek Yapı A.Ş."] });
  });

  it("changes the lawyer in charge and nothing else", () => {
    const r = plan(dosyaAlanDuzenle(baglam(), G({ alan: "sorumlu", deger: "SK" })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sorumlu: ["AY", "SK"] });
    expect(r.plan.kirli).toEqual([]);
  });

  it("a past hearing is never rewritten", () => {
    const durusma = [...SABIT.durusma, { kayit: "E-0400-k2", dosya: "D-0118", tarih: "01.10.2026", davaci: "Kurgu Ltd", davali: "Deneme Ltd", mahkeme: "İst. 3. Asliye Hukuk" }];
    const r = plan(dosyaAlanDuzenle(baglam({ durusma }), G({ deger: "X" })));
    expect(hucreler(r.plan, SEKME.durusma, "E-0400-k2")).toEqual({});
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({ davali: ["Deneme Ltd", "X"] });
  });

  it("a hearing that no longer shows the old value is left alone", () => {
    const durusma = [{ ...(SABIT.durusma[0] ?? {}), davali: "Elle yazılmış" }];
    const r = plan(dosyaAlanDuzenle(baglam({ durusma }), G({ deger: "X" })));
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({});
    expect(r.plan.kirli).toEqual([]);
  });

  it("the court changes the mahkeme of the future hearing", () => {
    const r = plan(dosyaAlanDuzenle(baglam(), G({ alan: "merci", deger: "İst. 7. Asliye Hukuk" })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ merci: ["İst. 3. Asliye Hukuk", "İstanbul 7. Asliye Hukuk"] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({ mahkeme: ["İst. 3. Asliye Hukuk", "İstanbul 7. Asliye Hukuk"] });
  });

  it("money goes in as the lawyer reads it", () => {
    const r = plan(dosyaAlanDuzenle(baglam(), G({ alan: "davaDegeri", deger: 1000050 })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ davaDegeri: ["", "10.000,50"] });
  });
});

describe("dosyaAlanDuzenle: refusals", () => {
  const tablo: [string, Partial<DosyaDuzenleGirdi>, { kod: string; alanlar?: string[] }][] = [
    ["status by hand", { alan: "durum", deger: "İstinaf" }, { kod: "durum_olaylarla", alanlar: ["durum"] }],
    ["a derived cell", { alan: "durusmaTarihi", deger: "x" }, { kod: "alan_salt_okunur", alanlar: ["durusmaTarihi"] }],
    ["a column of another kind", { alan: "alacak", deger: 100 }, { kod: "alan_bu_turde_yok", alanlar: ["alacak"] }],
    ["empty müvekkil", { alan: "m", deger: "" }, { kod: "zorunlu_alan", alanlar: ["m"] }],
    ["unknown müvekkil", { alan: "m", deger: "M-0099" }, { kod: "kayit_yok", alanlar: ["m"] }],
    ["another büro", { alan: "buro", deger: "AYH" }, { kod: "buro_dosyasi_farkli", alanlar: ["buro"] }],
    ["the same value", { deger: "Deneme Ltd" }, { kod: "degisiklik_yok" }],
    ["unknown dosya", { dosya: "D-0999" }, { kod: "kayit_yok" }],
    ["fractional money", { alan: "davaDegeri", deger: 10.5 }, { kod: "para_ondalik", alanlar: ["davaDegeri"] }],
    ["a T.C. number", { deger: "Ali 12345678901" }, { kod: "tc_kimlik_yasak", alanlar: ["karsi"] }],
    ["someone outside the team", { alan: "sorumlu", deger: "ZZ" }, { kod: "gecersiz_secim", alanlar: ["sorumlu"] }],
    ["an empty court", { alan: "merci", deger: "  " }, { kod: "zorunlu_alan", alanlar: ["merci"] }],
  ];
  it.each(tablo)("%s", (_ad, girdi, beklenen) => {
    const s = kod(dosyaAlanDuzenle(baglam(), G(girdi)));
    expect(s.kod).toBe(beklenen.kod);
    if (beklenen.alanlar) expect(s.alanlar).toEqual(beklenen.alanlar);
  });
});

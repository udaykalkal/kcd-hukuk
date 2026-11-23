import { describe, expect, it } from "vitest";
import { SABIT, SEKME, baglam, hucreler } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { birlestirmeOnizle, muvekkilBirlestir } from "./birlestir";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });

/** M-0009 "Örnek Yapı A.Ş." owns D-0150 and is named by note N-0003-k2. */
const D0150 = { kayit: "D-0150", buro: "KCD", durum: "Derdest", merci: "İst. 1. Asliye", muvekkil: "Örnek Yapı A.Ş.", muvekkilNo: "M-0009" };
const NOT = { sekme: "notlar", dosya: "fUyg", sekmeId: 9, kayitNo: "N-0003-k2", alan: "kayit", numaralar: ["M-0009"], ham: "M-0009", etiket: null };
const dolu = (p: object = {}) => ({ dava: [...SABIT.dava, D0150], digerReferanslar: [NOT], ...p });
const imzaAl = (ctx: ReturnType<typeof baglam>) => birlestirmeOnizle(ctx.depo, "M-0007", "M-0009").imza;

describe("birlestirmeOnizle", () => {
  it("lists every cell that names the absorbed client, and the list's signature changes with it", () => {
    const o = birlestirmeOnizle(baglam(dolu()).depo, "M-0007", "M-0009");
    expect(o.satirlar).toEqual([{ sekme: "DAVALAR", kayitNo: "D-0150", alan: "muvekkilNo" }, { sekme: "notlar", kayitNo: "N-0003-k2", alan: "kayit" }]);
    expect(birlestirmeOnizle(baglam({ dava: SABIT.dava }).depo, "M-0007", "M-0009").imza).not.toBe(o.imza);
    expect(birlestirmeOnizle(baglam(dolu()).depo, "M-0007", "M-0009").imza).toBe(o.imza);
  });
  it("an old per-client masraf tab blocks the merge", () => {
    expect(birlestirmeOnizle(baglam({ eskiMasraf: ["M-0009"] }).depo, "M-0007", "M-0009").engel).toBe("eski_masraf_sekmesi");
  });
});

describe("muvekkilBirlestir", () => {
  it("moves every link and label, keeps the name, retires the absorbed row last, and counts both clients' dosyalar", () => {
    const ctx = baglam(dolu());
    const r = plan(muvekkilBirlestir(ctx, { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: imzaAl(ctx) }));
    expect(hucreler(r.plan, SEKME.dava, "D-0150")).toEqual({ muvekkilNo: ["M-0009", "M-0007"], muvekkil: ["Örnek Yapı A.Ş.", "Kurgu Ltd"] });
    expect(hucreler(r.plan, 9, "N-0003-k2")).toEqual({ kayit: ["M-0009", "M-0007"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ digerAdlar: ["", "Örnek Yapı A.Ş."], derdest: ["2", "3"], toplam: ["3", "4"] });
    const son = r.plan.adimlar.at(-1);
    expect(son).toMatchObject({ tur: "sil", mod: "silinenler", neden: "BİRLEŞTİ → M-0007", ref: { sekmeId: SEKME.muvekkil, kayitNo: "M-0009" } });
    expect(r.plan.adimlar.findIndex((a) => a.tur === "yaz" && a.ref.kayitNo === "M-0007")).toBeGreaterThan(r.plan.adimlar.findIndex((a) => a.tur === "yaz" && a.ref.kayitNo === "D-0150"));
  });

  it("a dosya that lists both clients ends with one, and the staying client's own 'different people' list loses the absorbed one", () => {
    const dava = [...SABIT.dava, { ...D0150, muvekkilNo: "M-0007; M-0009" }];
    const muvekkil = [{ ...(SABIT.muvekkil[0] ?? {}), farkliKisiler: "M-0009" }, ...SABIT.muvekkil.slice(1)];
    const ctx = baglam({ dava, muvekkil });
    const r = plan(muvekkilBirlestir(ctx, { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: imzaAl(ctx) }));
    expect(hucreler(r.plan, SEKME.dava, "D-0150").muvekkilNo).toEqual(["M-0007; M-0009", "M-0007"]);
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007").farkliKisiler).toEqual(["M-0009", ""]);
  });

  it("does not repeat a name the staying client already has", () => {
    const muvekkil = [{ ...(SABIT.muvekkil[0] ?? {}), digerAdlar: "örnek yapı a.ş." }, ...SABIT.muvekkil.slice(1)];
    const ctx = baglam({ ...dolu(), muvekkil });
    const r = plan(muvekkilBirlestir(ctx, { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: imzaAl(ctx) }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007").digerAdlar).toBeUndefined();
  });

  it("a client with no row anywhere: only the name, the retirement and no count change", () => {
    const ctx = baglam();
    const r = plan(muvekkilBirlestir(ctx, { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: imzaAl(ctx) }));
    expect(r.plan.adimlar).toHaveLength(2);
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ digerAdlar: ["", "Örnek Yapı A.Ş."] });
  });

  const tablo: [string, () => KomutSonuc, string, string[]?][] = [
    ["an older preview", () => muvekkilBirlestir(baglam(dolu()), { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: "eski" }), "liste_degisti"],
    ["the same client twice", () => muvekkilBirlestir(baglam(), { komutId: "k", kalan: "M-0007", yutulan: "M-0007", imza: "x" }), "ayni_kayit"],
    ["a passive staying client", () => muvekkilBirlestir(baglam({ muvekkil: [{ ...(SABIT.muvekkil[0] ?? {}), durum: "Pasif" }, ...SABIT.muvekkil.slice(1)] }), { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: "x" }), "pasif_kayit", ["kalan"]],
    ["an old masraf tab", () => muvekkilBirlestir(baglam({ eskiMasraf: ["M-0009"] }), { komutId: "k", kalan: "M-0007", yutulan: "M-0009", imza: "x" }), "eski_masraf_sekmesi"],
    ["an unknown client", () => muvekkilBirlestir(baglam(), { komutId: "k", kalan: "M-0007", yutulan: "M-0099", imza: "x" }), "kayit_yok"],
  ];
  it.each(tablo)("refuses %s", (_ad, calistir, beklenen, alanlar) => {
    const s = kod(calistir());
    expect(s.kod).toBe(beklenen);
    if (alanlar) expect(s.alanlar).toEqual(alanlar);
  });
});

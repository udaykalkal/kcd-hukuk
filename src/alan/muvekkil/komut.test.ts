import { describe, expect, it } from "vitest";
import { SABIT, SEKME, baglam, eklenen, hucreler, type Satir } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { farkliKisiler, muvekkilAktifYap, muvekkilAlanDuzenle, muvekkilEkle, muvekkilKlasorBagla, muvekkilPasifYap } from "./komut";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });
const m7 = (p: Satir = {}): Satir[] => [{ ...(SABIT.muvekkil[0] ?? {}), ...p }, ...SABIT.muvekkil.slice(1)];

describe("muvekkilEkle", () => {
  it("adds the next M- number with the office defaults", () => {
    const r = plan(muvekkilEkle(baglam(), { komutId: "k", ad: "Mavi Gıda A.Ş.", tur: "Tüzel kişi", vkn: "0123456789", eposta: "a@b.com" }));
    expect(eklenen(r.plan, SEKME.muvekkil)).toEqual({
      kayitNo: "M-0010",
      degerler: { kayit: "M-0010", ad: "Mavi Gıda A.Ş.", tur: "Tüzel kişi", buro: "KCD", durum: "Aktif", sorumlu: "AY", eposta: "a@b.com", vergi: "0123456789", derdest: "0", toplam: "0", kaynak: "uygulama" },
    });
    expect(r.plan.kirli).toEqual([{ dosya: "fMuv", sekmeId: SEKME.muvekkil, kayitNo: "M-0010" }]);
  });

  it("a person is the default kind", () => {
    const r = plan(muvekkilEkle(baglam(), { komutId: "k", ad: "Ali Veli" }));
    expect(eklenen(r.plan, SEKME.muvekkil)?.degerler.tur).toBe("Gerçek kişi");
  });

  const tablo: [string, Parameters<typeof muvekkilEkle>[1], string, string[]?][] = [
    ["an empty name", { komutId: "k", ad: "" }, "zorunlu_alan", ["ad"]],
    ["an unknown kind", { komutId: "k", ad: "X", tur: "Şirket" }, "gecersiz_secim", ["tur"]],
    ["a broken e-mail", { komutId: "k", ad: "X", eposta: "a@b" }, "gecersiz_eposta"],
    ["a vergi no for a person", { komutId: "k", ad: "X", tur: "Gerçek kişi", vkn: "0123456789" }, "alan_bu_turde_yok", ["vkn"]],
    ["a short vergi no", { komutId: "k", ad: "X", tur: "Tüzel kişi", vkn: "12345" }, "gecersiz_vkn"],
    ["a T.C. number", { komutId: "k", ad: "Ali Veli", adres: "Sok. 12345678901 No" }, "tc_kimlik_yasak", ["adres"]],
    ["an unknown büro", { komutId: "k", ad: "X", buro: "ZZZ" }, "gecersiz_secim", ["buro"]],
  ];
  it.each(tablo)("refuses %s", (_ad, g, beklenen, alanlar) => {
    const s = kod(muvekkilEkle(baglam(), g));
    expect(s.kod).toBe(beklenen);
    if (alanlar) expect(s.alanlar).toEqual(alanlar);
  });

  it("the same name in any case asks for a typed confirmation, then names the existing one", () => {
    const s = kod(muvekkilEkle(baglam(), { komutId: "k", ad: "KURGU LTD" }));
    expect(s).toMatchObject({ kod: "mukerrer_onay_gerekli", p: { kayitNo: "M-0007" } });
    const r = plan(muvekkilEkle(baglam(), { komutId: "k", ad: "KURGU LTD", kuskuOnay: true }));
    expect(r.etkinlik).toContain("mükerrer olduğu onaylandı (M-0007 ile aynı ad)");
  });

  it("an other name counts as the same name", () => {
    const ctx = baglam({ muvekkil: m7({ digerAdlar: "Kurgu Limited" }) });
    expect(kod(muvekkilEkle(ctx, { komutId: "k", ad: "kurgu limited" }))).toMatchObject({ kod: "mukerrer_onay_gerekli", p: { kayitNo: "M-0007" } });
  });
});

describe("muvekkilAlanDuzenle", () => {
  it("a new name keeps the old one as an other name and follows on the labels and the future hearing", () => {
    const r = plan(muvekkilAlanDuzenle(baglam(), { komutId: "k", m: "M-0007", alan: "ad", deger: "Kurgu Limited" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ ad: ["Kurgu Ltd", "Kurgu Limited"], digerAdlar: ["", "Kurgu Ltd"] });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ muvekkil: ["Kurgu Ltd", "Kurgu Limited"] });
    expect(hucreler(r.plan, SEKME.icra, "D-0120")).toEqual({ muvekkil: ["Kurgu Ltd", "Kurgu Limited"] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0501-k2")).toEqual({ davaci: ["Kurgu Ltd", "Kurgu Limited"] });
    expect(r.plan.kirli).toEqual([{ dosya: "fDur", sekmeId: SEKME.durusma, kayitNo: "E-0501-k2" }]);
  });

  it("does not add the old name when it is already an other name in any case", () => {
    const ctx = baglam({ muvekkil: m7({ digerAdlar: "kurgu ltd" }) });
    const r = plan(muvekkilAlanDuzenle(ctx, { komutId: "k", m: "M-0007", alan: "ad", deger: "Kurgu Limited" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ ad: ["Kurgu Ltd", "Kurgu Limited"] });
  });

  it("a plain field is one cell", () => {
    const r = plan(muvekkilAlanDuzenle(baglam(), { komutId: "k", m: "M-0007", alan: "tel", deger: "0212 000 00 00" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ telefon: ["", "0212 000 00 00"] });
    expect(r.plan.kirli).toEqual([]);
  });

  const tablo: [string, Satir[] | undefined, Parameters<typeof muvekkilAlanDuzenle>[1], string, Record<string, string>?][] = [
    ["a status by hand", undefined, { komutId: "k", m: "M-0007", alan: "durum", deger: "Pasif" }, "durum_ayri_komut"],
    ["a derived column", undefined, { komutId: "k", m: "M-0007", alan: "listeNotu", deger: "x" }, "alan_salt_okunur"],
    ["a count", undefined, { komutId: "k", m: "M-0007", alan: "derdest", deger: "9" }, "alan_salt_okunur"],
    ["an empty name", undefined, { komutId: "k", m: "M-0007", alan: "ad", deger: "" }, "zorunlu_alan"],
    ["another client's name", undefined, { komutId: "k", m: "M-0007", alan: "ad", deger: "Örnek Yapı A.Ş." }, "mukerrer_onay_gerekli", { kayitNo: "M-0009" }],
    ["a person with a vergi no", m7({ vergi: "0123456789" }), { komutId: "k", m: "M-0007", alan: "tur", deger: "Gerçek kişi" }, "vkn_var"],
    ["a broken e-mail", undefined, { komutId: "k", m: "M-0007", alan: "eposta", deger: "x" }, "gecersiz_eposta"],
    ["no change", m7({ telefon: "0212 000 00 00" }), { komutId: "k", m: "M-0007", alan: "tel", deger: "0212 000 00 00" }, "degisiklik_yok"],
    ["an unknown client", undefined, { komutId: "k", m: "M-0099", alan: "tel", deger: "1" }, "kayit_yok"],
    ["a T.C. number", undefined, { komutId: "k", m: "M-0007", alan: "adres", deger: "12345678901" }, "tc_kimlik_yasak"],
  ];
  it.each(tablo)("refuses %s", (_ad, muvekkil, g, beklenen, p) => {
    const s = kod(muvekkilAlanDuzenle(baglam(muvekkil ? { muvekkil } : {}), g));
    expect(s.kod).toBe(beklenen);
    if (p) expect(s.p).toEqual(p);
  });

  it("a confirmed same name goes through", () => {
    const r = muvekkilAlanDuzenle(baglam(), { komutId: "k", m: "M-0007", alan: "ad", deger: "Örnek Yapı A.Ş.", kuskuOnay: true });
    expect(r.durum).toBe("plan");
  });
});

describe("pasif / aktif", () => {
  it("passive writes the reason and warns about the open dosyalar", () => {
    const r = plan(muvekkilPasifYap(baglam(), { komutId: "k", m: "M-0007", neden: "Vekâlet bitti" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ durum: ["Aktif", "Pasif"], pasifNedeni: ["", "Vekâlet bitti"] });
    expect(r.uyarilar).toEqual([{ kod: "acik_dosya_var", p: { sayi: "2" } }]);
  });

  it("a client with no dosya passes without a warning", () => {
    const r = plan(muvekkilPasifYap(baglam(), { komutId: "k", m: "M-0009", neden: "x" }));
    expect(r.uyarilar).toEqual([]);
  });

  it("active clears the reason", () => {
    const ctx = baglam({ muvekkil: m7({ durum: "Pasif", pasifNedeni: "Vekâlet bitti" }) });
    const r = plan(muvekkilAktifYap(ctx, { komutId: "k", m: "M-0007", neden: "" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ durum: ["Pasif", "Aktif"], pasifNedeni: ["Vekâlet bitti", ""] });
  });

  it.each([
    ["an empty reason", () => muvekkilPasifYap(baglam(), { komutId: "k", m: "M-0007", neden: "" }), "zorunlu_alan"],
    ["already passive", () => muvekkilPasifYap(baglam({ muvekkil: m7({ durum: "Pasif" }) }), { komutId: "k", m: "M-0007", neden: "x" }), "zaten_pasif"],
    ["activating an active client", () => muvekkilAktifYap(baglam(), { komutId: "k", m: "M-0007", neden: "" }), "pasif_degil"],
    ["an unknown client", () => muvekkilPasifYap(baglam(), { komutId: "k", m: "M-0099", neden: "x" }), "kayit_yok"],
  ])("refuses %s", (_ad, calistir, beklenen) => {
    expect(kod(calistir()).kod).toBe(beklenen);
  });
});

describe("farkliKisiler", () => {
  const ikiAyse = (p: Satir[] = [{}, {}]): Satir[] => [
    { kayit: "M-0011", ad: "Ayşe Kaya", durum: "Aktif", ...(p[0] ?? {}) },
    { kayit: "M-0012", ad: "Ayşe Kaya", durum: "Aktif", ...(p[1] ?? {}) },
  ];

  it("marks both rows", () => {
    const r = plan(farkliKisiler(baglam({ muvekkil: ikiAyse() }), { komutId: "k", a: "M-0011", b: "M-0012" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0011")).toEqual({ farkliKisiler: ["", "M-0012"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0012")).toEqual({ farkliKisiler: ["", "M-0011"] });
  });

  it("writes only the row that does not list the other yet", () => {
    const r = plan(farkliKisiler(baglam({ muvekkil: ikiAyse([{ farkliKisiler: "M-0012" }, {}]) }), { komutId: "k", a: "M-0011", b: "M-0012" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0011")).toEqual({});
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0012")).toEqual({ farkliKisiler: ["", "M-0011"] });
  });

  it("appends to a list that already names someone else", () => {
    const r = plan(farkliKisiler(baglam({ muvekkil: ikiAyse([{ farkliKisiler: "M-0007" }, {}]) }), { komutId: "k", a: "M-0011", b: "M-0012" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0011")).toEqual({ farkliKisiler: ["M-0007", "M-0007; M-0012"] });
  });

  it.each([
    ["both marked", () => farkliKisiler(baglam({ muvekkil: ikiAyse([{ farkliKisiler: "M-0012" }, { farkliKisiler: "M-0011" }]) }), { komutId: "k", a: "M-0011", b: "M-0012" }), "degisiklik_yok"],
    ["the same row twice", () => farkliKisiler(baglam({ muvekkil: ikiAyse() }), { komutId: "k", a: "M-0011", b: "M-0011" }), "ayni_kayit"],
    ["an unknown row", () => farkliKisiler(baglam({ muvekkil: ikiAyse() }), { komutId: "k", a: "M-0011", b: "M-0099" }), "kayit_yok"],
  ])("refuses %s", (_ad, calistir, beklenen) => {
    expect(kod(calistir()).kod).toBe(beklenen);
  });
});

describe("muvekkilKlasorBagla", () => {
  const BAG = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn";
  it("writes the link into the one cell of that row", () => {
    const r = plan(muvekkilKlasorBagla(baglam(), { komutId: "k", kayit: "M-0007", klasor: ` ${BAG} ` }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toMatchObject({ drive: ["", BAG] });
    expect(Object.keys(hucreler(r.plan, SEKME.muvekkil, "M-0007")).filter((a) => a !== "guncelleme")).toEqual(["drive"]);
  });

  it("takes a bare folder id too", () => {
    const r = plan(muvekkilKlasorBagla(baglam(), { komutId: "k", kayit: "M-0007", klasor: "1AbCdEfGhIjKlMn" }));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toMatchObject({ drive: ["", "1AbCdEfGhIjKlMn"] });
  });

  it("refuses an unknown record, a value that is not a folder, and the same value again", () => {
    expect(kod(muvekkilKlasorBagla(baglam(), { komutId: "k", kayit: "M-9999", klasor: BAG })).kod).toBe("kayit_yok");
    expect(kod(muvekkilKlasorBagla(baglam(), { komutId: "k", kayit: "M-0007", klasor: "https://example.com/x" }))).toMatchObject({ kod: "klasor_gecersiz", alanlar: ["klasor"] });
    expect(kod(muvekkilKlasorBagla(baglam({ muvekkil: m7({ drive: BAG }) }), { komutId: "k", kayit: "M-0007", klasor: BAG })).kod).toBe("degisiklik_yok");
  });
});

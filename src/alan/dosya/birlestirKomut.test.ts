import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { SEKME, baglam, hucreler, type Satir } from "./sahteDepo";
import type { Referans } from "./depo";
import type { KomutSonuc } from "../ortak";
import { BIRLESTIRME_PARCASI } from "./referans";
import { sayilar } from "./depo";
import { dosyalariBirlestir } from "./birlestirKomut";

const M1: Satir = { kayit: "M-0001", ad: "APS", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", derdest: "9", toplam: "9", sorumlu: "AY" };
const dava = (no: string, ek: Satir = {}): Satir => ({ kayit: no, buro: "KCD", durum: "Derdest", merci: "İst. 1. Asliye", muvekkil: "APS", muvekkilNo: "M-0001", ...ek });
const ref = (sekme: string, kayitNo: string, ham: string, alan: string, sekmeId: number, dosya = "fGelir"): Referans => ({ sekme, dosya, sekmeId, kayitNo, alan, numaralar: ham.split(/[\s;,]+/).filter(Boolean), ham, etiket: null });
const plan = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
};
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? r.kod : "plan");
const gir = { komutId: "k", kalan: "D-0201", giden: "D-0202" };
const kur = (ek: Parameters<typeof baglam>[0] = {}) => baglam({ muvekkil: [M1], dava: [dava("D-0201"), dava("D-0202", { not: "eski not", drive: "https://drive.google.com/drive/folders/abc" })], ...ek });

describe("dosyalariBirlestir", () => {
  it("never removes the going dosya: it is marked Birleştirildi with a pointer, and its Drive link is kept in the staying one's note", () => {
    const r = plan(dosyalariBirlestir(kur(), gir));
    expect(hucreler(r.plan, SEKME.dava, "D-0202").durum).toEqual(["Derdest", "Birleştirildi"]);
    expect(hucreler(r.plan, SEKME.dava, "D-0202").not?.[1]).toMatch(/eski not\n→ D-0201 ile birleştirildi/);
    expect(hucreler(r.plan, SEKME.dava, "D-0201").not?.[1]).toContain("https://drive.google.com/drive/folders/abc");
    expect(r.plan.adimlar.every((a) => a.tur === "yaz")).toBe(true);
  });

  it("every row that names the going dosya now names the staying one, whatever its tab", () => {
    const ctx = kur({ digerReferanslar: [ref(TUR.tahsilat, "T-0001", "D-0202", "dosyaNo", SEKME.tahsilat), ref(TUR.not, "N-0001-k1", "D-0202; M-0001", "kayit", SEKME.ozet)] });
    const r = plan(dosyalariBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0001").dosyaNo).toEqual(["D-0202", "D-0201"]);
    expect(hucreler(r.plan, SEKME.ozet, "N-0001-k1").kayit).toEqual(["D-0202; M-0001", "D-0201; M-0001"]);
  });

  it("a link between the two ends with one link", () => {
    const ctx = kur({ dava: [], icra: [dava("D-0201", { bagli: "D-0202" }), dava("D-0202")] });
    const r = plan(dosyalariBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.icra, "D-0201").bagli).toEqual(["D-0202", ""]);
  });

  it("the client's running and total counts no longer count the going dosya", () => {
    const r = plan(dosyalariBirlestir(kur(), gir));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0001")).toEqual({ derdest: ["9", "1"], toplam: ["9", "1"] });
  });

  it("refuses the same dosya, a merged one, another kind, another client, a missing one", () => {
    expect(kod(dosyalariBirlestir(kur(), { ...gir, giden: "D-0201" }))).toBe("ayni_kayit");
    expect(kod(dosyalariBirlestir(kur(), { ...gir, giden: "D-0999" }))).toBe("kayit_yok");
    expect(kod(dosyalariBirlestir(kur({ dava: [dava("D-0201"), dava("D-0202", { durum: "Birleştirildi" })] }), gir))).toBe("zaten_birlestirildi");
    expect(kod(dosyalariBirlestir(kur({ dava: [dava("D-0201")], icra: [dava("D-0202")] }), gir))).toBe("dosya_turu_farkli");
    expect(kod(dosyalariBirlestir(kur({ muvekkil: [M1, { ...M1, kayit: "M-0002" }], dava: [dava("D-0201"), dava("D-0202", { muvekkilNo: "M-0002" })] }), gir))).toBe("dosya_muvekkili_farkli");
  });

  it("refuses to fold an open dosya into a closed one (its hearings would sit in a closed file)", () => {
    expect(kod(dosyalariBirlestir(kur({ dava: [dava("D-0201", { durum: "Kapandı" }), dava("D-0202")] }), gir))).toBe("dosya_kapali_kalan");
    expect(kod(dosyalariBirlestir(kur({ dava: [dava("D-0201"), dava("D-0202", { durum: "Kapandı" })] }), gir))).toBe("plan");
  });

  it("stops while the masraf ledger, which the program does not write, holds lines of the going dosya", () => {
    const ctx = kur({ masrafKapali: true, digerReferanslar: [ref(TUR.masraf, "X-0001", "D-0202", "dosyaNo", SEKME.masraf, "fMasraf")] });
    const r = dosyalariBirlestir(ctx, gir);
    expect(r.durum === "reddedildi" && r.kod).toBe("dosya_masraf_defterinde");
  });

  it("moves at most one part of rows per command; the command that reaches the end marks the going dosya", () => {
    const cok = Array.from({ length: BIRLESTIRME_PARCASI + 5 }, (_, i) => ref(TUR.tahsilat, `T-${String(i + 1).padStart(4, "0")}`, "D-0202", "dosyaNo", SEKME.tahsilat));
    const ilk = plan(dosyalariBirlestir(kur({ digerReferanslar: cok }), gir));
    expect(ilk.plan.adimlar.length).toBe(BIRLESTIRME_PARCASI);
    expect(hucreler(ilk.plan, SEKME.dava, "D-0202")).toEqual({});
  });
});

describe("sayilar: merged dosyalar", () => {
  it("a dosya marked Birleştirildi is not counted for its client", () => {
    const ctx = kur({ dava: [dava("D-0201"), dava("D-0202", { durum: "Birleştirildi" })] });
    expect(sayilar(ctx.depo, "M-0001")).toEqual({ derdest: 1, toplam: 1 });
  });
});

import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { SEKME, baglam, hucreler, type Satir } from "../dosya/sahteDepo";
import type { Referans } from "../dosya/depo";
import type { KomutSonuc } from "../ortak";
import { BIRLESTIRME_PARCASI, muvekkilleriBirlestir } from "./birlestirKomut";

const M81: Satir = { kayit: "M-0081", ad: "APS", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", derdest: "1", toplam: "1", sorumlu: "AY" };
const M249: Satir = { kayit: "M-0249", ad: "APS Ltd. Şti.", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", derdest: "2", toplam: "2", sorumlu: "AY" };
const dava = (no: string, m = "M-0249", ad = "APS Ltd. Şti."): Satir => ({ kayit: no, buro: "KCD", durum: "Derdest", merci: "İst. 1. Asliye", muvekkil: ad, muvekkilNo: m });
const ref = (sekme: string, kayitNo: string, ham = "M-0249", etiket: string | null = "APS Ltd. Şti.", alan = "muvekkilNo", sekmeId: number = SEKME.tahsilat): Referans => ({ sekme, dosya: "fGelir", sekmeId, kayitNo, alan, numaralar: ham.split(/[\s;,]+/), ham, etiket });

const plan = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
};
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? r.kod : "plan");
const gir = { komutId: "k", kalan: "M-0081", giden: "M-0249" };
const kur = (ek: Parameters<typeof baglam>[0] = {}) => baglam({ muvekkil: [M81, M249], dava: [dava("D-0201")], ...ek });

describe("muvekkilleriBirlestir: references", () => {
  it("rewrites every row that points at the going client, whatever its tab, and its name label", () => {
    const ctx = kur({
      dava: [dava("D-0201"), dava("D-0202")],
      digerReferanslar: [
        ref(TUR.tahsilat, "T-0001"),
        ref(TUR.masraf, "X-0001", "M-0249", "APS Ltd. Şti.", "muvekkilNo", SEKME.masraf),
        ref(TUR.anlasma, "A-0001", "M-0249", "APS Ltd. Şti.", "muvekkilNo", SEKME.anlasma),
        ref(TUR.yazisma, "YZ-0001", "M-0249", null, "muvekkilNo", SEKME.yazisma),
        ref(TUR.not, "N-0001-k1", "M-0249; D-0201", null, "kayit", SEKME.ozet),
      ],
    });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.dava, "D-0201")).toEqual({ muvekkilNo: ["M-0249", "M-0081"], muvekkil: ["APS Ltd. Şti.", "APS"] });
    expect(hucreler(r.plan, SEKME.dava, "D-0202").muvekkilNo).toEqual(["M-0249", "M-0081"]);
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0001")).toEqual({ muvekkilNo: ["M-0249", "M-0081"], muvekkil: ["APS Ltd. Şti.", "APS"] });
    expect(hucreler(r.plan, SEKME.masraf, "X-0001").muvekkilNo).toEqual(["M-0249", "M-0081"]);
    expect(hucreler(r.plan, SEKME.anlasma, "A-0001").muvekkilNo).toEqual(["M-0249", "M-0081"]);
    expect(hucreler(r.plan, SEKME.yazisma, "YZ-0001")).toEqual({ muvekkilNo: ["M-0249", "M-0081"] });
    expect(hucreler(r.plan, SEKME.ozet, "N-0001-k1")).toEqual({ kayit: ["M-0249; D-0201", "M-0081; D-0201"] });
  });

  it("a row of several clients keeps its own name label unless it carries the going name", () => {
    const ctx = kur({ digerReferanslar: [ref(TUR.tahsilat, "T-0002", "M-0249; M-0300", "Başka Kişi"), ref(TUR.tahsilat, "T-0003", "M-0249; M-0300", "APS Ltd. Şti.")] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0002")).toEqual({ muvekkilNo: ["M-0249; M-0300", "M-0081; M-0300"] });
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0003").muvekkil).toEqual(["APS Ltd. Şti.", "APS"]);
  });

  it("a row that lists both ends with one, and the staying client's 'different people' list loses the going one", () => {
    const ctx = kur({ muvekkil: [{ ...M81, farkliKisiler: "M-0249" }, M249], dava: [dava("D-0201", "M-0081; M-0249")] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.dava, "D-0201").muvekkilNo).toEqual(["M-0081; M-0249", "M-0081"]);
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0081").farkliKisiler).toEqual(["M-0249", ""]);
  });

  it("another client's 'different people' list that names the going one now names the staying one", () => {
    const ctx = kur({ muvekkil: [M81, M249, { ...M81, kayit: "M-0300", ad: "Başka", farkliKisiler: "M-0249" }], digerReferanslar: [ref(TUR.muvekkil, "M-0300", "M-0249", null, "farkliKisiler", SEKME.muvekkil)] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0300").farkliKisiler).toEqual(["M-0249", "M-0081"]);
  });

  it("the live masraf ledger is not written: its rows stay, are counted in the summary and are read under the surviving record", () => {
    const ctx = kur({ masrafKapali: true, digerReferanslar: [{ ...ref(TUR.masraf, "X-0001", "M-0249", "APS Ltd. Şti.", "muvekkilNo", SEKME.masraf), dosya: "fMasraf" }, { ...ref(TUR.masraf, "X-0002", "M-0249", "APS Ltd. Şti.", "muvekkilNo", SEKME.masraf), dosya: "fMasraf" }] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(r.plan.adimlar.some((a) => a.tur === "yaz" && (a.ref.kayitNo === "X-0001" || a.ref.kayitNo === "X-0002"))).toBe(false);
    expect(r.uyarilar).toEqual([{ kod: "masraf_yerinde_kalir", p: { n: "2", kayitNo: "M-0081" } }]);
    expect(r.etkinlik).toContain("Masraf defterindeki 2 satır yerinde kalır; program onları M-0081 altında sayar.");
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0249").durum).toEqual(["Aktif", "Birleştirildi"]);
  });
});

describe("muvekkilleriBirlestir: hearings", () => {
  const E = (kayit: string, tarih: string, ek: Satir = {}): Satir => ({ kayit, dosya: "D-0201", tarih, saat: "10:00", davaci: "APS Ltd. Şti.", davali: "Deneme Ltd", ...ek });
  it("the going name on open and future hearings of its dosyalar becomes the staying name; past hearings and the archive stay", () => {
    const ctx = kur({
      durusma: [E("E-0001-k1", "03.12.2026"), E("E-0002-k1", "01.06.2026"), E("E-0003-k1", "04.12.2026", { davaci: "Deneme Ltd", davali: "aps ltd. şti." }), E("E-0004-k1", "05.12.2026", { dosya: "D-0999", davaci: "APS Ltd. Şti." }), E("E-0005-k1", "06.12.2026", { davaci: "Başka Kişi" })],
      biten: [E("E-0006-k1", "01.01.2026")],
    });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.durusma, "E-0001-k1")).toEqual({ davaci: ["APS Ltd. Şti.", "APS"] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0003-k1")).toEqual({ davali: ["aps ltd. şti.", "APS"] });
    expect(hucreler(r.plan, SEKME.durusma, "E-0002-k1")).toEqual({});
    expect(hucreler(r.plan, SEKME.durusma, "E-0004-k1")).toEqual({});
    expect(hucreler(r.plan, SEKME.durusma, "E-0005-k1")).toEqual({});
    expect(r.plan.adimlar.some((a) => a.tur === "yaz" && a.ref.kayitNo === "E-0006-k1")).toBe(false);
    expect(r.plan.kirli.map((k) => k.kayitNo).sort()).toEqual(["E-0001-k1", "E-0003-k1"]);
  });
});

describe("muvekkilleriBirlestir: the two records", () => {
  it("fills the empty fields of the staying client from the going one and keeps its own where both are filled", () => {
    const ctx = kur({ muvekkil: [{ ...M81, telefon: "0532 111 22 33", adres: "Kadıköy" }, { ...M249, telefon: "0212 000 00 00", eposta: "aps@ornek.test", adres: "Beşiktaş", vergi: "1234567890", vergiDairesi: "Kadıköy VD" }] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    const h = hucreler(r.plan, SEKME.muvekkil, "M-0081");
    expect(h.eposta).toEqual(["", "aps@ornek.test"]);
    expect(h.vergi).toEqual(["", "1234567890"]);
    expect(h.vergiDairesi).toEqual(["", "Kadıköy VD"]);
    expect(h.telefon).toBeUndefined();
    expect(h.adres).toBeUndefined();
  });

  it("writes every differing value of the going client into the staying client's NOT, so nothing typed is lost", () => {
    const ctx = kur({ muvekkil: [{ ...M81, telefon: "0532 111 22 33", not: "Eski not" }, { ...M249, telefon: "0212 000 00 00", adres: "Beşiktaş", not: "VIP" }] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    const not = hucreler(r.plan, SEKME.muvekkil, "M-0081").not?.[1] as string;
    expect(not.startsWith("Eski not\nBirleştirilen kayıttan: ")).toBe(true);
    expect(not).toContain("Telefon: 0212 000 00 00");
    expect(not).toContain("not: VIP");
    expect(not).toContain("(M-0249, 23.11.2026)");
    expect(not).not.toContain("Adres");
  });

  it("takes the going client's value for a field named in `alanlar`, and keeps the old value in the NOT line", () => {
    const ctx = kur({ muvekkil: [{ ...M81, telefon: "0532 111 22 33" }, { ...M249, telefon: "0212 000 00 00" }] });
    const r = plan(muvekkilleriBirlestir(ctx, { ...gir, alanlar: ["telefon"] }));
    const h = hucreler(r.plan, SEKME.muvekkil, "M-0081");
    expect(h.telefon).toEqual(["0532 111 22 33", "0212 000 00 00"]);
    expect(h.not?.[1]).toContain("önceki telefon: 0532 111 22 33");
  });

  it("the going name and its other names become other names of the staying client, once", () => {
    const ctx = kur({ muvekkil: [{ ...M81, digerAdlar: "aps ticaret" }, { ...M249, digerAdlar: "APS Ticaret; APS Yapı" }] });
    const r = plan(muvekkilleriBirlestir(ctx, gir));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0081").digerAdlar).toEqual(["aps ticaret", "aps ticaret; APS Ltd. Şti.; APS Yapı"]);
  });

  it("Drive folders are not moved: an empty folder is filled, two different ones leave the other link in the NOT line", () => {
    const bos = plan(muvekkilleriBirlestir(kur({ muvekkil: [M81, { ...M249, drive: "1AbCdEfGhIjKlMnOpQrSt" }] }), gir));
    expect(hucreler(bos.plan, SEKME.muvekkil, "M-0081").drive).toEqual(["", "1AbCdEfGhIjKlMnOpQrSt"]);
    const iki = plan(muvekkilleriBirlestir(kur({ muvekkil: [{ ...M81, drive: "1KalanKlasorKalanKlasor" }, { ...M249, drive: "1GidenKlasorGidenKlasor" }] }), gir));
    const h = hucreler(iki.plan, SEKME.muvekkil, "M-0081");
    expect(h.drive).toBeUndefined();
    expect(h.not?.[1]).toContain("Drive klasörü: 1GidenKlasorGidenKlasor");
    expect(kod(muvekkilleriBirlestir(kur(), { ...gir, alanlar: ["drive"] }))).toBe("birlestirme_alani_yok");
  });

  it("the going record is not deleted: DURUM Birleştirildi, a note saying where it went and who did it, counts zero", () => {
    const r = plan(muvekkilleriBirlestir(kur(), gir));
    const h = hucreler(r.plan, SEKME.muvekkil, "M-0249");
    expect(h.durum).toEqual(["Aktif", "Birleştirildi"]);
    expect(h.not).toEqual(["", "→ M-0081 ile birleştirildi (23.11.2026, AY)"]);
    expect(h.derdest).toEqual(["2", "0"]);
    expect(r.plan.adimlar.some((a) => a.tur === "sil")).toBe(false);
    expect(r.plan.adimlar.at(-1)).toMatchObject({ tur: "yaz", ref: { kayitNo: "M-0249" } });
    expect(r.etkinlik).toBe("Müvekkiller birleştirildi · M-0249 → M-0081");
  });

  it("the staying client's counts include the moved dosyalar", () => {
    const r = plan(muvekkilleriBirlestir(kur({ dava: [dava("D-0201"), dava("D-0202", "M-0081", "APS")] }), gir));
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0081").toplam).toEqual(["1", "2"]);
  });
});

describe("muvekkilleriBirlestir: refusals", () => {
  it("says no, in a code with a plain text, for each broken precondition", () => {
    expect(kod(muvekkilleriBirlestir(kur(), { ...gir, giden: "M-0081" }))).toBe("ayni_kayit");
    expect(kod(muvekkilleriBirlestir(kur(), { ...gir, giden: "M-9999" }))).toBe("kayit_yok");
    expect(kod(muvekkilleriBirlestir(kur(), { ...gir, kalan: "M-9999" }))).toBe("kayit_yok");
    expect(kod(muvekkilleriBirlestir(kur({ muvekkil: [M81, { ...M249, durum: "Birleştirildi" }] }), gir))).toBe("zaten_birlestirildi");
    expect(kod(muvekkilleriBirlestir(kur({ muvekkil: [{ ...M81, durum: "Birleştirildi" }, M249] }), gir))).toBe("zaten_birlestirildi");
    expect(kod(muvekkilleriBirlestir(kur({ muvekkil: [{ ...M81, durum: "Pasif" }, M249] }), gir))).toBe("pasif_kayit");
    expect(kod(muvekkilleriBirlestir(kur({ eskiMasraf: ["M-0249"] }), gir))).toBe("eski_masraf_sekmesi");
  });

  it("different büros are merged only with `onay`", () => {
    const ctx = kur({ muvekkil: [M81, { ...M249, buro: "AYH" }] });
    const r = muvekkilleriBirlestir(ctx, gir);
    expect(r).toMatchObject({ durum: "reddedildi", kod: "buro_farkli", p: { kalan: "M-0081", giden: "M-0249" } });
    expect(kod(muvekkilleriBirlestir(ctx, { ...gir, onay: true }))).toBe("plan");
  });

  it("a field that cannot be chosen is refused", () => {
    expect(kod(muvekkilleriBirlestir(kur(), { ...gir, alanlar: ["ad"] }))).toBe("birlestirme_alani_yok");
  });
});

describe("muvekkilleriBirlestir: parts (the undo of a run is tested on a real session in servis/birlestirKos.test.ts)", () => {
  const cok = (n: number) => Array.from({ length: n }, (_, i) => dava(`D-${String(1000 + i)}`));

  it("moves at most one part of rows per command and leaves the two records for the command that finds the last part", () => {
    const r1 = plan(muvekkilleriBirlestir(kur({ dava: cok(45) }), gir));
    expect(r1.plan.adimlar.filter((a) => a.tur === "yaz").length).toBe(BIRLESTIRME_PARCASI);
    expect(r1.plan.adimlar.some((a) => a.tur === "yaz" && a.ref.sekmeId === SEKME.muvekkil)).toBe(false);
    expect(r1.etkinlik).toContain("sürüyor");
    const bir = plan(muvekkilleriBirlestir(kur({ dava: cok(BIRLESTIRME_PARCASI + 1) }), gir));
    expect(bir.plan.adimlar.some((a) => a.tur === "yaz" && a.ref.sekmeId === SEKME.muvekkil)).toBe(false);
    const son = plan(muvekkilleriBirlestir(kur({ dava: cok(BIRLESTIRME_PARCASI) }), gir));
    expect(son.plan.adimlar.filter((a) => a.tur === "yaz" && a.ref.sekmeId === SEKME.dava).length).toBe(BIRLESTIRME_PARCASI);
    expect(hucreler(son.plan, SEKME.muvekkil, "M-0249").durum).toEqual(["Aktif", "Birleştirildi"]);
  });
});

describe("muvekkilleriBirlestir: a tab without some columns", () => {
  it("without the NOTLAR column the merge does not start (the trace and the lost values have nowhere to go)", () => {
    const r = muvekkilleriBirlestir(kur({ eksik: { muvekkil: ["not"] } }), gir);
    expect(r).toMatchObject({ durum: "reddedildi", kod: "sutun_yok", p: { sutun: "not" } });
  });
  it("without the other-names column the going names go into the NOT line", () => {
    const h = hucreler(plan(muvekkilleriBirlestir(kur({ eksik: { muvekkil: ["digerAdlar"] } }), gir)).plan, SEKME.muvekkil, "M-0081");
    expect(h.digerAdlar).toBeUndefined();
    expect(h.not?.[1]).toContain("diğer adlar: APS Ltd. Şti.");
  });
});

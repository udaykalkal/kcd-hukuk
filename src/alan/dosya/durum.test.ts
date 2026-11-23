import { describe, expect, it } from "vitest";
import { bildirimGerekmiyor, dosyaBuroTasi, dosyaDurumIlerlet, dosyaKapat, dosyaYenidenAc } from "./durum";
import { SABIT, SEKME, baglam, hucreler, type SahteSecenek } from "./sahteDepo";
import type { KomutSonuc } from "../ortak";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });

/** Extra dosyalar of docs/spec/dosya.md §3.3–3.8 beside the fixed store. */
function genis(): SahteSecenek {
  return {
    muvekkil: [
      { ...(SABIT.muvekkil[0] ?? {}) },
      { ...(SABIT.muvekkil[1] ?? {}), derdest: "2", toplam: "2" },
    ],
    dava: [...SABIT.dava, { kayit: "D-0133", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "01.06.2026", merci: "İst. 1. Asliye Hukuk", muvekkil: "Örnek Yapı A.Ş.", muvekkilNo: "M-0009" }],
    sorusturma: [{ kayit: "D-0130", buro: "KCD", durum: "Derdest", asama: "Şikayet / ihbar", sorumlu: "AY", acilis: "01.09.2026", merci: "İst. C. Başsavcılığı", muvekkil: "Örnek Yapı A.Ş.", muvekkilNo: "M-0009" }],
    icra: [...SABIT.icra, { kayit: "D-0131", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "01.09.2026", merci: "İst. 4. İcra", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }],
    arabuluculuk: [{ kayit: "D-0132", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "01.09.2026", merci: "Arabuluculuk Bürosu", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }],
  };
}

describe("dosyaDurumIlerlet", () => {
  it("karar moves DURUM; the open count does not move (Karara çıktı is still open: docs/sozlesme/muvekkil-listesi.md)", () => {
    const r = plan(dosyaDurumIlerlet(baglam(), { komutId: "k", dosya: "D-0118", olay: "karar" }));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ durum: ["Derdest", "Karara çıktı"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({});
  });

  it("istinaf and temyiz write the two court words", () => {
    const a = plan(dosyaDurumIlerlet(baglam(), { komutId: "k", dosya: "D-0118", olay: "istinaf" }));
    const b = plan(dosyaDurumIlerlet(baglam(), { komutId: "k", dosya: "D-0118", olay: "temyiz" }));
    expect(hucreler(a.plan, SEKME.dava, "D-0118").durum).toEqual(["Derdest", "İstinaf"]);
    expect(hucreler(b.plan, SEKME.dava, "D-0118").durum).toEqual(["Derdest", "Yargıtay"]);
  });

  it("a soruşturma stage moves AŞAMA only", () => {
    const r = plan(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", dosya: "D-0130", olay: "ifade", tarih: "2026-11-20" }));
    expect(hucreler(r.plan, SEKME.sorusturma, "D-0130")).toEqual({ asama: ["Şikayet / ihbar", "İfade"] });
  });

  it("KYOK closes the dosya with its date and reason, and the count falls", () => {
    const r = plan(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", dosya: "D-0130", olay: "kyok", tarih: "2026-11-20" }));
    expect(hucreler(r.plan, SEKME.sorusturma, "D-0130")).toEqual({ asama: ["Şikayet / ihbar", "KYOK"], durum: ["Derdest", "Kapandı"], kapanis: ["", "20.11.2026"], kapanisNedeni: ["", "KYOK"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0009")).toEqual({ derdest: ["2", "1"] });
  });

  it("itiraz reopens the stage and sets Derdest", () => {
    const r = plan(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", dosya: "D-0130", olay: "itiraz" }));
    expect(hucreler(r.plan, SEKME.sorusturma, "D-0130")).toEqual({ asama: ["Şikayet / ihbar", "İtiraz"] });
  });

  it("tahsil writes the payment date and leaves DURUM", () => {
    const r = plan(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", dosya: "D-0131", olay: "tahsil" }));
    expect(hucreler(r.plan, SEKME.icra, "D-0131")).toEqual({ odeme: ["", "23.11.2026"] });
  });

  it("a mediation final minute is a date, not a status", () => {
    const r = plan(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", dosya: "D-0132", olay: "sonTutanak" }));
    expect(hucreler(r.plan, SEKME.arabuluculuk, "D-0132")).toEqual({ sonTutanak: ["", "23.11.2026"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({});
  });

  const tablo: [string, { dosya: string; olay: string; tarih?: string }, string, Record<string, string>?][] = [
    ["an event of another kind", { dosya: "D-0118", olay: "ifade" }, "olay_yok", { olaylar: "derdest, karar, istinaf, temyiz" }],
    ["an impossible date", { dosya: "D-0118", olay: "karar", tarih: "2026-13-01" }, "gecersiz_tarih"],
    ["a future date", { dosya: "D-0118", olay: "karar", tarih: "2026-11-24" }, "gecersiz_tarih"],
    ["a closed dosya", { dosya: "D-0120", olay: "derdest" }, "dosya_kapali"],
    ["no change", { dosya: "D-0118", olay: "derdest" }, "degisiklik_yok"],
    ["an unknown dosya", { dosya: "D-0999", olay: "karar" }, "kayit_yok"],
  ];
  it.each(tablo)("refuses %s", (_ad, g, beklenen, p) => {
    const s = kod(dosyaDurumIlerlet(baglam(genis()), { komutId: "k", ...g }));
    expect(s.kod).toBe(beklenen);
    if (p) expect(s.p).toEqual(p);
  });
});

describe("dosyaKapat", () => {
  it("closes with date and reason, lowers the count, warns that a future hearing is left", () => {
    const r = plan(dosyaKapat(baglam(), { komutId: "k", dosya: "D-0118", neden: "Sulh" }));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ durum: ["Derdest", "Kapandı"], kapanis: ["", "23.11.2026"], kapanisNedeni: ["", "Sulh"] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "1"] });
    expect(r.uyarilar).toEqual([{ kod: "acik_is_kaldi" }]);
  });

  it("takes a chosen date and gives no warning when nothing is open", () => {
    const r = plan(dosyaKapat(baglam(genis()), { komutId: "k", dosya: "D-0133", neden: "Feragat", tarih: "2026-11-20" }));
    expect(hucreler(r.plan, SEKME.dava, "D-0133").kapanis).toEqual(["", "20.11.2026"]);
    expect(r.uyarilar).toEqual([]);
  });

  it.each([
    ["empty reason", { dosya: "D-0118", neden: "" }, "zorunlu_alan", ["neden"]],
    ["already closed", { dosya: "D-0120", neden: "x" }, "zaten_kapali", undefined],
    ["before the opening date", { dosya: "D-0118", neden: "x", tarih: "2026-01-01" }, "gecersiz_tarih", ["tarih"]],
    ["unknown dosya", { dosya: "D-0999", neden: "x" }, "kayit_yok", undefined],
  ])("refuses %s", (_ad, g, beklenen, alanlar) => {
    const s = kod(dosyaKapat(baglam(), { komutId: "k", ...g }));
    expect(s.kod).toBe(beklenen);
    expect(s.alanlar).toEqual(alanlar);
  });
});

describe("dosyaYenidenAc", () => {
  it("reopens, empties the closing cells, raises the count; the reason is only in the activity line", () => {
    const r = plan(dosyaYenidenAc(baglam(), { komutId: "k", dosya: "D-0120", neden: "Yeni haciz" }));
    expect(hucreler(r.plan, SEKME.icra, "D-0120")).toEqual({ durum: ["Kapandı", "Derdest"], kapanis: ["01.10.2026", ""], kapanisNedeni: ["Tahsil", ""] });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "3"] });
    expect(r.etkinlik).toContain("Yeni haciz");
  });

  it("leaves an already empty reason cell alone", () => {
    const icra = [{ ...(SABIT.icra[0] ?? {}), kapanisNedeni: "" }];
    const r = plan(dosyaYenidenAc(baglam({ icra }), { komutId: "k", dosya: "D-0120", neden: "x" }));
    expect(Object.keys(hucreler(r.plan, SEKME.icra, "D-0120")).sort()).toEqual(["durum", "kapanis"]);
  });

  it.each([
    ["an open dosya", { dosya: "D-0118", neden: "x" }, "kapali_degil"],
    ["an empty reason", { dosya: "D-0120", neden: "" }, "zorunlu_alan"],
    ["an unknown dosya", { dosya: "D-0999", neden: "x" }, "kayit_yok"],
  ])("refuses %s", (_ad, g, beklenen) => {
    expect(kod(dosyaYenidenAc(baglam(), { komutId: "k", ...g })).kod).toBe(beklenen);
  });
});

describe("dosyaBuroTasi", () => {
  it("changes only the büro cell of the same row", () => {
    const r = plan(dosyaBuroTasi(baglam(), { komutId: "k", dosya: "D-0118", hedefBuro: "AYH" }));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ buro: ["KCD", "AYH"] });
    expect(r.plan.adimlar.filter((a) => a.tur !== "yaz")).toEqual([]);
    expect(new Set(r.plan.adimlar.map((a) => (a.tur === "yaz" ? a.ref.dosya : "")))).toEqual(new Set(["fDosya"]));
  });

  it.each([
    ["the same büro", { dosya: "D-0118", hedefBuro: "KCD" }, "ayni_buro"],
    ["an unknown büro", { dosya: "D-0118", hedefBuro: "ZZZ" }, "gecersiz_secim"],
    ["an unknown dosya", { dosya: "D-0999", hedefBuro: "AYH" }, "kayit_yok"],
  ])("refuses %s", (_ad, g, beklenen) => {
    expect(kod(dosyaBuroTasi(baglam(), { komutId: "k", ...g })).kod).toBe(beklenen);
  });
});

describe("bildirimGerekmiyor", () => {
  it("writes the date", () => {
    const r = plan(bildirimGerekmiyor(baglam(), { komutId: "k", dosya: "D-0118" }));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ bildirim: ["", "23.11.2026"] });
  });

  it.each([
    ["the same date again", { dosya: "D-0118", tarih: "2026-11-23" }, "degisiklik_yok"],
    ["a typed date", { dosya: "D-0118", tarih: "23.11.2026" }, "gecersiz_tarih"],
    ["an unknown dosya", { dosya: "D-0999" }, "kayit_yok"],
  ])("refuses %s", (_ad, g, beklenen) => {
    const dava = [{ ...(SABIT.dava[0] ?? {}), bildirim: "23.11.2026" }, ...SABIT.dava.slice(1)];
    expect(kod(bildirimGerekmiyor(baglam({ dava }), { komutId: "k", ...g })).kod).toBe(beklenen);
  });
});

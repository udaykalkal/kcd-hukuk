import { describe, expect, it } from "vitest";
import { ASAMA_ADIMLARI, gercekAsama } from "./sorguAsama";
import { dosyaGrubu } from "../../sema/durumlar";
import { dosyaAsamaSec, dosyaKapat, dosyaYenidenAc } from "./durum";
import { SABIT, SEKME, baglam, hucreler, tabloYap, type SahteSecenek } from "./sahteDepo";
import { SURE_ALAN } from "../../sema/kayitlar";
import { hataMetni } from "../../cekirdek/hata";
import { durusmaSonucGir } from "../durusma/komut";
import type { KomutSonuc } from "../ortak";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${JSON.stringify(r)}`);
  return r;
}
const icraKayit = { kayit: "D-0131", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "01.09.2026", merci: "İst. 4. İcra", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
const sorKayit = { kayit: "D-0130", buro: "KCD", durum: "Derdest", asama: "Şikayet / ihbar", sorumlu: "AY", acilis: "01.09.2026", merci: "İst. C. Başsavcılığı", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
const arabKayit = { kayit: "D-0132", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "01.09.2026", merci: "Arabuluculuk Bürosu", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
const genis = (extra: Partial<SahteSecenek> = {}): SahteSecenek => ({
  icra: [...SABIT.icra, icraKayit],
  sorusturma: [sorKayit],
  arabuluculuk: [arabKayit],
  ...extra,
});

describe("dosya yaşam döngüsü (2.22 büro)", () => {
  it("R-10: dosyaAsamaSec on an icra file that is at İstinaf must not overwrite the appeal status with Derdest", () => {
    const s = genis({ icra: [...SABIT.icra, { ...icraKayit, durum: "İstinaf" }] });
    const r = plan(dosyaAsamaSec(baglam(s), { komutId: "k", dosya: "D-0131", asama: "Haciz" }));
    // the command still writes the stage, but the status must stay İstinaf
    expect(hucreler(r.plan, SEKME.icra, "D-0131").durum).toBeUndefined();
  });


  it("R-11: closing a file with a future hearing must not say that open deadlines and tasks remain (the hearing is what remains)", () => {
    const r = plan(dosyaKapat(baglam(), { komutId: "k", dosya: "D-0118", neden: "Sulh" }));
    // today: the only warning is acik_is_kaldi, whose text (hata.ts) is "Açık süre ve görevler listede kalır."
    expect(r.uyarilar.map((u) => u.kod)).not.toEqual(["acik_is_kaldi"]);
  });



  it("R-11: a file with an open task and no hearing says the other sentence (open deadlines and tasks stay), not the hearing's", () => {
    const s = genis({ gorev: [{ kayit: "G-1", durum: "Açık", sorumlu: "AY", dosyaNo: "D-0119" }] });
    const r = plan(dosyaKapat(baglam(s), { komutId: "k", dosya: "D-0119", neden: "Feragat" }));
    expect(r.uyarilar.map((u) => u.kod)).toEqual(["acik_is_kaldi"]);
  });

  it("R-11: a finished task does not count; a future hearing alone gives the hearing's sentence", () => {
    const s = genis({ gorev: [{ kayit: "G-1", durum: "Tamamlandı", sorumlu: "AY", dosyaNo: "D-0118" }] });
    const r = plan(dosyaKapat(baglam(s), { komutId: "k", dosya: "D-0118", neden: "Sulh" }));
    expect(r.uyarilar.map((u) => u.kod)).toEqual(["acik_durusma_kaldi"]);
  });

  it("R-38 (characterisation, refutes): an icra file at stage Kesinleşti with status Derdest is the state dosyaAsamaSec itself writes", () => {
    const r = plan(dosyaAsamaSec(baglam(genis()), { komutId: "k", dosya: "D-0131", asama: "Kesinleşti" }));
    expect(hucreler(r.plan, SEKME.icra, "D-0131")).toMatchObject({ asama: ["", "Kesinleşti"] });
    // Derdest is unchanged (no durum cell written), so Kesinleşti + Derdest is the designed icra state: nothing to clear
    expect(hucreler(r.plan, SEKME.icra, "D-0131").durum).toBeUndefined();
  });


  it("R-38 (characterisation, refutes): pills say Kesinleşti and the client group says ongoing for an icra file at Derdest, and that is the designed reading of an icra takip that is final but still being collected", () => {
    expect(gercekAsama("icra", { durum: "Derdest", asama: "Kesinleşti", gecmisDurusma: false })).toBe("Kesinleşti");
    expect(dosyaGrubu("Derdest")).toBe("suren");
    // the icra steps after Kesinleşti are Haciz, Satış, Tahsil: all of them are open work, so the file is "suren"
    expect(ASAMA_ADIMLARI.icra.slice(ASAMA_ADIMLARI.icra.indexOf("Kesinleşti") + 1)).toEqual(["Haciz", "Satış", "Tahsil", "Kapandı"]);
  });


  it("R-39a: a soruşturma cannot be reopened as İstinaf (the picker allows only Derdest)", () => {
    const s = genis({ sorusturma: [{ ...sorKayit, durum: "Kapandı", kapanis: "01.10.2026", kapanisNedeni: "KYOK" }] });
    const r = dosyaYenidenAc(baglam(s), { komutId: "k", dosya: "D-0130", neden: "itiraz", durum: "İstinaf" });
    expect(r.durum).toBe("reddedildi");
  });


  it("R-39b: an arabuluculuk cannot be reopened as Karara çıktı", () => {
    const s = genis({ arabuluculuk: [{ ...arabKayit, durum: "Kapandı", kapanis: "01.10.2026", kapanisNedeni: "Anlaşma" }] });
    const r = dosyaYenidenAc(baglam(s), { komutId: "k", dosya: "D-0132", neden: "x", durum: "Karara çıktı" });
    expect(r.durum).toBe("reddedildi");
  });


  it("R-39c: a hearing result Karar with durumOnay on a soruşturma must not write Karara çıktı", () => {
    const s = genis({
      bugun: "2026-12-04",
      durusma: [{ kayit: "E-0700-k1", dosya: "D-0130", tarih: "03.12.2026", saat: "10:00", mahkeme: "x", esas: "2026/1" }],
    });
    const r = plan(durusmaSonucGir(baglam(s), { komutId: "k", kayitNo: "E-0700-k1", tur: "Karar", ozet: "Karar", durumOnay: true }));
    expect(hucreler(r.plan, SEKME.sorusturma, "D-0130").durum).toBeUndefined();
  });


  it("R-11: a file with only an open deadline (no hearing, no task) closes with 'Açık süre ve görevler listede kalır.'; a finished or cancelled deadline does not", () => {
    const ctx = (durum: string) => {
      const b = baglam(genis());
      (b.depo.kayitTablolari as Record<string, unknown>).sure = tabloYap("fUyg", 20, SURE_ALAN, [{ kayit: "S-1", dosyaNo: "D-0119", durum, son: "2026-12-10" }]);
      return b;
    };
    const acik = plan(dosyaKapat(ctx("Onaylandı"), { komutId: "k", dosya: "D-0119", neden: "Feragat" }));
    expect(acik.uyarilar.map((u) => u.kod)).toEqual(["acik_is_kaldi"]);
    expect(hataMetni("acik_is_kaldi")).toBe("Açık süre ve görevler listede kalır.");
    for (const d of ["Yapıldı", "İptal"]) expect(plan(dosyaKapat(ctx(d), { komutId: "k", dosya: "D-0119", neden: "Feragat" })).uyarilar).toEqual([]);
  });
});

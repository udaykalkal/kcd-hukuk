import { describe, expect, it } from "vitest";
import { ASAMA_ADIMLARI, gercekAsama } from "../alan/dosya/sorguAsama";
import { dosyaGrubu } from "../sema/durumlar";
import { dosyaAsamaSec, dosyaKapat, dosyaYenidenAc } from "../alan/dosya/durum";
import { SABIT, SEKME, baglam, hucreler, type SahteSecenek } from "../alan/dosya/sahteDepo";
import { durusmaSonucGir } from "../alan/durusma/komut";
import { kapanisParasi } from "../ui/ekranlar/dosya/kapanisParasi";
import { maliGorunumu } from "../oturum/maliVeri";
import { TUR } from "../sema/tur";
import { kur } from "../oturum/sahteKur";
import type { KomutSonuc } from "../alan/ortak";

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

describe("buro denetimi", () => {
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

  it("R-40a: kapanisParasi does not turn an unread masraf ledger into 'nothing owed' (same output as a ledger at zero)", () => {
    const okunmadi = kapanisParasi({ anlasmalar: [], masraf: null }, "D-0118");
    const sifir = kapanisParasi({ anlasmalar: [], masraf: { bakiye: 0 } }, "D-0118");
    expect(okunmadi).not.toEqual(sifir);
  });

  it("R-15 / R-40b: a failed agreements tab is distinguishable from an empty one in maliGorunumu", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const gelir = m.dosyalar.gelir;
    if (!gelir) throw new Error("no gelir");
    const bozuk = { ...m, dosyalar: { ...m.dosyalar, gelir: { ...gelir, tablolar: gelir.tablolar.map((t) => (t.sekme.tur === TUR.anlasma ? { ...t, okuma: null, hata: "okunamadi" } : t)) } } } as typeof m;
    expect(gelir.tablolar.some((t) => t.sekme.tur === TUR.anlasma)).toBe(true);
    const a = maliGorunumu(m, { bugun: "2026-12-03" });
    const b = maliGorunumu(bozuk, { bugun: "2026-12-03" });
    expect(a.anlasmalar).toEqual([]);
    // the page must be able to tell "no agreement" from "not read": any extra signal in the view model
    expect(JSON.stringify(b)).not.toEqual(JSON.stringify(a));
  });
});

describe("buro denetimi: UYAP", () => {
  it("R-16: an empty buffer (what a file over 25 MiB leaves behind) is never sent to Drive", async () => {
    const { evrakiDriveKaydet } = await import("../servis/uyapOku");
    let gitti = false;
    const drive = { yukle: async () => ((gitti = true), { ok: true, deger: { id: "x", ad: "a", url: "u", mime: "m" } }) } as never;
    const m = { dosyalar: { dosya: { tablolar: [{ okuma: { kayitlar: [{ kayitNo: "D-0118", alanlar: { drive: { ham: "klasor9" } } }] } }] } } } as never;
    const y = await evrakiDriveKaydet(drive, m, { dosya: "D-0118", ad: "a.pdf", bicim: "pdf", bayt: new Uint8Array(0) });
    expect(gitti).toBe(false);
    expect(y).toMatchObject({ ok: false });
  });
});

describe("buro denetimi: UYAP kural seçimi", () => {
  it("R-41: a bilirkişi report from a ceza court is not given the HMK m. 281 rule", async () => {
    const { kuralSec } = await import("../alan/uyap/sorguOneri");
    expect(kuralSec("bilirkisi", "İstanbul 3. Ağır Ceza Mahkemesi")).not.toBe("hmk_bilirkisi");
  });
});

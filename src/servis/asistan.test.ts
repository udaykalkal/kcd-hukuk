import { describe, expect, it } from "vitest";
import { gmailSahte } from "../google/gmail";
import { sahteDepo, tabloYap } from "../alan/dosya/sahteDepo";
import { SURE_ALAN } from "../sema/kayitlar";
import { gizlenecekTutarlar } from "../oturum/gizlenecek";
import { kur } from "../oturum/sahteKur";
import { asistanBaglami, musteriTaslagi } from "./asistan";

const sure = (rows: Record<string, string>[]) => tabloYap("fUyg", 99, SURE_ALAN, rows);

describe("asistanBaglami", () => {
  const depo = sahteDepo();
  const sureler = sure([{ kayit: "E-1", dosyaNo: "D-0118", tur: "Cevap", son: "02.12.2026", durum: "" }]);
  it("a whitelist: the dosya's own words, its open süre and its hearing, and nothing else", () => {
    const { dosya } = asistanBaglami(depo, sureler, "2026-11-23", "D-0118");
    expect(dosya).toEqual({ kayitNo: "D-0118", muvekkil: "Kurgu Ltd", tur: "dava", karsi: "Deneme Ltd", mahkeme: "İst. 3. Asliye Hukuk", esas: "2026/41", durum: "Derdest", sureler: [{ baslik: "Cevap", tarih: "2026-12-02" }], durusmalar: [{ tarih: "2026-12-03", saat: "10:30" }] });
  });
  it("no dosya or an unknown one is the office-wide request", () => {
    expect(asistanBaglami(depo, sureler, "2026-11-23")).toEqual({});
    expect(asistanBaglami(depo, sureler, "2026-11-23", "D-0999")).toEqual({});
  });
  it("only the eight nearest open süreler dated today or later", () => {
    const cok = sure([...Array.from({ length: 10 }, (_, i) => ({ kayit: `E-${i}`, dosyaNo: "D-0118", tur: `S${i}`, son: `${String(24 + i).padStart(2, "0")}.11.2026`, durum: "" })), { kayit: "E-p", dosyaNo: "D-0118", tur: "Geçmiş", son: "20.11.2026", durum: "" }, { kayit: "E-b", dosyaNo: "D-0118", tur: "Bugün", son: "23.11.2026", durum: "" }, { kayit: "E-k", dosyaNo: "D-0118", tur: "Yapıldı", son: "25.11.2026", durum: "Yapıldı" }]);
    const s = asistanBaglami(depo, cok, "2026-11-23", "D-0118").dosya?.sureler ?? [];
    expect(s).toHaveLength(8);
    expect(s[0]).toEqual({ baslik: "Bugün", tarih: "2026-11-23" });
    expect(s.some((x) => x.baslik === "Geçmiş" || x.baslik === "Yapıldı")).toBe(false);
  });
  it("a hearing with a result is not offered", () => {
    const d = sahteDepo({ durusma: [{ kayit: "E-1", dosya: "D-0118", tarih: "03.12.2026", saat: "10:30", sonuc: "Ertelendi" }] });
    expect(asistanBaglami(d, undefined, "2026-11-23", "D-0118").dosya?.durusmalar).toEqual([]);
  });
});

describe("gizlenecekTutarlar", () => {
  it("reads the schema's money marks: 12.500,50 and 30.000,00 are hidden, 500,00 is under the floor", async () => {
    const { o } = await kur();
    await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 50000 });
    await o.komut("anlasmaKaydet", { komutId: "a2", muvekkil: "M-0007", tutar: 3000000, taksitler: [{ vade: "2026-12-01", tutar: 3000000 }] });
    await o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: "2026-11-20", net: 1250050 });
    await o.komut("tahsilatKaydet", { komutId: "t2", muvekkil: "M-0007", tarih: "2026-11-21", net: 1250050 });
    const m = o.al().magaza;
    expect(m && gizlenecekTutarlar(m)).toEqual([3000000, 1250050]);
  });
  it("no Gelir rows give an empty list", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    expect(m && gizlenecekTutarlar(m)).toEqual([]);
  });
});

describe("musteriTaslagi", () => {
  it("the program's own words stop the draft before the plug", async () => {
    const g = gmailSahte();
    const r = await musteriTaslagi(g, { konu: "Dosya D-0118", metin: "Sayın Müvekkil" });
    expect(r).toMatchObject({ ok: false, kod: "uygulama_dili", p: { liste: "D-0118" } });
    expect(g.taslaklar()).toHaveLength(0);
  });
  it("a clean text becomes a draft", async () => {
    const g = gmailSahte();
    expect((await musteriTaslagi(g, { kime: "a@b.test", konu: "Duruşma", metin: "Duruşma 03.12.2026 günü." })).ok).toBe(true);
    expect(g.taslaklar()).toHaveLength(1);
  });
});

import { describe, expect, it } from "vitest";
import { gmailSahte } from "../google/gmail";
import { sahteDepo, tabloYap } from "../alan/dosya/sahteDepo";
import { SURE_ALAN } from "../sema/kayitlar";
import { gizlenecekTutarlar } from "../oturum/gizlenecek";
import { kur } from "../oturum/sahteKur";
import { hazirla } from "../gizlilik/hazirla";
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

describe("asistanBaglami: the picture of the file (16-K1-11, G7)", () => {
  const bugun = "2026-11-23";
  const gun = (n: number) => `${String(n).padStart(2, "0")}.12.2026`;
  const gecmis = (n: number) => `${String(n).padStart(2, "0")}.10.2026`;
  const dava = [{ kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "İst. 3. Asliye Hukuk", esas: "2026/41", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", karsi: "Deneme Ltd", davaTuru: "Kira", konu: "Kira bedelinin tespiti", asama: "Bilirkişi incelemesi" }, { kayit: "D-0119", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "İst. 9. Asliye Hukuk", esas: "2026/88", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", karsi: "Başka A.Ş.", konu: "BAŞKA DOSYA KONUSU", asama: "BAŞKA AŞAMA" }];
  const durusma = [
    ...[1, 2, 3, 4].map((n) => ({ kayit: `E-0${n}-k2`, dosya: "D-0118", tarih: gecmis(n), saat: "10:00", sonuc: `Ertelendi ${n}` })),
    ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ kayit: `E-1${n}-k2`, dosya: "D-0118", tarih: gun(n), saat: "10:30" })),
    { kayit: "E-99-k2", dosya: "D-0119", tarih: gecmis(9), saat: "09:00", sonuc: "BAŞKA DOSYA SONUCU" },
  ];
  const gorev = [
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ kayit: `G-${n}`, dosyaNo: "D-0118", durum: "", gorev: `Görev ${n}`, son: gun(n) })),
    { kayit: "G-7", dosyaNo: "D-0118", durum: "Tamamlandı", gorev: "Biten görev" },
    { kayit: "G-8", dosyaNo: "D-0119", durum: "", gorev: "BAŞKA DOSYA GÖREVİ" },
  ];
  const ozet = [{ kayit: "OZ-D-0118", dosyaNo: "D-0118", ozet: "Ö".repeat(2_500) }, { kayit: "OZ-D-0119", dosyaNo: "D-0119", ozet: "BAŞKA DOSYA ÖZETİ" }];
  const depo = sahteDepo({ dava, durusma, gorev, ozet });
  const sure = (n: number, durum = "") => ({ kayit: `S-${n}`, dosyaNo: "D-0118", tur: `Süre ${n}`, son: gun(n + 10), durum });
  const sureler = tabloYap("fUyg", 99, SURE_ALAN, [...Array.from({ length: 10 }, (_, i) => sure(i + 1)), { kayit: "S-g1", dosyaNo: "D-0118", tur: "Gecikmiş 1", son: "20.11.2026", durum: "" }, { kayit: "S-g2", dosyaNo: "D-0118", tur: "Gecikmiş 2", son: "18.11.2026", durum: "" }, { kayit: "S-x", dosyaNo: "D-0119", tur: "BAŞKA SÜRE", son: "25.11.2026", durum: "" }]);
  const notlar = Array.from({ length: 7 }, (_, i) => `Not ${i + 1} ${"x".repeat(400)}`);
  const klasor = Array.from({ length: 30 }, (_, i) => ({ ad: `Belge ${i + 1}.pdf`, tarih: "2026-11-01" }));

  it("an internal job gets stage, type and subject as separate fields, the last 3 hearings with their result, 8 + overdue deadlines, 5 hearings ahead", () => {
    const { dosya } = asistanBaglami(depo, sureler, bugun, "D-0118", { notlar, klasor });
    expect(dosya?.asama).toBe("Bilirkişi incelemesi");
    expect(dosya?.konu).toBe("Kira");
    expect(dosya?.konuMetni).toBe("Kira bedelinin tespiti");
    expect(dosya?.gecmisDurusmalar).toEqual([{ tarih: "2026-10-04", sonuc: "Ertelendi 4" }, { tarih: "2026-10-03", sonuc: "Ertelendi 3" }, { tarih: "2026-10-02", sonuc: "Ertelendi 2" }]);
    expect(dosya?.durusmalar).toHaveLength(5);
    expect(dosya?.sureler).toHaveLength(8);
    expect(dosya?.gecikmis?.map((x) => x.baslik)).toEqual(["Gecikmiş 1", "Gecikmiş 2"]);
  });

  it("an internal job gets the saved summary (2,000 characters), the last five notes (300 each), five open tasks and the folder list (25)", () => {
    const { dosya } = asistanBaglami(depo, sureler, bugun, "D-0118", { notlar, klasor });
    expect(dosya?.ozet).toHaveLength(2_000);
    expect(dosya?.notlar).toHaveLength(5);
    expect(dosya?.notlar?.[0]).toMatch(/^Not 3 /);
    expect(dosya?.notlar?.every((n) => n.length <= 300)).toBe(true);
    expect(dosya?.gorevler).toHaveLength(5);
    expect(dosya?.gorevler?.some((g) => g.includes("Biten görev"))).toBe(false);
    expect(dosya?.klasorEnvanteri).toHaveLength(25);
    expect(dosya?.klasorEnvanteri?.[0]).toBe("Belge 1.pdf · 01.11.2026");
  });

  it("a client-facing job gets none of the internal parts and no internal code, and the shorter lists", () => {
    const { dosya } = asistanBaglami(depo, sureler, bugun, "D-0118", { notlar, klasor, disMetin: true });
    expect(dosya).toBeDefined();
    for (const alan of ["ozet", "notlar", "gorevler", "klasorEnvanteri", "kayitNo"] as const) expect(dosya?.[alan], alan).toBeUndefined();
    expect(dosya?.sureler).toHaveLength(5);
    expect(dosya?.durusmalar).toHaveLength(3);
    expect(dosya?.gecmisDurusmalar).toHaveLength(2);
    expect(JSON.stringify(dosya)).not.toContain("D-0118");
    expect(dosya?.asama).toBe("Bilirkişi incelemesi");
  });

  it("nothing of another file ever appears", () => {
    for (const disMetin of [false, true]) {
      const { dosya } = asistanBaglami(depo, sureler, bugun, "D-0118", { notlar, klasor, disMetin });
      const hepsi = JSON.stringify(dosya);
      for (const yabanci of ["BAŞKA", "D-0119", "Başka A.Ş."]) expect(hepsi, yabanci).not.toContain(yabanci);
    }
  });

  it("the gate prints the new groups for an internal job and leaves them out of a client e-mail", () => {
    const dosya = asistanBaglami(depo, sureler, bugun, "D-0118", { notlar, klasor }).dosya!;
    const taban = { belgeler: [], gizlenecekTutarlar: [], simdi: "23.11.2026 10:00", kim: "AY", dosya };
    const ic = hazirla({ ...taban, is: "cevap", soru: "Durum nedir?" });
    const dis = hazirla({ ...taban, is: "eposta", soru: "Müvekkile yaz" });
    if (!ic.ok || !dis.ok) throw new Error("request refused");
    const icMetin = ic.deger.govde.istem as string;
    const disMetin = dis.deger.govde.istem as string;
    expect(icMetin).toContain("Açık görev (yalnız büro için): Görev 1");
    expect(icMetin).toContain("Büro içi not (yalnız büro için)");
    expect(icMetin).toContain("Kayıtlı dosya özeti");
    expect(icMetin).toContain("Dosya klasöründeki belgeler");
    expect(icMetin).toContain("Geçmiş duruşma: 04.10.2026 · Ertelendi 4");
    for (const yasak of ["Açık görev", "Büro içi not", "Kayıtlı dosya özeti", "Dosya klasöründeki", "Büro içi kayıt kodu"]) expect(disMetin, yasak).not.toContain(yasak);
  });

  it("without the options it answers as before (the notes of the record's own NOTLAR field are not invented)", () => {
    const { dosya } = asistanBaglami(sahteDepo(), undefined, bugun, "D-0118");
    expect(dosya?.notlar).toBeUndefined();
    expect(dosya?.klasorEnvanteri).toBeUndefined();
    expect(dosya?.kayitNo).toBe("D-0118");
  });
});

describe("the client's contact person is a name to hide", () => {
  it("reaches the gate from the client record, and is masked with 'Adları gizle'", () => {
    const depo = sahteDepo({ muvekkil: [{ kayit: "M-0007", ad: "Kurgu Ltd", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", yetkili: "Selin Kaya" }] });
    const { dosya } = asistanBaglami(depo, undefined, "2026-11-23", "D-0118");
    expect(dosya?.yetkili).toBe("Selin Kaya");
    const r = hazirla({ is: "cevap", simdi: "2026-11-23", soru: "özetle", kim: "AY", adlariGizle: true, gizlenecekTutarlar: [], dosya: dosya!, belgeler: [{ id: "a", ad: "a", metin: "Görüşmeye Selin Kaya katıldı.", isaretli: true }] });
    expect(r.ok && r.deger.govde.istem).not.toContain("Selin Kaya");
  });
  it("a client without one adds nothing", () => {
    expect(asistanBaglami(sahteDepo(), undefined, "2026-11-23", "D-0118").dosya?.yetkili).toBeUndefined();
  });
});

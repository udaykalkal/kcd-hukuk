import { describe, expect, it } from "vitest";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

/** Daily work (plan D2, D15): a file's details and the responsible lawyer are changed where the lawyer sees them. */
const DOSYA = SAHTE_DOSYA.dosya as string;
const UYG = SAHTE_DOSYA.uygulama as string;
type K = Awaited<ReturnType<typeof kur>>;
const satir = (k: K, dosya: string, sekme: string, no: string): Record<string, string> => {
  const g = k.sheets.hucreler(dosya, sekme) as string[][];
  const r = g.find((x) => x[0] === no) ?? [];
  return Object.fromEntries((g[0] ?? []).map((b, i) => [b, String(r[i] ?? "")]));
};
const baskasi = (k: K): string => k.o.al().magaza?.baglanti?.ekip.find((e) => e.aktif && e.kisa !== "AY")?.kisa ?? "";

describe("dosyaBilgiDuzenle", () => {
  it("writes every changed detail in one command, mirrors the court onto the coming hearing, and undoes as one", async () => {
    const k = await kur();
    const y = await k.o.komut("dosyaBilgiDuzenle", { komutId: "b1", dosya: "D-0118", alanlar: { merci: "İst. 9. Asliye Hukuk", karsi: "Başka Ltd", esas: "2026/41" } });
    expect(y.yanit.durum).toBe("yazildi");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["KARŞI TARAF"]).toBe("Başka Ltd.");
    const dosyaSatiri = satir(k, DOSYA, "DAVALAR", "D-0118");
    const mahkeme = dosyaSatiri["MAHKEME"] ?? dosyaSatiri["MERCİ"] ?? "";
    expect(mahkeme).toContain("9");
    expect(JSON.stringify(k.sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR"))).toContain(mahkeme);
    await k.o.geriAl("b1");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["KARŞI TARAF"]).toBe("Deneme Ltd");
  });

  it("refuses a status, an unknown lawyer and a change of nothing", async () => {
    const k = await kur();
    const dene = async (alanlar: Record<string, string>) => (await k.o.komut("dosyaBilgiDuzenle", { komutId: "b2", dosya: "D-0118", alanlar })).yanit;
    expect(await dene({ durum: "Kapandı" })).toMatchObject({ durum: "reddedildi", kod: "durum_olaylarla" });
    expect(await dene({ sorumlu: "ZZ" })).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    expect(await dene({ karsi: "Deneme Ltd" })).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

describe("sorumluDegistir", () => {
  async function hazirla() {
    const k = await kur();
    const yeni = baskasi(k);
    expect(yeni).not.toBe("");
    await k.o.komut("gorevEkle", { komutId: "g1", is: "Benim açık işim", dosya: "D-0118", son: "2026-12-01", sorumlu: "AY" });
    await k.o.komut("gorevEkle", { komutId: "g2", is: "Biten işim", dosya: "D-0118", son: "2026-12-01", sorumlu: "AY" });
    const g = k.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    await k.o.komut("gorevTamamla", { komutId: "g3", gorev: g[2]?.[0] ?? "" });
    return { k, yeni, gorevler: () => (k.sheets.hucreler(UYG, "GÖREVLER") as string[][]).slice(1) };
  }
  const sorumlular = (r: string[][], baslik: string[]) => r.map((x) => x[baslik.indexOf("SORUMLU")]);

  it("moves the file alone when nothing else is asked", async () => {
    const { k, yeni, gorevler } = await hazirla();
    expect((await k.o.komut("sorumluDegistir", { komutId: "s1", tur: "dosya", no: "D-0118", sorumlu: yeni })).yanit.durum).toBe("yazildi");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])).toEqual(["AY", "AY"]);
  });

  it("with the open work: only the open tasks the previous lawyer held move; done ones stay", async () => {
    const { k, yeni, gorevler } = await hazirla();
    await k.o.komut("sorumluDegistir", { komutId: "s2", tur: "dosya", no: "D-0118", sorumlu: yeni, acikIsler: true });
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])).toEqual([yeni, "AY"]);
  });

  it("for a client: the client, and with the open work their open files and the tasks on them; closed files stay", async () => {
    const { k, yeni, gorevler } = await hazirla();
    await k.o.komut("sorumluDegistir", { komutId: "s3", tur: "muvekkil", no: "M-0007", sorumlu: yeni, acikIsler: true });
    expect(satir(k, SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER", "M-0007")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(satir(k, DOSYA, "İCRA", "D-0120")["SORUMLU AVUKAT"]).not.toBe(yeni);
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])[0]).toBe(yeni);
  });
});

describe("who is responsible for a new record", () => {
  it("a new file takes the client's lawyer unless one is picked", async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("sorumluDegistir", { komutId: "s4", tur: "muvekkil", no: "M-0007", sorumlu: yeni });
    const y = await k.o.komut("dosyaAc", { komutId: "d1", tur: "dava", m: "M-0007", mahkeme: "Ankara 1. İş" });
    const no = /D-[\w-]+/.exec(y.etkinlik ?? "")?.[0] ?? "";
    expect(satir(k, DOSYA, "DAVALAR", no)["SORUMLU AVUKAT"]).toBe(yeni);
  });
});

describe("who is responsible for a deadline (D16, D17)", () => {
  it("goes to the file's lawyer unless picked, and can be handed on later", async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("sorumluDegistir", { komutId: "s5", tur: "dosya", no: "D-0118", sorumlu: yeni });
    await k.o.komut("sureBelirle", { komutId: "e1", kaynak: "elle", dosya: "D-0118", baslik: "Deneme süresi", sonGun: "2026-12-10", neden: "deneme" });
    const sureler = () => (k.sheets.hucreler(UYG, "SÜRELER") as string[][]);
    const kim = () => sureler()[1]?.[(sureler()[0] ?? []).indexOf("SORUMLU")];
    expect(kim()).toBe(yeni);
    await k.o.komut("sureBelirle", { komutId: "e2", kayitNo: sureler()[1]?.[0] ?? "", kaynak: "elle", sonGun: "2026-12-10", neden: "devir", sorumlu: "AY" });
    expect(kim()).toBe("AY");
  });
});

describe("status and stage set by the lawyer (D5, D6)", () => {
  const dava = (k: K, no = "D-0118") => satir(k, DOSYA, "DAVALAR", no);

  it("status moves between Derdest, Karara çıktı, İstinaf and Yargıtay; a closed file is reopened first", async () => {
    const k = await kur();
    for (const durum of ["İstinaf", "Yargıtay", "Karara çıktı", "Derdest"]) {
      expect((await k.o.komut("dosyaDurumSec", { komutId: `d-${durum}`, dosya: "D-0118", durum })).yanit.durum).toBe("yazildi");
      expect(dava(k).DURUM).toBe(durum);
    }
    expect((await k.o.komut("dosyaDurumSec", { komutId: "dk", dosya: "D-0118", durum: "Kapandı" })).yanit).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    expect((await k.o.komut("dosyaDurumSec", { komutId: "di", dosya: "D-0120", durum: "Derdest" })).yanit).toMatchObject({ durum: "reddedildi", kod: "dosya_kapali" });
  });

  it("a stage sets its status too; the office's own stage note is kept in Not", async () => {
    const k = await kur();
    const asama = (a: string, id: string) => k.o.komut("dosyaAsamaSec", { komutId: id, dosya: "D-0118", asama: a });
    await k.o.komut("dosyaBilgiDuzenle", { komutId: "n1", dosya: "D-0118", alanlar: { not: "Eski not" } });
    k.sheets.elleYaz(DOSYA, "DAVALAR", 2, (k.sheets.hucreler(DOSYA, "DAVALAR")[0] as string[]).indexOf("HANGİ AŞAMADA") + 1, "C3 YAPILACAK");
    await k.o.baglan();
    expect((await asama("Tahkikat", "a1")).yanit.durum).toBe("yazildi");
    expect(dava(k)["HANGİ AŞAMADA"]).toBe("Tahkikat");
    expect(dava(k).NOTLAR).toContain("Eski not");
    expect(dava(k).NOTLAR).toContain("C3 YAPILACAK");
    await asama("Karar", "a2");
    expect(dava(k).DURUM).toBe("Karara çıktı");
    await asama("Kesinleşti", "a3");
    expect(dava(k)["HANGİ AŞAMADA"]).toBe("Kesinleşti");
    expect((await asama("Uydurma", "a4")).yanit).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
  });
});

describe("a client's status (D1)", () => {
  const muv = (k: K, no: string) => satir(k, SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER", no);
  it("goes Aktif → Aday → Aktif, a new client can be saved as Aday, and opening a file can make them Aktif", async () => {
    const k = await kur();
    expect((await k.o.komut("muvekkilAdayYap", { komutId: "m1", m: "M-0009" })).yanit.durum).toBe("yazildi");
    expect(muv(k, "M-0009").DURUM).toBe("Aday");
    expect((await k.o.komut("muvekkilAktifYap", { komutId: "m2", m: "M-0009" })).yanit.durum).toBe("yazildi");
    expect(muv(k, "M-0009").DURUM).toBe("Aktif");
    const y = await k.o.komut("muvekkilEkle", { komutId: "m3", ad: "Deneme Aday Kişi", aday: true });
    const no = /M-[\w-]+/.exec(y.etkinlik ?? "")?.[0] ?? "";
    expect(muv(k, no).DURUM).toBe("Aday");
    await k.o.komut("dosyaAc", { komutId: "m4", tur: "dava", m: no, mahkeme: "Ankara 2. İş", aktifYap: true });
    expect(muv(k, no).DURUM).toBe("Aktif");
  });
});

describe("mistakes put right (D9, D10, D11)", () => {
  const DUR = SAHTE_DOSYA.durusma as string;
  const hucre = (k: K, dosya: string, sekme: string, satirNo: number, baslik: string) => {
    const g = k.sheets.hucreler(dosya, sekme) as string[][];
    return g[satirNo]?.[(g[0] ?? []).indexOf(baslik)] ?? "";
  };

  it("a hearing is linked to its file: empty details come from the file, typed ones stay", async () => {
    const k = await kur();
    const b = (x: string) => (k.sheets.hucreler(DUR, "DURUŞMALAR")[0] as string[]).indexOf(x);
    k.sheets.elleYaz(DUR, "DURUŞMALAR", 2, b("DOSYA KCD NO") + 1, "");
    k.sheets.elleYaz(DUR, "DURUŞMALAR", 2, b("DAVA KONUSU") + 1, "Elle yazılan konu");
    await k.o.baglan();
    expect((await k.o.komut("durusmaDosyaBagla", { komutId: "h1", kayitNo: "E-0501-k2", dosya: "D-0119" })).yanit.durum).toBe("yazildi");
    expect(hucre(k, DUR, "DURUŞMALAR", 1, "DOSYA KCD NO")).toBe("D-0119");
    expect(hucre(k, DUR, "DURUŞMALAR", 1, "DAVA KONUSU")).toBe("Elle yazılan konu");
    expect((await k.o.komut("durusmaDosyaBagla", { komutId: "h2", kayitNo: "E-0501-k2", dosya: "D-9999" })).yanit).toMatchObject({ durum: "reddedildi", kod: "dosya_yok" });
  });

  it("a result entered wrongly is corrected; one without a result cannot be", async () => {
    const k = await kur({}, undefined, { simdi: "2026-12-04T07:00:00Z" });
    expect((await k.o.komut("durusmaSonucDuzelt", { komutId: "r0", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "x" })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
    await k.o.komut("durusmaSonucGir", { komutId: "r1", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Yanlış özet" });
    expect((await k.o.komut("durusmaSonucDuzelt", { komutId: "r2", kayitNo: "E-0501-k2", tur: "Ara karar", ozet: "Doğru özet" })).yanit.durum).toBe("yazildi");
    const tum = JSON.stringify(k.sheets.hucreler(DUR, "DURUŞMALAR"));
    expect(tum).toContain("Ara karar — Doğru özet");
    expect(tum).not.toContain("Yanlış özet");
  });

  it("a deadline marked done by mistake is opened again", async () => {
    const k = await kur();
    await k.o.komut("sureBelirle", { komutId: "e1", kaynak: "elle", dosya: "D-0118", baslik: "Deneme süresi", sonGun: "2026-12-10", neden: "deneme" });
    const no = hucre(k, UYG, "SÜRELER", 1, "KCD NO");
    expect((await k.o.komut("sureGeriAc", { komutId: "e2", kayitNo: no })).yanit).toMatchObject({ durum: "reddedildi" });
    await k.o.komut("sureTamamla", { komutId: "e3", kayitNo: no });
    expect((await k.o.komut("sureGeriAc", { komutId: "e4", kayitNo: no })).yanit.durum).toBe("yazildi");
    expect(hucre(k, UYG, "SÜRELER", 1, "DURUM")).toBe("Onaylandı");
    expect(hucre(k, UYG, "SÜRELER", 1, "TAMAMLANMA TARİHİ")).toBe("");
  });
});

describe("an enforcement file's letter-delivery cell (N-03)", () => {
  it("is not overwritten by the day of a hearing", async () => {
    const k = await kur();
    await k.o.komut("dosyaDurumSec", { komutId: "x0", dosya: "D-0118", durum: "Derdest" });
    await k.o.komut("dosyaYenidenAc", { komutId: "x1", dosya: "D-0120", neden: "deneme" });
    const basliklar = k.sheets.hucreler(DOSYA, "İCRA")[0] as string[];
    const sutun = basliklar.indexOf("MEKTUP TESLİM TARİHİ / TESLİM ALAN");
    k.sheets.elleYaz(DOSYA, "İCRA", 2, sutun + 1, "12.10.2026 kâtip teslim aldı");
    await k.o.baglan();
    expect((await k.o.komut("durusmaEkle", { komutId: "x2", dosya: "D-0120", tarih: "2026-12-15", saat: "09:30" })).yanit.durum).toBe("yazildi");
    expect((k.sheets.hucreler(DOSYA, "İCRA")[1] as string[])[sutun]).toBe("12.10.2026 kâtip teslim aldı");
  });
});

describe("correcting an amount keeps its column (M-02)", () => {
  it("an income line that is not called Avans stays income", async () => {
    const k = await kur();
    await k.o.komut("masrafEkle", { komutId: "p1", muvekkil: "M-0007", tarih: "2026-11-20", nevi: "Avans", tutar: 10_000 });
    const ham = () => Object.values(k.o.al().magaza?.dosyalar ?? {}).find((d) => d.rol.startsWith("masraf:"));
    const f = ham();
    const tablo = f?.tablolar.find((t) => (t.okuma?.kayitlar.length ?? 0) > 0);
    const satirKaydi = tablo?.okuma?.kayitlar.at(-1);
    expect(satirKaydi).toBeTruthy();
    const ad = tablo?.sekme.ad ?? "";
    const g = () => k.sheets.hucreler(f?.id ?? "", ad) as string[][];
    const bas = g().findIndex((r) => r.includes("NEVİ"));
    const kol = (x: string) => (g()[bas] ?? []).indexOf(x);
    const satirNo = g().findIndex((r) => r.includes(satirKaydi?.kayitNo ?? "?"));
    // an imported line: income, with the office's own word for it
    k.sheets.elleYaz(f?.id ?? "", ad, satirNo + 1, kol("NEVİ") + 1, "İade geldi");
    await k.o.baglan();
    expect((await k.o.komut("masrafDuzenle", { komutId: "p2", kayitNo: satirKaydi?.kayitNo ?? "", alanlar: { tutar: 20_000 } })).yanit.durum).toBe("yazildi");
    expect(String(g()[satirNo]?.[kol("GELİR")])).toContain("200");
    expect(String(g()[satirNo]?.[kol("GİDER")] ?? "")).toBe("");
  });
});

describe("status set back does not leave a contradicting stage", () => {
  it("Derdest after Kesinleşti or Kanun yolu clears that stage; an earlier stage stays", async () => {
    const k = await kur();
    const dava = () => satir(k, DOSYA, "DAVALAR", "D-0118");
    await k.o.komut("dosyaAsamaSec", { komutId: "c1", dosya: "D-0118", asama: "Kesinleşti" });
    await k.o.komut("dosyaDurumSec", { komutId: "c2", dosya: "D-0118", durum: "Derdest" });
    expect(dava()["HANGİ AŞAMADA"]).toBe("");
    await k.o.komut("dosyaAsamaSec", { komutId: "c3", dosya: "D-0118", asama: "Tahkikat" });
    await k.o.komut("dosyaDurumSec", { komutId: "c4", dosya: "D-0118", durum: "Karara çıktı" });
    await k.o.komut("dosyaDurumSec", { komutId: "c5", dosya: "D-0118", durum: "Derdest" });
    expect(dava()["HANGİ AŞAMADA"]).toBe("Tahkikat");
  });
});

describe("an income that is not linked to a client yet (D12)", () => {
  it("can still get its day and amount corrected; its link stays empty", async () => {
    const k = await kur();
    const y = await k.o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: "2026-11-20", net: 10_000 });
    const no = /T-[\w-]+/.exec(y.etkinlik ?? "")?.[0] ?? "";
    expect(no).not.toBe("");
    const dosya = Object.values(k.o.al().magaza?.dosyalar ?? {}).find((d) => d.tablolar.some((t) => t.okuma?.kayitlar.some((r) => r.kayitNo === no)));
    const ad = dosya?.tablolar.find((t) => t.okuma?.kayitlar.some((r) => r.kayitNo === no))?.sekme.ad ?? "";
    const g = () => k.sheets.hucreler(dosya?.id ?? "", ad) as string[][];
    const satirNo = g().findIndex((r) => r.includes(no));
    const kolonlar = g().find((r) => r.includes("MÜVEKKİL NO")) ?? [];
    k.sheets.elleYaz(dosya?.id ?? "", ad, satirNo + 1, kolonlar.indexOf("MÜVEKKİL NO") + 1, "");
    await k.o.baglan();
    expect((await k.o.komut("tahsilatDuzenle", { komutId: "t2", kayitNo: no, alanlar: { tarih: "2026-11-21", net: 20_000 } })).yanit.durum).toBe("yazildi");
    expect(String(g()[satirNo]?.[kolonlar.indexOf("MÜVEKKİL NO")] ?? "")).toBe("");
    expect(g()[satirNo]?.join("|")).toContain("21.11.2026");
  });
});

describe("buroDegistir (publish 1.16)", () => {
  const baskaBuro = (k: K, simdiki: string): string => k.o.al().magaza?.baglanti?.burolar.find((b) => b.kod !== simdiki)?.kod ?? "";
  const muvekkil = (k: K) => satir(k, SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER", "M-0007");

  it("moves one file, and undoes", async () => {
    const k = await kur();
    const eski = satir(k, DOSYA, "DAVALAR", "D-0118")["BÜRO"] ?? "";
    const yeni = baskaBuro(k, eski);
    expect(yeni).not.toBe("");
    expect((await k.o.komut("buroDegistir", { komutId: "o1", tur: "dosya", no: "D-0118", buro: yeni })).yanit.durum).toBe("yazildi");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["BÜRO"]).toBe(yeni);
    await k.o.geriAl("o1");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["BÜRO"]).toBe(eski);
  });

  it("for a client: the client alone, or with the open files that were in the same office; closed files stay", async () => {
    const k = await kur();
    const eski = muvekkil(k)["BÜRO"] ?? "";
    const yeni = baskaBuro(k, eski);
    const kapali = satir(k, DOSYA, "İCRA", "D-0120")["BÜRO"];
    await k.o.komut("buroDegistir", { komutId: "o2", tur: "muvekkil", no: "M-0007", buro: yeni, acikDosyalar: true });
    expect(muvekkil(k)["BÜRO"]).toBe(yeni);
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["BÜRO"]).toBe(yeni);
    expect(satir(k, DOSYA, "İCRA", "D-0120")["BÜRO"]).toBe(kapali);
  });

  it("refuses an unknown office and the same one", async () => {
    const k = await kur();
    const dene = async (buro: string) => (await k.o.komut("buroDegistir", { komutId: "o3", tur: "muvekkil", no: "M-0007", buro })).yanit;
    expect(await dene("Olmayan")).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    expect(await dene(muvekkil(k)["BÜRO"] ?? "")).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

describe("a hearing typed with a past day (publish 1.18)", () => {
  it("is asked about when the form says so, and accepted once confirmed", async () => {
    const k = await kur();
    const g = { dosya: "D-0118", tarih: "2026-11-20", saat: "10:00", gecmisSor: true };
    expect((await k.o.komut("durusmaEkle", { komutId: "p1", ...g })).yanit).toMatchObject({ durum: "reddedildi", kod: "durusma_olagan_disi", p: { neden: "tarih geçmişte" } });
    expect((await k.o.komut("durusmaEkle", { komutId: "p2", ...g, kuskuOnay: true })).yanit.durum).toBe("yazildi");
  });
});

describe("several attendees (publish 1.18)", () => {
  it("writes both people on the hearing", async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("durusmaEkle", { komutId: "k1", dosya: "D-0118", tarih: "2026-12-07", saat: "10:00" });
    const g = k.sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR") as string[][];
    const sutun = (ad: string) => (g[0] ?? []).findIndex((x) => String(x).toLocaleUpperCase("tr").includes(ad));
    const no = String(g[g.length - 1]?.[sutun("KCD NO")] ?? "");
    expect((await k.o.komut("durusmaAlanDuzenle", { komutId: "k2", kayitNo: no, alanlar: { katilan: ["AY", yeni] } })).yanit).toMatchObject({ durum: "yazildi" });
    const son = k.sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR") as string[][];
    expect(son[son.length - 1]?.[sutun("KATILAN")]).toBe(`AY, ${yeni}`);
  });
});

describe("reopening a file (publish 1.22)", () => {
  it("puts back the status the lawyer chooses, Derdest when none is said", async () => {
    const k = await kur();
    const durum = () => satir(k, DOSYA, "DAVALAR", "D-0118")["DURUM"];
    await k.o.komut("dosyaKapat", { komutId: "y1", dosya: "D-0118", neden: "deneme" });
    expect((await k.o.komut("dosyaYenidenAc", { komutId: "y2", dosya: "D-0118", neden: "yanlış kapandı", durum: "İstinaf" })).yanit.durum).toBe("yazildi");
    expect(durum()).toBe("İstinaf");
    await k.o.komut("dosyaKapat", { komutId: "y3", dosya: "D-0118", neden: "deneme" });
    expect((await k.o.komut("dosyaYenidenAc", { komutId: "y4", dosya: "D-0118", neden: "x", durum: "Kapandı" })).yanit).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    await k.o.komut("dosyaYenidenAc", { komutId: "y5", dosya: "D-0118", neden: "x" });
    expect(durum()).toBe("Derdest");
  });
});

describe("topluDosyaDegistir", () => {
  const ikisi = async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("gorevEkle", { komutId: "g1", is: "Açık iş", dosya: "D-0118", son: "2026-12-01", sorumlu: "AY" });
    return { k, yeni };
  };
  const d = (k: K) => satir(k, DOSYA, "DAVALAR", "D-0118");
  const i = (k: K) => satir(k, DOSYA, "DAVALAR", "D-0119");

  it("sets the lawyer and the status of several files in one save, moves their open work, and undoes as one", async () => {
    const { k, yeni } = await ikisi();
    const once = [d(k)["SORUMLU AVUKAT"], d(k)["DURUM"], i(k)["SORUMLU AVUKAT"], i(k)["DURUM"]];
    const y = await k.o.komut("topluDosyaDegistir", { komutId: "t1", dosyalar: ["D-0118", "D-0119"], sorumlu: yeni, durum: "İstinaf", acikIsler: true });
    expect(y.yanit.durum).toBe("yazildi");
    expect([d(k)["SORUMLU AVUKAT"], d(k)["DURUM"], i(k)["SORUMLU AVUKAT"], i(k)["DURUM"]]).toEqual([yeni, "İstinaf", yeni, "İstinaf"]);
    const g = k.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    expect(g[1]?.[(g[0] ?? []).indexOf("SORUMLU")]).toBe(yeni);
    await k.o.geriAl("t1");
    expect([d(k)["SORUMLU AVUKAT"], d(k)["DURUM"], i(k)["SORUMLU AVUKAT"], i(k)["DURUM"]]).toEqual(once);
  });

  it("passes over a file that already has the value, and refuses when nothing at all would change", async () => {
    const { k, yeni } = await ikisi();
    await k.o.komut("sorumluDegistir", { komutId: "s1", tur: "dosya", no: "D-0118", sorumlu: yeni });
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t2", dosyalar: ["D-0118", "D-0119"], sorumlu: yeni })).yanit.durum).toBe("yazildi");
    expect(i(k)["SORUMLU AVUKAT"]).toBe(yeni);
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t3", dosyalar: ["D-0118", "D-0119"], sorumlu: yeni })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });

  it("writes nothing when one of them cannot be changed, and refuses an empty choice", async () => {
    const { k, yeni } = await ikisi();
    const once = d(k)["SORUMLU AVUKAT"];
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t4", dosyalar: ["D-0118", "D-9999"], sorumlu: yeni })).yanit).toMatchObject({ durum: "reddedildi", kod: "kayit_yok" });
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t5", dosyalar: ["D-0118"] })).yanit).toMatchObject({ durum: "reddedildi", kod: "zorunlu_alan" });
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t6", dosyalar: [], sorumlu: yeni })).yanit).toMatchObject({ durum: "reddedildi", kod: "zorunlu_alan" });
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t7", dosyalar: ["D-0118"], durum: "Kapandı" })).yanit).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    expect((await k.o.komut("topluDosyaDegistir", { komutId: "t8", dosyalar: ["D-0118", "D-0120"], durum: "İstinaf" })).yanit).toMatchObject({ durum: "reddedildi", kod: "dosya_kapali" });
    expect(d(k)["SORUMLU AVUKAT"]).toBe(once);
    expect(d(k)["DURUM"]).toBe("Derdest");
  });
});

describe("asamaGorevleri (publish 2.2): the office's task list per stage", () => {
  it("is saved per stage, keeping the other stages, and read back with the connection", async () => {
    const k = await kur();
    const yaz = (komutId: string, v: unknown) => k.o.komut("ayarYaz", { komutId, anahtar: "asamaGorevleri", deger: JSON.stringify(v) });
    expect((await yaz("a1", { "dava|Tahkikat": ["Tanık listesi"] })).yanit.durum).toBe("yazildi");
    expect((await yaz("a2", { "dava|Karar": ["Kararı müvekkile bildir"] })).yanit.durum).toBe("yazildi");
    expect(k.o.al().magaza?.baglanti?.ayarlar.asamaGorevleri).toEqual({ "dava|Tahkikat": ["Tanık listesi"], "dava|Karar": ["Kararı müvekkile bildir"] });
    expect((await yaz("a3", { "dava|Karar": "yazı" })).yanit).toMatchObject({ durum: "reddedildi", kod: "deger_gecersiz" });
  });
});

describe("dosyaTuruDegistir (publish 1.39)", () => {
  const no = (k: K, sekme: string) => (k.sheets.hucreler(DOSYA, sekme) as string[][]).filter((r) => r[0] === "D-0118").length;
  it("moves a file to another kind under the same number, keeps what has no place in the note, and can be moved back", async () => {
    const k = await kur();
    await k.o.komut("gorevEkle", { komutId: "g1", is: "Bağlı görev", dosya: "D-0118", son: "2026-12-01" });
    const once = satir(k, DOSYA, "DAVALAR", "D-0118");
    const y = await k.o.komut("dosyaTuruDegistir", { komutId: "tur1", dosya: "D-0118", tur: "arabuluculuk" });
    expect(y.yanit.durum).toBe("yazildi");
    expect([no(k, "DAVALAR"), no(k, "ARABULUCULUK")]).toEqual([0, 1]);
    const yeni = satir(k, DOSYA, "ARABULUCULUK", "D-0118");
    expect(Object.values(yeni)).toContain(once["SORUMLU AVUKAT"]);
    expect(Object.values(yeni).join(" ")).toContain("Deneme Ltd");
    // the linked task still finds its file
    expect(JSON.stringify(k.sheets.hucreler(UYG, "GÖREVLER"))).toContain("D-0118");
    expect((await k.o.komut("dosyaTuruDegistir", { komutId: "tur2", dosya: "D-0118", tur: "arabuluculuk" })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
    expect((await k.o.komut("dosyaTuruDegistir", { komutId: "tur3", dosya: "D-0118", tur: "dava" })).yanit.durum).toBe("yazildi");
    expect([no(k, "DAVALAR"), no(k, "ARABULUCULUK")]).toEqual([1, 0]);
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["MÜVEKKİL"]).toBe(once["MÜVEKKİL"]);
  });
  it("where the new kind's list has no note column, asks for the carried words to be noted first and loses nothing silently (found on screen)", async () => {
    const k = await kur({ icra: ["not"] });
    await k.o.komut("dosyaAsamaSec", { komutId: "as1", dosya: "D-0118", asama: "Tahkikat" });
    const dene = async (komutId: string, aktarildi?: boolean) => (await k.o.komut("dosyaTuruDegistir", { komutId, dosya: "D-0118", tur: "icra", ...(aktarildi ? { aktarildi } : {}) })).yanit;
    expect(await dene("tur6")).toMatchObject({ durum: "reddedildi", kod: "not_sutunu_yok" });
    expect((await dene("tur7", true)).durum).toBe("yazildi");
    expect([no(k, "DAVALAR"), no(k, "İCRA")]).toEqual([0, 1]);
  });
  it("refuses a closed file and an unknown one", async () => {
    const k = await kur();
    expect((await k.o.komut("dosyaTuruDegistir", { komutId: "tur4", dosya: "D-0120", tur: "dava" })).yanit).toMatchObject({ durum: "reddedildi", kod: "dosya_kapali" });
    expect((await k.o.komut("dosyaTuruDegistir", { komutId: "tur5", dosya: "D-9999", tur: "dava" })).yanit).toMatchObject({ durum: "reddedildi", kod: "kayit_yok" });
  });
});

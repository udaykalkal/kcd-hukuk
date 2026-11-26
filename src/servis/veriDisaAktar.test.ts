import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import type { Magaza } from "../oturum/baglan";
import { TUR_TANIMI } from "../sema/tur";
import { BOS_SECIM, GRUPLAR, turGrubu, dosyaYap, grubuIsaretle, grupDurumu, istanbulParcalari, satirKalir, secilenToplam, sutunlar, tabloListesi, temizBaslangicOku, type Secim, type TabloBilgi, UYARI_METNI } from "./veriDisaAktar";
import { hucreleriOku, sayfalariOku, zipOku } from "./xlsxOku.testYardim";

const DOSYA = SAHTE_DOSYA.dosya ?? "";
const MASRAF = SAHTE_DOSYA.masraf ?? "";

async function ofis(): Promise<{ m: Magaza }> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici: true } });
  // a dava with its parties, two dates; a second one with no date
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 10, "15.03.2026");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 11, "İstanbul 3. İş Mahkemesi");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 12, "2026/45 E.");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 13, "Şahin A.Ş.");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 3, 10, "20.01.2024");
  // a masraf row: a date, an income and an expense
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 2, "10.11.2026");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 3, "M-0001");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 5, "D-0001");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 7, "=SUM(A1:A9) harç");
  t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", 2, 9, "1.234,56");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const m = t.oturum.al().magaza;
  if (!m) throw new Error("no store");
  return { m };
}

const hepsi = (m: Magaza): Secim => ({ ...BOS_SECIM, tablolar: new Set(tabloListesi(m).map((t) => t.anahtar)) });
const SIMDI = new Date("2026-11-26T11:30:00Z"); // 14:30 in Istanbul

async function yap(m: Magaza, secim: Secim, ek: Partial<Parameters<typeof dosyaYap>[0]> = {}) {
  const r = await dosyaYap({ magaza: m, secim, kim: "Ayşe Yılmaz", simdi: SIMDI, surum: "KCD Hukuk 2.0 test", ...ek });
  if (!r.ok) throw new Error("stopped");
  const d = zipOku(r.bayt);
  const sayfalar = sayfalariOku(d);
  const sayfa = (ad: string) => {
    const s = sayfalar.find((x) => x.ad === ad);
    if (!s) throw new Error(`no sheet ${ad}: ${sayfalar.map((x) => x.ad).join(", ")}`);
    return hucreleriOku(s.xml);
  };
  return { r, d, sayfalar, sayfa };
}

describe("the table list", () => {
  it("lists every table of the session once, each in exactly one group, with its row count", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const beklenen = [...Object.values(m.dosyalar), ...(m.baglantiDosyasi ? [m.baglantiDosyasi] : [])].reduce((a, d) => a + d.tablolar.length, 0);
    expect(l).toHaveLength(beklenen);
    expect(new Set(l.map((t) => t.anahtar)).size).toBe(l.length);
    for (const t of l) expect(GRUPLAR.some((g) => g.no === t.grup), t.ad).toBe(true);
    expect(l.find((t) => t.tur === "DAVALAR")).toMatchObject({ ad: "Davalar", grup: "dosya", satir: 2 });
    expect(l.find((t) => t.tur === "MUVEKKILLER")).toMatchObject({ grup: "muvekkil", satir: 1 });
    expect(l.find((t) => t.tur === "MASRAF_DEFTERI")).toMatchObject({ grup: "mali", satir: 1 });
    expect(l.find((t) => t.tur === "AYARLAR")?.grup).toBe("ayar");
    expect(l.find((t) => t.tur === "EKIP")?.grup).toBe("kisi");
    expect(l.find((t) => t.tur === "EMSALLER")?.grup).toBe("ictihat");
    expect(l.find((t) => t.tur === "TEBLIGAT")?.grup).toBe("belge");
    expect(l.find((t) => t.tur === "SURELER")?.grup).toBe("durusma");
    expect(l.find((t) => t.tur === "GOREVLER")?.grup).toBe("gorev");
    // a grid with no schema in a Masraf file is Mali; the logs with no group are Diğer
    expect(l.filter((t) => t.tur === "ham").every((t) => t.grup === "mali")).toBe(true);
    expect(l.find((t) => t.tur === "ETKINLIK")?.grup).toBe("diger");
    // the groups come in the order of the tick list
    const sira = l.map((t) => GRUPLAR.findIndex((g) => g.no === t.grup));
    expect([...sira].sort((a, b) => a - b)).toEqual(sira);
  });

  it("every table kind of the contract has a group and a Turkish name: nothing is left to Diğer by accident", () => {
    const diger = Object.keys(TUR_TANIMI).filter((k) => turGrubu(k, "uygulama") === "diger");
    expect(diger.sort()).toEqual(["ETKINLIK", "HATALAR"]);
    expect(turGrubu("AY_TABLOSU", "gelir")).toBe("mali");
    expect(turGrubu("BILINMEYEN", "gelir")).toBe("mali");
    expect(turGrubu("BILINMEYEN", "dosya")).toBe("diger");
  });

  it("tells tables of one name apart: each file's Silinenler by its file, the Biten tabs by their titles; all names stay unique", async () => {
    const { m } = await ofis();
    const adlar = tabloListesi(m).map((t) => t.ad);
    expect(new Set(adlar).size).toBe(adlar.length);
    expect(adlar.filter((a) => a.startsWith("Silinenler"))).toContain("Silinenler (dosya listesi)");
  });

  it("ticks and unticks a whole group; a half-ticked group says so; the totals follow", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    let s: ReadonlySet<string> = new Set();
    s = grubuIsaretle(s, l, "dosya", true);
    expect(grupDurumu(s, l, "dosya")).toBe("tam");
    expect(grupDurumu(s, l, "mali")).toBe("yok");
    const bir = l.find((t) => t.grup === "dosya") as TabloBilgi;
    const eksik = new Set(s);
    eksik.delete(bir.anahtar);
    expect(grupDurumu(eksik, l, "dosya")).toBe("kismen");
    expect(secilenToplam(l, s)).toEqual({ tablo: l.filter((t) => t.grup === "dosya").length, satir: 2 });
    expect(grupDurumu(grubuIsaretle(s, l, "dosya", false), l, "dosya")).toBe("yok");
  });

  it("reads a clean-start day when the office has one and ignores a missing or odd setting", async () => {
    const { m } = await ofis();
    expect(temizBaslangicOku(m)).toBe("2000-01-01"); // the made-up office carries the clean-start setting
    const ayarli = (v: unknown): Magaza => ({ ...m, baglanti: m.baglanti ? { ...m.baglanti, ayarlar: { ...m.baglanti.ayarlar, temizBaslangic: v } } : null });
    expect(temizBaslangicOku(ayarli("2026-01-01"))).toBe("2026-01-01");
    expect(temizBaslangicOku(ayarli({ tarih: "2026-02-03" }))).toBe("2026-02-03");
    expect(temizBaslangicOku(ayarli("dün"))).toBeNull();
    expect(temizBaslangicOku(ayarli(5))).toBeNull();
    expect(temizBaslangicOku(null)).toBeNull();
  });
});

describe("the date range", () => {
  const s = { baslangic: "2026-01-01", bitis: "2026-06-30", eskiDahil: true };
  it("keeps what is inside, drops what is outside, and keeps a row with no readable date", () => {
    expect(satirKalir("2026-03-15", s, null)).toBe(true);
    expect(satirKalir("2026-01-01", s, null)).toBe(true);
    expect(satirKalir("2026-06-30", s, null)).toBe(true);
    expect(satirKalir("2025-12-31", s, null)).toBe(false);
    expect(satirKalir("2026-07-01", s, null)).toBe(false);
    expect(satirKalir("2026-03-15T09:30", s, null)).toBe(true);
    expect(satirKalir(null, s, null)).toBe(true);
    expect(satirKalir("ocak ayı", s, null)).toBe(true);
  });
  it("the clean start drops older rows only when the old ones are left out", () => {
    const acik = { baslangic: "", bitis: "", eskiDahil: false };
    expect(satirKalir("2025-12-31", acik, "2026-01-01")).toBe(false);
    expect(satirKalir("2026-01-01", acik, "2026-01-01")).toBe(true);
    expect(satirKalir("2025-12-31", { ...acik, eskiDahil: true }, "2026-01-01")).toBe(true);
    expect(satirKalir("2025-12-31", acik, null)).toBe(true);
  });
  it("applies to the sheets: a dava of 2024 is left out of a 2026 range, the one with a date inside stays", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const dava = l.find((t) => t.tur === "DAVALAR") as TabloBilgi;
    const f = await yap(m, { ...BOS_SECIM, tablolar: new Set([dava.anahtar]), baslangic: "2026-01-01", bitis: "2026-12-31" });
    const c = f.sayfa("Davalar");
    const baslik = [...c.values()].filter((x) => /^[A-Z]+1$/.test(x.ref));
    const noSutunu = baslik.find((x) => x.deger === "KCD NO")?.ref.replace("1", "");
    const nolar = [...c.values()].filter((x) => x.ref.startsWith(`${noSutunu}`) && x.ref !== `${noSutunu}1` && /^[A-Z]+\d+$/.test(x.ref) && x.ref.slice(noSutunu?.length) !== "1").map((x) => x.deger);
    expect(nolar).toEqual(["D-0001"]);
    // the okunuş sheet says the range
    const o = f.sayfa("Okunuşu");
    expect([...o.values()].some((x) => x.deger === "01.01.2026 – 31.12.2026")).toBe(true);
    // an open range writes both
    const tum = await yap(m, { ...BOS_SECIM, tablolar: new Set([dava.anahtar]) });
    expect(tum.r.satir).toBe(2);
    expect(f.r.satir).toBe(1);
  });
});

describe("the columns", () => {
  it("are the contract's Turkish headings, with a name column beside each müvekkil and dosya id", async () => {
    const { m } = await ofis();
    const dava = tabloListesi(m).find((t) => t.tur === "DAVALAR") as TabloBilgi;
    const s = sutunlar(dava, true);
    const basliklar = s.map((x) => x.baslik);
    expect(basliklar).toContain("KCD NO");
    expect(basliklar).toContain("MÜVEKKİL NO");
    expect(basliklar).toContain("Müvekkil adı");
    expect(basliklar.indexOf("Müvekkil adı")).toBe(basliklar.indexOf("MÜVEKKİL NO") + 1);
    // no internal key is a heading
    for (const k of ["kayit", "muvekkilNo", "esas", "karsi"]) expect(basliklar).not.toContain(k);
    // a field the sheet has no column for (the fake office's DAVALAR has no "TEMİNAT TUTARI") is not a column
    expect(basliklar).not.toContain("TEMİNAT TUTARI");
    for (const x of s) expect(x.anlam.length).toBeGreaterThan(3);
  });

  it("without the id columns only the readable names stay (and the key column of Ayarlar and Ekip always stays)", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const b = sutunlar(l.find((t) => t.tur === "DAVALAR") as TabloBilgi, false).map((x) => x.baslik);
    expect(b).not.toContain("KCD NO");
    expect(b).not.toContain("MÜVEKKİL NO");
    expect(b).toContain("Müvekkil adı");
    expect(b).toContain("MÜVEKKİL");
    const ayar = sutunlar(l.find((t) => t.tur === "AYARLAR") as TabloBilgi, false).map((x) => x.baslik);
    expect(ayar.length).toBeGreaterThan(0);
  });
});

describe("the file", () => {
  it("is named by Istanbul time", () => {
    expect(istanbulParcalari(SIMDI).ad).toBe("KCD Veri 2026-11-26 14-30.xlsx");
    expect(istanbulParcalari(new Date("2026-12-31T22:05:00Z")).ad).toBe("KCD Veri 2027-01-01 01-05.xlsx");
  });

  it("has Okunuşu first, then one sheet per chosen table, with valid unique names", async () => {
    const { m } = await ofis();
    const f = await yap(m, hepsi(m));
    expect(f.sayfalar[0]?.ad).toBe("Okunuşu");
    expect(f.sayfalar).toHaveLength(1 + tabloListesi(m).length);
    const adlar = f.sayfalar.map((s) => s.ad);
    expect(new Set(adlar.map((a) => a.toLocaleLowerCase("tr"))).size).toBe(adlar.length);
    for (const a of adlar) {
      expect(a.length).toBeLessThanOrEqual(31);
      expect(a).not.toMatch(/[[\]:*?/\\]/);
    }
    expect(f.r.ad).toBe("KCD Veri 2026-11-26 14-30.xlsx");
    expect(f.r.tablo).toBe(tabloListesi(m).length);
  });

  it("writes Turkish headings in a bold, frozen, filtered row, and the data under them with real types", async () => {
    const { m } = await ofis();
    const f = await yap(m, hepsi(m));
    const dava = f.sayfalar.find((s) => s.ad === "Davalar");
    expect(dava?.xml).toContain('state="frozen"');
    expect(dava?.xml).toMatch(/<autoFilter ref="A1:[A-Z]+3"\/>/);
    const c = f.sayfa("Davalar");
    const bul = (baslik: string) => [...c.values()].find((x) => /^[A-Z]+1$/.test(x.ref) && x.deger === baslik)?.ref.replace(/\d+$/, "") ?? "?";
    expect(c.get(`${bul("KCD NO")}1`)?.stil).toBe(1);
    expect(c.get(`${bul("KCD NO")}2`)?.deger).toBe("D-0001");
    expect(c.get(`${bul("MÜVEKKİL NO")}2`)?.deger).toBe("M-0001");
    // the id turns into a readable name beside it
    expect(c.get(`${bul("Müvekkil adı")}2`)?.deger).toBe("Kurgu Ltd");
    // text, with Turkish letters
    expect(c.get(`${bul("MAHKEME")}2`)?.deger).toBe("İstanbul 3. İş Mahkemesi");
    expect(c.get(`${bul("KARŞI TARAF")}2`)?.deger).toBe("Şahin A.Ş.");
    // a real date: 15.03.2026 is day 46096, in the date format
    expect(c.get(`${bul("DAVA TARİHİ")}2`)).toMatchObject({ tur: "sayi", deger: "46096", stil: 3 });
    expect(c.get(`${bul("DAVA TARİHİ")}3`)).toMatchObject({ tur: "sayi", deger: "45311", stil: 3 });
    // empty cells stay empty
    expect(c.has(`${bul("MAHKEME")}3`)).toBe(false);
  });

  it("writes money as numbers in TL with two decimals from the kuruş, and text that looks like a formula as plain text", async () => {
    const { m } = await ofis();
    const f = await yap(m, hepsi(m));
    const c = f.sayfa("Masraf defteri");
    const bul = (baslik: string) => [...c.values()].find((x) => /^[A-Z]+1$/.test(x.ref) && x.deger === baslik)?.ref.replace(/\d+$/, "") ?? "?";
    expect(c.get(`${bul("GİDER")}2`)).toMatchObject({ tur: "sayi", deger: "1234.56", stil: 2 });
    expect(c.get(`${bul("GELİR")}2`)).toMatchObject({ tur: "sayi", deger: "500", stil: 2 });
    expect(c.get(`${bul("AÇIKLAMA")}2`)).toMatchObject({ tur: "metin", deger: "=SUM(A1:A9) harç" });
    expect(c.get(`${bul("TARİH")}2`)).toMatchObject({ tur: "sayi", deger: "46336", stil: 3 });
    expect(c.get(`${bul("Müvekkil adı")}2`)?.deger).toBe("Kurgu Ltd");
    expect(c.get(`${bul("Dosya adı")}2`)?.deger).toContain("Kurgu Ltd");
    expect(f.d.get("xl/worksheets/sheet1.xml")).not.toMatch(/<f[ >]/);
    for (const [ad, xml] of f.d) if (ad.startsWith("xl/worksheets/")) expect(xml, ad).not.toMatch(/<f[ >]/);
  });

  it("writes yes/no as Evet and Hayır and an id nobody knows as 'kayıt bulunamadı'", async () => {
    const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici: true } });
    t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 3, "M-0099");
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const m = t.oturum.al().magaza as Magaza;
    const f = await yap(m, { ...BOS_SECIM, tablolar: new Set([(tabloListesi(m).find((x) => x.tur === "DAVALAR") as TabloBilgi).anahtar]) });
    expect([...f.sayfa("Davalar").values()].some((x) => x.deger === "(kayıt bulunamadı)")).toBe(true);
  });

  it("the Okunuşu sheet tells what is what: when, who, version, the selection, the sheets with their row counts, the columns with a meaning, the warning", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const secilen = l.filter((t) => t.tur === "DAVALAR" || t.tur === "MASRAF_DEFTERI");
    const f = await yap(m, { ...BOS_SECIM, tablolar: new Set(secilen.map((t) => t.anahtar)), kimlik: false });
    const o = f.sayfa("Okunuşu");
    const degerler = [...o.values()].map((x) => x.deger);
    expect(degerler).toContain("26.11.2026 14:30");
    expect(degerler).toContain("Ayşe Yılmaz");
    expect(degerler).toContain("KCD Hukuk 2.0 test");
    expect(degerler).toContain("2 tablo · 3 kayıt");
    expect(degerler).toContain("yazılmadı (okunur adlar yine yazıldı)");
    expect(degerler).toContain(UYARI_METNI);
    expect(degerler).toContain("Davalar");
    expect(degerler).toContain("Dosyalar (davalar, icra, soruşturma, arabuluculuk)");
    expect(degerler).toContain("Mali (gelir, gider, tahsilat, ödemeler)");
    expect(degerler).toContain("Tutar (TL)");
    expect(degerler).toContain("Müvekkil adı");
    // the id columns were left out, so the explanation does not list them
    expect(degerler).not.toContain("MÜVEKKİL NO");
    // the counts are numbers
    const sayilar = [...o.values()].filter((x) => x.tur === "sayi").map((x) => x.deger);
    expect(sayilar).toContain("2");
    expect(sayilar).toContain("1");
  });

  it("a cancel stops cleanly: nothing is built, the progress was reported table by table", async () => {
    const { m } = await ofis();
    const adimlar: string[] = [];
    let n = 0;
    const r = await dosyaYap({ magaza: m, secim: hepsi(m), kim: "x", simdi: SIMDI, surum: "t", ilerleme: (p) => adimlar.push(`${p.ad} ${p.sira}/${p.toplam}`), durdur: () => ++n > 3 });
    expect(r).toEqual({ ok: false, durduruldu: true });
    expect(adimlar[0]).toMatch(/ 1\/\d+$/);
    expect(adimlar).toHaveLength(4); // the fourth table was announced, then the cancel was seen
  });

  it("a cancel before the first table also stops", async () => {
    const { m } = await ofis();
    expect(await dosyaYap({ magaza: m, secim: hepsi(m), kim: "x", simdi: SIMDI, surum: "t", durdur: () => true })).toEqual({ ok: false, durduruldu: true });
  });

  it("one table that fails is replaced by a note and listed on Okunuşu; the other tables are kept", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const secilen = l.filter((t) => t.tur === "DAVALAR" || t.tur === "MUVEKKILLER");
    const f = await yap(m, { ...BOS_SECIM, tablolar: new Set(secilen.map((t) => t.anahtar)) }, {
      oku: (t) => {
        if (t.tur === "MUVEKKILLER") throw new Error("Google'a ulaşılamıyor.");
        return { satirlar: [[{ t: "m", v: "KCD NO" }], [{ t: "m", v: "D-1" }]], sutunlar: [], sayi: 1, baslikSatiri: true };
      },
    });
    expect(f.r.hatali).toEqual([{ ad: "Müvekkiller", neden: "Google'a ulaşılamıyor." }]);
    expect(f.sayfa("Müvekkiller").get("A1")?.deger).toBe("Bu tablo okunamadı: Google'a ulaşılamıyor.");
    expect(f.sayfa("Davalar").get("A2")?.deger).toBe("D-1");
    const o = [...f.sayfa("Okunuşu").values()].map((x) => x.deger);
    expect(o).toContain("Okunamadı: Google'a ulaşılamıyor.");
    expect(o).toContain("Tamam");
  });

  it("a table the session could not read is a note too, not a hole in the file", async () => {
    const { m } = await ofis();
    const l = tabloListesi(m);
    const dava = l.find((t) => t.tur === "DAVALAR") as TabloBilgi;
    const bozuk: Magaza = { ...m, dosyalar: { ...m.dosyalar, dosya: { ...(m.dosyalar.dosya as NonNullable<Magaza["dosyalar"][string]>), tablolar: (m.dosyalar.dosya?.tablolar ?? []).map((t) => (t.sekme.tur === "DAVALAR" ? { ...t, okuma: null, ham: null, hata: "sekme_yok" as const } : t)) } } };
    const bl = tabloListesi(bozuk).find((t) => t.tur === "DAVALAR") as TabloBilgi;
    expect(bl.okunamadi).toContain("Sekme bulunamadı");
    expect(bl.satir).toBe(0);
    const f = await yap(bozuk, { ...BOS_SECIM, tablolar: new Set([dava.anahtar]) });
    expect(f.r.hatali).toHaveLength(1);
    expect(f.sayfa("Davalar").get("A1")?.deger).toMatch(/^Bu tablo okunamadı: Sekme bulunamadı/);
  });

  it("never touches the store it reads (the same objects, byte for byte)", async () => {
    const { m } = await ofis();
    const once = JSON.stringify(m.dosyalar);
    await yap(m, hepsi(m));
    expect(JSON.stringify(m.dosyalar)).toBe(once);
  });
});

describe("the audit command", () => {
  it("writes one activity line with the counts only, and refuses a count that cannot be", async () => {
    const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici: true } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const k = await t.oturum.komut("disaAktarildi", { komutId: t.oturum.komutNo(), tablo: 3, satir: 40 });
    expect(k.yanit.durum).toBe("yazildi");
    expect(k.etkinlik).toBe("Dışa aktarıldı · 3 tablo · 40 satır");
    const kotu = await t.oturum.komut("disaAktarildi", { komutId: t.oturum.komutNo(), tablo: -1, satir: 1.5 });
    expect(kotu.yanit.durum).toBe("reddedildi");
  });
});

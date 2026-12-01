import { describe, expect, it } from "vitest";
import { anlasmaListesi } from "../../../alan/gelir/sorgular";
import { maliOzet } from "../../../alan/mali/sorgular";
import type { Deger } from "../../../cekirdek/kayit";
import { donemAraligi } from "./maliDurum";
import { muvekkilEkstresi } from "../dosya/MuvekkilMaliVeri";
import { gelirVeriKur, masrafVeriKur, muvekkilMalisi } from "../../../oturum/maliVeri";
import { maliGirdisi } from "../../../oturum/maliPano";
import veri from "../../../oturum/sahteOfis.json";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { kur } from "../../../oturum/sahteKur";
import { HATA_METNI } from "../../../cekirdek/hata";
import { red } from "../../../cekirdek/yanit";

/**
 * January 2027 rehearsal (task 1.18): the clock stands on 5 January 2027 and a lawyer saves a payment, an expense and an
 * instalment payment. Where each record lands, and whether every money screen shows it.
 */
const BUGUN = "2027-01-05";
const SIMDI = `${BUGUN}T09:00:00Z`;
type Izgara = Record<string, Deger[][]>;
type SahteSheets = Parameters<NonNullable<Parameters<typeof kur>[1]>>[0];
const dosyalar = veri as unknown as Record<string, { ad: string; sekmeler: Izgara; idler: Record<string, number> }>;
const GELIR = SAHTE_DOSYA.gelir as string;
const MASRAF_2026 = SAHTE_DOSYA.masraf as string;
const MASRAF_2027 = "masraf2027DefteriId0001";
const satirlar = (g: Deger[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [String(b), r[i]])));
const tab = (s: SahteSheets, dosya: string, ad: string) => satirlar(s.hucreler(dosya, ad));

/** The office as it is when only the 2026 ledger is bound, with the connection's switch set as given. */
const canliYaz = (deger: "true" | "false") => (s: SahteSheets): SahteSheets => {
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", 2, 2, deger);
  return s;
};
/** The office with a second ledger bound as `masraf:2027` (an empty copy of the 2026 one under its own file and name). */
const ikinciDefter = (ad: string, deger: "true" | "false" = "true") => (s: SahteSheets): SahteSheets => {
  canliYaz(deger)(s);
  const d = dosyalar[MASRAF_2026];
  if (!d) throw new Error("no 2026 ledger");
  const bos: Izgara = Object.fromEntries(Object.entries(d.sekmeler).map(([k, g]) => [k, [g[0] ?? []]]));
  s.dosyaKur(MASRAF_2027, ad, bos, { sekmeIdleri: d.idler });
  const bag = s.hucreler(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR");
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR", bag.length + 1, 1, "masraf:2027");
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR", bag.length + 1, 2, MASRAF_2027);
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR", bag.length + 1, 3, ad);
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR", bag.length + 1, 4, "2027");
  s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR", bag.length + 1, 5, "tr_TR");
  const sek = s.hucreler(SAHTE_BAGLANTI_DOSYASI, "SEKMELER");
  let sira = sek.length + 1;
  for (const r of sek.slice(1).filter((x) => x[0] === "masraf:2026")) {
    ["masraf:2027", ...r.slice(1)].forEach((h, i) => s.elleYaz(SAHTE_BAGLANTI_DOSYASI, "SEKMELER", sira, i + 1, h));
    sira++;
  }
  return s;
};
const ayarSatiri = (s: SahteSheets) => s.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").findIndex((r) => r[0] === "masrafCanliYaz") + 1;

const TAHSILAT = { komutId: "t1", muvekkil: "M-0007", tarih: BUGUN, net: 500000, yontem: "havale" };
const MASRAF = { komutId: "m1", muvekkil: "M-0007", tarih: BUGUN, nevi: "Masraf", tutar: 45000, dosya: "D-0118", aciklama: "Tebligat gideri" };

describe("1.18 payment (tahsilat) dated 5 January 2027", () => {
  it("is saved into the flat tahsilat ledger with no 2027 year tab anywhere, and every money screen shows it in 2027", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: SIMDI });
    expect(sheets.hucreler(GELIR, "2027")).toEqual([]);
    const y = await o.komut("tahsilatKaydet", TAHSILAT);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const th = tab(sheets, GELIR, "KCD Tahsilatlar");
    expect(th).toHaveLength(1);
    expect(th[0]).toMatchObject({ AY: "Ocak 2027", "NET (TL)": "5.000,00", DURUM: "Geçerli" });
    expect(String(th[0]?.["TARİH"])).toBe("05.01.2027");

    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    const toplam = (donem: "buYil" | "gecenYil" | "tumu") => maliOzet(g, { ...donemAraligi({ donem, bas: "", bit: "" }, BUGUN), simdi: BUGUN }).tahsilat.net.TRY ?? 0;
    // Mali › Özet and Mali › Gelir read the same rows through the same period cut
    expect(toplam("buYil")).toBe(500000);
    expect(toplam("gecenYil")).toBe(0);
    expect(toplam("tumu")).toBe(500000);
    // the client's Mali tab, and the file's Mali tab through the same figures
    const mm = muvekkilMalisi(m, "M-0007", BUGUN);
    expect(mm?.tahsilEdilen).toBe(500000);
    expect(mm?.tahsilatlar.map((x) => x.kayitNo)).toHaveLength(1);
    expect(muvekkilEkstresi(mm?.girdi ?? g, "M-0007", "buYil", BUGUN).grup?.tahsilat.TRY).toBe(500000);
    expect(muvekkilEkstresi(mm?.girdi ?? g, "M-0007", "gecenYil", BUGUN).grup?.tahsilat.TRY ?? 0).toBe(0);
    expect(muvekkilEkstresi(mm?.girdi ?? g, "M-0007", "tumu", BUGUN).grup?.tahsilat.TRY).toBe(500000);
  });
});

describe("1.18 agreement instalment paid in January 2027", () => {
  it("the instalment turns Ödendi, the due-date and period filters follow the injected clock", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: SIMDI });
    await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 2000000, tur: "dosya", taksitler: [{ vade: "2026-12-05", tutar: 1000000 }, { vade: "2027-01-10", tutar: 1000000 }] });
    const ano = String(tab(sheets, GELIR, "KCD Anlaşmalar")[0]?.["KCD NO"]);
    const y = await o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: BUGUN, net: 1000000, anlasma: ano, taksit: "1" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, GELIR, "TAKSİTLER").map((r) => r["DURUM"])).toEqual(["Ödendi", "Bekliyor"]);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const a = anlasmaListesi(gelirVeriKur(m), {}, BUGUN).find((x) => x.kayitNo === ano);
    expect(a?.taksitler.map((t) => t.durum)).toEqual(["Ödendi", "Bekliyor"]);
    // 2026-12-05 is paid; the 10 January one is not late on the 5th
    expect(JSON.stringify(a)).not.toMatch(/gecik/i);
    const g = maliGirdisi(m);
    const bu = maliOzet(g, { ...donemAraligi({ donem: "buYil", bas: "", bit: "" }, BUGUN), simdi: BUGUN });
    const gecen = maliOzet(g, { ...donemAraligi({ donem: "gecenYil", bas: "", bit: "" }, BUGUN), simdi: BUGUN });
    expect(bu.tahsilat.net.TRY).toBe(1000000);
    expect(gecen.tahsilat.net.TRY ?? 0).toBe(0);
  });
});

describe("1.18 expense (masraf) dated 5 January 2027", () => {
  it("a host with no way to open the ledger (no relay door): nothing is written into the 2026 ledger and the refusal says so", async () => {
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI, masrafDefteriAc: null });
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_defteri_yeni_yil" });
    expect(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").filter((r) => String(r["TARİH"]).endsWith("2027"))).toHaveLength(0);
    expect(HATA_METNI.masraf_defteri_yeni_yil).toMatch(/2027|yıl/i);
  });

  it("an expense of the 2026 year can still be entered in January 2027 while only the 2026 ledger exists", async () => {
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI });
    const y = await o.komut("masrafEkle", { ...MASRAF, tarih: "2026-12-30" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").some((r) => r["TARİH"] === "30.12.2026")).toBe(true);
  });

  it("a 2027 ledger is bound: the expense goes to it, never to the 2026 file, and every money screen shows it", async () => {
    const { o, sheets } = await kur({}, ikinciDefter("2027-MASRAF DEFTERİ"), { simdi: SIMDI });
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, MASRAF_2027, "MASRAF DEFTERİ")).toHaveLength(1);
    expect(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").filter((r) => String(r["TARİH"]).endsWith("2027"))).toHaveLength(0);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    const gider = (donem: "buYil" | "gecenYil" | "tumu") => maliOzet(g, { ...donemAraligi({ donem, bas: "", bit: "" }, BUGUN), simdi: BUGUN }).masraf.gider;
    expect(gider("buYil")).toBe(45000);
    expect(gider("gecenYil")).toBeGreaterThanOrEqual(0);
    expect(gider("tumu")).toBeGreaterThanOrEqual(45000);
    // the 2026 rows are still read next to it (task 1.1)
    expect(masrafVeriKur(m)?.defter.kayitlar.length).toBeGreaterThan(0);
    expect(muvekkilMalisi(m, "M-0007", BUGUN)?.masraf?.satirlar.some((x) => x.kayitNo === String(tab(sheets, MASRAF_2027, "MASRAF DEFTERİ")[0]?.["KCD NO"]))).toBe(true);
  });

  it("the 2027 ledger answers the masrafCanliYaz switch like the 2026 one while it is off", async () => {
    const { o, sheets } = await kur({}, (s) => { ikinciDefter("2027-MASRAF DEFTERİ", "false")(s); return s; }, { simdi: SIMDI });
    expect(ayarSatiri(sheets)).toBeGreaterThan(0);
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_canli_yazilmaz" });
  });
});

describe("1.18 the 2026 expenses stay visible once a 2027 ledger is bound", () => {
  it("Mali (Tümü and Geçen yıl) and the client's Mali tab count the rows of both ledgers", async () => {
    const { o, sheets } = await kur({}, ikinciDefter("2027-MASRAF DEFTERİ"), { simdi: SIMDI });
    const onceki = (tab(sheets, MASRAF_2026, "MASRAF DEFTERİ")).length;
    expect(onceki).toBeGreaterThan(0);
    await o.komut("masrafEkle", MASRAF);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    expect(g.masraflar.length).toBe(onceki + 1);
    expect(masrafVeriKur(m)?.defter.kayitlar.length).toBe(onceki + 1);
    const tumu = maliOzet(g, { simdi: BUGUN }).masraf.adet;
    const bu = maliOzet(g, { ...donemAraligi({ donem: "buYil", bas: "", bit: "" }, BUGUN), simdi: BUGUN }).masraf.adet;
    expect(tumu).toBe(onceki + 1);
    expect(bu).toBe(1);
  });
});

/** Every tab of the 2026 ledger as the fake sheet holds it (cell by cell). */
const defterGoruntusu = (s: SahteSheets, dosya: string) => JSON.stringify(Object.keys(dosyalar[dosya]?.sekmeler ?? {}).map((ad) => [ad, s.hucreler(dosya, ad)]));
const defterIdsi = (s: SahteSheets, yil: number): string | undefined => s.hucreler(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR").find((r) => r[0] === `masraf:${yil}`)?.[1] as string | undefined;

describe("1.19 the new year's expense ledger opens by itself", () => {
  it("the first 2027 expense with only the 2026 ledger: a 2027 ledger exists with no other rows, the expense is in it, the 2026 ledger is unchanged, every money screen shows it, the message comes once", async () => {
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI });
    const once = defterGoruntusu(sheets, MASRAF_2026);
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    // the lawyer is told once
    expect(y.uyarilar.filter((u) => u.kod === "masraf_defteri_acildi")).toEqual([{ kod: "masraf_defteri_acildi", p: { yil: "2027" } }]);
    expect(HATA_METNI.masraf_defteri_acildi.replace("{yil}", "2027")).toBe("2027 masraf defteri açıldı; masraf kaydedildi.");
    // the new ledger is bound like the 2026 one, with the same tabs and headings and only the one row
    const id = defterIdsi(sheets, 2027);
    expect(id).toMatch(/^masraf-2027-[0-9a-f]{12}$/);
    const yeni = id as string;
    const sekmeler = Object.keys(dosyalar[MASRAF_2026]?.sekmeler ?? {});
    for (const ad of sekmeler) {
      const eski = sheets.hucreler(MASRAF_2026, ad);
      const g = sheets.hucreler(yeni, ad);
      const baslik = ad === "MÜVEKKİL EKSTRESİ" ? 4 : 1;
      expect(g.slice(0, baslik), ad).toEqual(eski.slice(0, baslik));
      if (ad !== "MASRAF DEFTERİ") expect(g.length, `${ad} has no rows of its own`).toBe(baslik);
    }
    expect(tab(sheets, yeni, "MASRAF DEFTERİ")).toHaveLength(1);
    expect(tab(sheets, yeni, "MASRAF DEFTERİ")[0]).toMatchObject({ TARİH: "05.01.2027", "MÜVEKKİL NO": "M-0007" });
    expect(sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "SEKMELER").filter((r) => r[0] === "masraf:2027")).toHaveLength(sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "SEKMELER").filter((r) => r[0] === "masraf:2026").length);
    // byte for byte: the 2026 ledger is what it was
    expect(defterGoruntusu(sheets, MASRAF_2026)).toBe(once);
    // every money screen shows the expense (Bu yıl, Tümü, the client's Mali tab)
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    expect(Object.keys(m.dosyalar)).toContain("masraf:2027");
    const g = maliGirdisi(m);
    const gider = (donem: "buYil" | "gecenYil" | "tumu") => maliOzet(g, { ...donemAraligi({ donem, bas: "", bit: "" }, BUGUN), simdi: BUGUN }).masraf.gider;
    expect(gider("buYil")).toBe(45000);
    expect(gider("tumu")).toBeGreaterThanOrEqual(45000);
    expect(muvekkilMalisi(m, "M-0007", BUGUN)?.masraf?.satirlar.some((x) => x.kayitNo === String(tab(sheets, yeni, "MASRAF DEFTERİ")[0]?.["KCD NO"]))).toBe(true);
    expect(masrafVeriKur(m)?.defter.kayitlar.length).toBeGreaterThan(1);
  });

  it("a second 2027 expense opens nothing (the door is asked once) and carries no message", async () => {
    const cagrilar: number[] = [];
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI, masrafDefteriCagri: cagrilar });
    const a = await o.komut("masrafEkle", MASRAF);
    const b = await o.komut("masrafEkle", { ...MASRAF, komutId: "m2", tutar: 1000 });
    expect(a.yanit).toMatchObject({ durum: "yazildi" });
    expect(b.yanit).toMatchObject({ durum: "yazildi" });
    expect(b.uyarilar.some((u) => u.kod === "masraf_defteri_acildi")).toBe(false);
    expect(cagrilar).toEqual([2027]);
    expect(sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "TABLOLAR").filter((r) => r[0] === "masraf:2027")).toHaveLength(1);
    expect(tab(sheets, defterIdsi(sheets, 2027) as string, "MASRAF DEFTERİ")).toHaveLength(2);
  });

  it("a year far off (2207): refused with the date message, no ledger is opened, nothing is written", async () => {
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI });
    const once = defterGoruntusu(sheets, MASRAF_2026);
    const y = await o.komut("masrafEkle", { ...MASRAF, tarih: "2207-01-05" });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_yili_gecersiz", p: { yil: "2207" } });
    expect(HATA_METNI.masraf_yili_gecersiz.replace("{yil}", "2207")).toBe("Masrafın tarihini kontrol edin: 2207 yılı için defter açılamaz.");
    expect(defterIdsi(sheets, 2207)).toBeUndefined();
    expect(defterGoruntusu(sheets, MASRAF_2026)).toBe(once);
    expect(o.al().bekleyen).toHaveLength(0);
  });

  it("the door fails (no connection): nothing is written anywhere, not queued, not put into another year's ledger; a later try works", async () => {
    let ac: NonNullable<Parameters<typeof kur>[2]>["masrafDefteriAc"] = async () => red("baglanti_yok");
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI, masrafDefteriAc: (yil) => (ac as (y: number) => ReturnType<NonNullable<typeof ac>>)(yil) });
    const once = defterGoruntusu(sheets, MASRAF_2026);
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_defteri_cevrimdisi", p: { yil: "2027" } });
    expect(HATA_METNI.masraf_defteri_cevrimdisi).toMatch(/kaydedilmedi/);
    expect(defterGoruntusu(sheets, MASRAF_2026)).toBe(once);
    expect(defterIdsi(sheets, 2027)).toBeUndefined();
    expect(o.al().bekleyen).toHaveLength(0);
    // any other failure: the plain "not saved, try again" message
    ac = async () => red("db_hata");
    const z = await o.komut("masrafEkle", { ...MASRAF, komutId: "m2" });
    expect(z.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_defteri_acilamadi", p: { yil: "2027" } });
    expect(HATA_METNI.masraf_defteri_acilamadi).toMatch(/kaydedilmedi/);
    expect(defterGoruntusu(sheets, MASRAF_2026)).toBe(once);
    expect(o.al().bekleyen).toHaveLength(0);
  });

  it("a ledger the program opened is writable at once even while masrafCanliYaz is off; the 2026 ledger stays guarded", async () => {
    const { o, sheets } = await kur({}, canliYaz("false"), { simdi: SIMDI });
    const eski = await o.komut("masrafEkle", { ...MASRAF, komutId: "m0", tarih: "2026-12-30" });
    expect(eski.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_canli_yazilmaz" });
    const y = await o.komut("masrafEkle", MASRAF);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, defterIdsi(sheets, 2027) as string, "MASRAF DEFTERİ")).toHaveLength(1);
    // and with both ledgers bound the 2026 one still refuses
    const t = await o.komut("masrafEkle", { ...MASRAF, komutId: "m3", tarih: "2026-12-30" });
    expect(t.yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_canli_yazilmaz" });
  });

  it("with two ledgers bound, an expense of the older year is added to, edited, corrected in its date and removed in its own ledger", async () => {
    const { o, sheets } = await kur({}, canliYaz("true"), { simdi: SIMDI });
    // a 2026 expense while only the 2026 ledger exists, then the first 2027 one opens the second ledger
    expect((await o.komut("masrafEkle", { ...MASRAF, komutId: "a", tarih: "2026-12-30", tutar: 20000 })).yanit).toMatchObject({ durum: "yazildi" });
    expect((await o.komut("masrafEkle", { ...MASRAF, komutId: "b" })).yanit).toMatchObject({ durum: "yazildi" });
    const yeni = defterIdsi(sheets, 2027) as string;
    const eskiNo = String(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").find((r) => r["TARİH"] === "30.12.2026")?.["KCD NO"]);
    const yeniNo = String(tab(sheets, yeni, "MASRAF DEFTERİ")[0]?.["KCD NO"]);
    // a late 2026 expense now goes to the 2026 ledger (its own year), not to the newest
    expect((await o.komut("masrafEkle", { ...MASRAF, komutId: "c", tarih: "2026-12-31", tutar: 5000 })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").some((r) => r["TARİH"] === "31.12.2026")).toBe(true);
    expect(tab(sheets, yeni, "MASRAF DEFTERİ")).toHaveLength(1);
    // edit: the amount and the text, in the 2026 ledger
    const d = await o.komut("masrafDuzenle", { komutId: "d", kayitNo: eskiNo, alanlar: { aciklama: "Düzeltildi", tutar: 21000 } });
    expect(d.yanit).toMatchObject({ durum: "yazildi" });
    const satir = tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").find((r) => r["KCD NO"] === eskiNo);
    expect(satir).toMatchObject({ "AÇIKLAMA": "Düzeltildi" });
    // a date correction inside the year works; one past the year of its ledger is refused
    expect((await o.komut("masrafDuzenle", { komutId: "e", kayitNo: eskiNo, alanlar: { tarih: "2026-12-29" } })).yanit).toMatchObject({ durum: "yazildi" });
    expect((await o.komut("masrafDuzenle", { komutId: "f", kayitNo: eskiNo, alanlar: { tarih: "2027-01-02" } })).yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_tarih_yil_asti" });
    // removal and taking the removal back, in the 2026 ledger; the 2027 one is untouched
    const once27 = defterGoruntusu(sheets, yeni);
    expect((await o.komut("masrafSil", { komutId: "g", kayitNo: eskiNo })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, MASRAF_2026, "MASRAF DEFTERİ").find((r) => r["KCD NO"] === eskiNo)?.["DURUM"]).toMatch(/silindi/i);
    expect((await o.komut("masrafSilmeyiKaldir", { komutId: "h", kayitNo: eskiNo })).yanit).toMatchObject({ durum: "yazildi" });
    expect(defterGoruntusu(sheets, yeni)).toBe(once27);
    // and the 2027 expense is still reachable in its own ledger
    expect((await o.komut("masrafDuzenle", { komutId: "i", kayitNo: yeniNo, alanlar: { aciklama: "Ocak" } })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, yeni, "MASRAF DEFTERİ")[0]).toMatchObject({ "AÇIKLAMA": "Ocak" });
  });
});

import { describe, expect, it } from "vitest";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { baglan, okumaSirasi, tabloHazirMi } from "./baglan";
import { baglantiCoz, type Sekmeler } from "./baglanti";
import sahteBaglanti from "./sahteBaglanti.json";

const BAG = "baglantiDosyasiId000001";
const KIMLIK = { dosya: "dosyaListesiId0000001", durusma: "durusmaListesiId000001", muvekkil: "muvekkilListesiId00001", gelir: "gelirTablosuId00000001", masraf: "masraf2026DefteriId0001", uygulama: "uygulamaKayitlariId0001" };

type Dosya = Record<string, string[][]>;
const SIL_BASLIK = ["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"];
const baglantiTablari = (): Dosya => JSON.parse(JSON.stringify(sahteBaglanti)) as Dosya;

/** Small office workbooks whose tab ids are the ones the fixture connection file binds. */
function ofis(f: SahteSheets, secenek: { dosyayiAtla?: string; baglanti?: Dosya } = {}): void {
  f.dosyaKur(BAG, "Bağlantı", secenek.baglanti ?? baglantiTablari());
  const kur = (id: string, ad: string, tablolar: Dosya, idler: Record<string, number>, ayar: { locale?: string } = {}) => {
    if (secenek.dosyayiAtla === id) return;
    f.dosyaKur(id, ad, tablolar, { sekmeIdleri: idler, ...ayar });
  };
  kur(KIMLIK.muvekkil, "Müvekkil", { MÜVEKKİLLER: [["KCD NO", "AD / UNVAN"], ["M-0001", "Kurgu Ltd"], ["M-0002", "Ada Örnek"]], SİLİNENLER: [SIL_BASLIK] }, { MÜVEKKİLLER: 1494518873, SİLİNENLER: 506397299 });
  kur(KIMLIK.dosya, "Dosya", { DAVALAR: [["KCD NO", "MÜVEKKİL NO", "DURUM"], ["D-0001", "M-0001", "Derdest"], ["D-0002", "M-0001; M-0002", "Derdest"]], İCRA: [["KCD NO", "DURUM"], ["D-0003", "Derdest"]], SORUŞTURMA: [["KCD NO"]], ARABULUCULUK: [["KCD NO"]], SİLİNENLER: [SIL_BASLIK] }, { DAVALAR: 191406802, İCRA: 890321948, SORUŞTURMA: 1513030918, ARABULUCULUK: 1265865855, SİLİNENLER: 54239064 });
  kur(KIMLIK.durusma, "Duruşma", { DURUŞMALAR: [["KCD NO", "DOSYA KCD NO"], ["E-0001-k7z", "D-0001"]], "BİTEN 2024": [["KCD NO"]], "BİTEN 2025": [["KCD NO"]], "BİTEN 2026": [["KCD NO"]], SİLİNENLER: [SIL_BASLIK] }, { DURUŞMALAR: 44467582, "BİTEN 2024": 197176736, "BİTEN 2025": 1306919381, "BİTEN 2026": 1540102370, SİLİNENLER: 1419233131 });
  kur(KIMLIK.uygulama, "Uygulama", { GÖREVLER: [["KCD NO", "DURUM"], ["G-0001-k7z", "Açık"]], NOTLAR: [["KVKK uyarısı"], ["KCD NO", "NOT"], ["N-0001-k7z", "merhaba"]], SÜRELER: [["KCD NO"]], TEBLİGAT: [["KCD NO"]], ÖZET: [["KCD NO"]], ETKİNLİK: [["KCD NO"]], EMSALLER: [["KCD NO"]], "BELGE KAYITLARI": [["KCD NO"]], YAZIŞMALAR: [["KCD NO"]], HATALAR: [["KCD NO"]], SİLİNENLER: [SIL_BASLIK] }, { GÖREVLER: 1253102161, NOTLAR: 2029499713, SÜRELER: 1971973001, TEBLİGAT: 306727091, ÖZET: 1511509466, ETKİNLİK: 245271975, EMSALLER: 1901000001, "BELGE KAYITLARI": 1901000002, YAZIŞMALAR: 1901000003, HATALAR: 1901000004, SİLİNENLER: 602016072 });
  kur(KIMLIK.gelir, "Gelir", { "2026": [["", "OCAK", ""], ["", "", ""], ["", "MÜVEKKİL", "NET"]], "KCD Tahsilatlar": [["KCD NO", "NET (TL)"], ["T-0001", "1.250,50"]], TAKSİTLER: [["ANLAŞMA NO", "TAKSİT NO"]], SİLİNENLER: [SIL_BASLIK], Taslak: [["x"]] }, {});
  kur(KIMLIK.masraf, "Masraf", { "MASRAF DEFTERİ": [["KCD NO", "GELİR"], ["X-0001-k7z", "500,00"]], "MÜVEKKİL BAKİYELERİ": [["MÜVEKKİL NO"]], "MÜVEKKİL EKSTRESİ": [[""], [""], [""], ["SATIR"]], MUTABAKAT: [["SEKME"]] }, { "MASRAF DEFTERİ": 1611741388, "MÜVEKKİL BAKİYELERİ": 1693392103, "MÜVEKKİL EKSTRESİ": 1583055213, MUTABAKAT: 374768784 });
}

describe("okumaSirasi", () => {
  it("reads müvekkil, dosya, duruşma, uygulama, gelir, then each masraf year", () => {
    const r = baglantiCoz(sahteBaglanti as unknown as Sekmeler);
    if (!r.ok) throw new Error("beklenmedik");
    expect(okumaSirasi(r.deger)).toEqual(["muvekkil", "dosya", "durusma", "uygulama", "gelir", "masraf:2026"]);
  });
});

/** Every call that reaches the plug, counted: in Sheets mode the number of requests must not change. */
function sayacli(f: SahteSheets): { plug: SheetsPlug; sayi: () => number } {
  let n = 0;
  const sar = <A extends unknown[], R>(is: (...a: A) => R) => (...a: A): R => {
    n++;
    return is(...a);
  };
  const plug: SheetsPlug = { oku: sar(f.oku.bind(f)), okuCok: sar(f.okuCok.bind(f)), yaz: sar(f.yaz.bind(f)), yazCok: sar(f.yazCok.bind(f)), bilgi: sar(f.bilgi.bind(f)), duzenle: sar(f.duzenle.bind(f)), yapi: sar(f.yapi.bind(f)) };
  return { plug, sayi: () => n };
}

describe("baglan: the connection file's tabs are read whole", () => {
  it("a settings tab with 620 rows is read to its last row, not cut at 500", async () => {
    const f = sheetsSahte();
    const bag = baglantiTablari();
    const ayarlar = bag["AYARLAR"] ?? [];
    for (let i = ayarlar.length; i < 620; i++) ayarlar.push([`ayar${i}`, `"d${i}"`]);
    bag["AYARLAR"] = ayarlar;
    ofis(f, { baglanti: bag });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const ayar = m.baglantiDosyasi?.tablolar.find((t) => t.sekme.tur === "AYARLAR");
    expect(ayar?.ham).toHaveLength(620);
    expect(ayar?.okuma?.kayitlar.some((k) => k.kayitNo === "ayar619")).toBe(true);
  });

  it("a tab longer than the program reads is refused with a plain reason, never read in part", async () => {
    const f = sheetsSahte();
    const bag = baglantiTablari();
    // the tab is declared 25,000 rows long (a grid of that size)
    const devasa = Array.from({ length: 25_000 }, (_, i) => (i === 0 ? ["ANAHTAR", "DEĞER"] : [`a${i}`, "1"]));
    ofis(f, { baglanti: { ...bag, AYARLAR: devasa } });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.durum).toBe("baglanti_hatali");
    expect(m.hatalar.map((h) => h.kod)).toEqual(["baglanti_sekme_cok_uzun"]);
  });
});

describe("baglan", () => {
  it("in Sheets mode the start-up costs the same number of requests as before (two per bound file, two for the connection file)", async () => {
    const f = sheetsSahte();
    ofis(f);
    const s = sayacli(f);
    const m = await baglan({ sheets: s.plug, baglantiDosyasi: BAG });
    expect(m.durum).toBe("bagli");
    expect(s.sayi()).toBe(14);
  });

  it("reads the connection file and every bound file into records", async () => {
    const f = sheetsSahte();
    ofis(f);
    const adimlar: string[] = [];
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG, ilerleme: (a, t) => adimlar.push(`${a}/${t}`) });
    expect(m.durum).toBe("bagli");
    expect(m.basarisiz).toEqual([]);
    expect(adimlar).toEqual(["1/7", "2/7", "3/7", "4/7", "5/7", "6/7", "7/7"]);
    const davalar = m.dosyalar.dosya?.tablolar.find((t) => t.sekme.ad === "DAVALAR");
    expect(davalar?.okuma?.kayitlar.map((k) => k.kayitNo)).toEqual(["D-0001", "D-0002"]);
    expect(davalar?.okuma?.kayitlar[1]?.alanlar.muvekkilNo?.deger).toEqual(["M-0001", "M-0002"]);
    expect(m.dosyalar.muvekkil?.tablolar[0]?.okuma?.kayitlar).toHaveLength(2);
  });

  it("finds NOTLAR by its own heading row", async () => {
    const f = sheetsSahte();
    ofis(f);
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const n = m.dosyalar.uygulama?.tablolar.find((t) => t.sekme.ad === "NOTLAR");
    expect(n?.okuma?.kayitlar.map((k) => k.kayitNo)).toEqual(["N-0001-k7z"]);
    expect(n?.okuma?.tabloSaltOkunur).toBe(false);
  });

  it("binds the Gelir tabs by title, keeps grids as cells and ignores a stray tab", async () => {
    const f = sheetsSahte();
    ofis(f);
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const t = m.dosyalar.gelir?.tablolar ?? [];
    expect(t.map((x) => x.sekme.tur).sort()).toEqual(["AY_TABLOSU", "SILINENLER", "TAHSILAT", "TAKSITLER"]);
    expect(t.find((x) => x.sekme.tur === "AY_TABLOSU")?.ham).not.toBeNull();
    expect(t.find((x) => x.sekme.tur === "TAHSILAT")?.okuma?.kayitlar[0]?.alanlar.net?.deger).toBe(125050);
    expect(t.some((x) => x.sekme.ad === "Taslak")).toBe(false);
  });

  it("keeps formula views as raw cells and parses the ledger", async () => {
    const f = sheetsSahte();
    ofis(f);
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const t = m.dosyalar["masraf:2026"]?.tablolar ?? [];
    expect(t.find((x) => x.sekme.tur === "MASRAF_DEFTERI")?.okuma?.kayitlar[0]?.alanlar.gelir?.deger).toBe(50000);
    expect(t.find((x) => x.sekme.tur === "MUVEKKIL_BAKIYELERI")?.ham).not.toBeNull();
  });

  it("shows nothing at all when Google cannot be reached at the connection file", async () => {
    const f = sheetsSahte();
    ofis(f);
    f.hataVer("baglanti_yok");
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m).toMatchObject({ durum: "ulasilamadi", baglanti: null, dosyalar: {} });
    expect(m.hatalar).toEqual([{ kod: "baglanti_yok" }]);
  });

  it("binds nothing and lists every error when the connection file is wrong", async () => {
    const f = sheetsSahte();
    const t = baglantiTablari();
    t["SÜRÜM"] = [["SEMA"], ["2"]];
    t["TABLOLAR"] = (t["TABLOLAR"] ?? []).filter((r) => r[0] !== "gelir");
    ofis(f, { baglanti: t });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.durum).toBe("baglanti_hatali");
    expect(m.hatalar.map((h) => h.kod)).toEqual(["baglanti_sema", "baglanti_rol_yok"]);
    expect(m.dosyalar).toEqual({});
  });

  it("leaves one unreachable file blank with its reason while the others are shown", async () => {
    const f = sheetsSahte();
    ofis(f, { dosyayiAtla: KIMLIK.gelir });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.durum).toBe("bagli");
    expect(m.basarisiz).toEqual(["gelir"]);
    expect(m.dosyalar.gelir).toMatchObject({ hata: "baglanti_yok", tablolar: [] });
    expect(m.dosyalar.dosya?.tablolar.every(tabloHazirMi)).toBe(true);
  });

  it("parses nothing of a file whose locale is wrong", async () => {
    const f = sheetsSahte();
    ofis(f);
    f.dosyaKur(KIMLIK.dosya, "Dosya", { DAVALAR: [["KCD NO"], ["D-0001"]] }, { locale: "en_US", sekmeIdleri: { DAVALAR: 191406802 } });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.dosyalar.dosya).toMatchObject({ localeSorunu: true, hata: "baglanti_locale", tablolar: [] });
  });

  it("blanks only the tab that is missing from its file", async () => {
    const f = sheetsSahte();
    ofis(f);
    f.dosyaKur(KIMLIK.dosya, "Dosya", { DAVALAR: [["KCD NO"], ["D-0001"]] }, { sekmeIdleri: { DAVALAR: 191406802 } });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const t = m.dosyalar.dosya?.tablolar ?? [];
    expect(t.find((x) => x.sekme.ad === "DAVALAR")?.hata).toBeNull();
    expect(t.find((x) => x.sekme.ad === "İCRA")).toMatchObject({ hata: "sekme_yok", okuma: null, ham: null });
    expect(t.find((x) => x.sekme.ad === "İCRA") && tabloHazirMi(t.find((x) => x.sekme.ad === "İCRA") as never)).toBe(false);
  });

  it("finds a renamed tab by its sheet id", async () => {
    const f = sheetsSahte();
    ofis(f);
    f.dosyaKur(KIMLIK.dosya, "Dosya", { "Davalar (yeni ad)": [["KCD NO"], ["D-0009"]] }, { sekmeIdleri: { "Davalar (yeni ad)": 191406802 } });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    const d = m.dosyalar.dosya?.tablolar.find((x) => x.sekme.sheetId === 191406802);
    expect(d?.okuma?.kayitlar.map((k) => k.kayitNo)).toEqual(["D-0009"]);
  });

  it("reports duplicate numbers and unreadable values with their place and no value", async () => {
    const f = sheetsSahte();
    ofis(f);
    f.dosyaKur(KIMLIK.dosya, "Dosya", { DAVALAR: [["KCD NO", "DAVA DEĞERİ"], ["D-0001", "çok para"], ["D-0001", ""]] }, { sekmeIdleri: { DAVALAR: 191406802 } });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.sorunlar.map((s) => [s.rol, s.tablo, s.sorun.tur]).sort()).toEqual([["dosya", "DAVALAR", "deger_okunamadi"], ["dosya", "DAVALAR", "kayit_no_yinelenen"]]);
    expect(JSON.stringify(m.sorunlar)).not.toContain("çok para");
  });

  it("carries the connection file's own findings", async () => {
    const f = sheetsSahte();
    const t = baglantiTablari();
    t["AYARLAR"]?.push(["garipAyar", "x"]);
    ofis(f, { baglanti: t });
    const m = await baglan({ sheets: f, baglantiDosyasi: BAG });
    expect(m.baglantiSorunlari).toEqual([{ tur: "taninmayan_ayar", anahtar: "garipAyar" }]);
  });

  it("has at most two files in flight", async () => {
    const f = sheetsSahte();
    ofis(f);
    let simdi = 0;
    let enCok = 0;
    const bekle = () => new Promise((r) => setTimeout(r, 3));
    const yavas: SheetsPlug = {
      ...f,
      async bilgi(d) {
        if (d !== BAG) {
          simdi++;
          enCok = Math.max(enCok, simdi);
        }
        await bekle();
        return f.bilgi(d);
      },
      async okuCok(d, a) {
        await bekle();
        const s = await f.okuCok(d, a);
        if (d !== BAG) simdi--;
        return s;
      },
    };
    await baglan({ sheets: yavas, baglantiDosyasi: BAG });
    expect(enCok).toBe(2);
  });
});

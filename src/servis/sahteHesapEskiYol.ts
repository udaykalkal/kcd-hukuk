import { kurusOku, liraMetni, type Kurus } from "../cekirdek/para";
import type { DosyaDeposu } from "../alan/dosya/depo";
import type { Alan, Hesap, HesapTanim } from "../alan/hesap/isCezaKit";
import type { HesapDonus, TabloOkuma } from "../alan/hesap/ortak";
import type { Girdi, HesapModulu } from "../alan/hesap/modul";
import { kidemTavaniGunde, kidemTavaniSonu } from "../alan/hukuk/kidemTavani";
import { RESMI_TABLOLAR, endeksMetni, resmiTablo, tabloListesi, type ResmiSatir } from "../alan/hukuk/tablolar";
import { aylikUcretler, donemUcreti, ucretDonemi } from "../alan/hukuk/ucretDonemi";
import { tarifeDegeri, vergiSatirAdi, yillikVergiTablosu } from "../alan/hukuk/vergiTarifeYili";
import { hesaplaGoster, type HesapAraci, type HesapGorunum, type ResmiGirdi } from "./hesapla";
import type { TabloGorunumu } from "./resmiGirdi";

/**
 * THE OLD WAY, kept as a test oracle (release 2.20, task 20-K-03): how the three screens read the office tables before every
 * read went through `tabloDegeri`. The code of `resmiTabloGorunumu`, `resmiGirdiKur`, `tabloOkuma` (hesapModul.ts) and of the
 * screens' own table reading (`GenelHesap.tsx` `deger`, `Hesapla.tsx`) is copied here, line by line, so that the golden files
 * (`src/alan/hesap/altin/`) can be written from today's behaviour and the new path can be compared with it. It can go when the
 * screens move to the new path.
 */

function oranMetni(yb: number): string {
  const tam = Math.floor(yb / 1000);
  const kalan = String(yb % 1000).padStart(3, "0").replace(/0+$/, "");
  return kalan ? `${tam},${kalan}` : String(tam);
}
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** `resmiTabloGorunumu` of resmiGirdi.ts, from a store. */
export function eskiGorunum(depo: DosyaDeposu): TabloGorunumu[] {
  const liste = tabloListesi(depo);
  return RESMI_TABLOLAR.flatMap((t) => {
    const r = resmiTablo(depo, t.ad);
    const l = liste.find((x) => x.ad === t.ad);
    if (!r || !l) return [];
    const satirlar = r.satirlar.map((s: ResmiSatir) => {
      const yuzde = t.tur === "oran" || t.degerler?.find((v) => v.ad === vergiSatirAdi(t.ad, s.a))?.tur === "yuzde";
      const b = typeof s.b === "number" ? (t.birim === "endeks" ? endeksMetni(s.b) : yuzde ? oranMetni(s.b) : liraMetni(s.b as Kurus)) : String(s.b);
      return { a: s.a, goster: t.tur === "oran" ? trGun(s.a) : s.a, b };
    });
    return [{ tanim: t, durum: l.durum, ...(l.son ? { son: l.son } : {}), satirlar, elle: r.elle, gecmis: r.gecmis, bozuk: r.bozuk }];
  });
}

/** `resmiGirdiKur(m)` without a day. */
export function eskiResmiGirdi(g: readonly TabloGorunumu[]): ResmiGirdi {
  const al = (ad: string, deger: string): string | undefined => g.find((t) => t.tanim.ad === ad)?.satirlar.find((s) => s.a === deger)?.b;
  const faiz = (ad: string) => (g.find((t) => t.tanim.ad === ad)?.satirlar ?? []).map((s) => ({ gun: s.goster, oran: s.b }));
  const cikti: ResmiGirdi = {};
  const koy = (alan: Exclude<keyof ResmiGirdi, "yasalSatirlar" | "ticariSatirlar" | "ttkSatirlar">, v: string | undefined) => {
    if (v !== undefined) cikti[alan] = v;
  };
  koy("aautMaktu", al("aaut", "Maktu asgari ücret"));
  koy("aautOran", al("aaut", "Nispi oran"));
  koy("arbAsgari", al("arabuluculuk", "Asgari ücret"));
  koy("arbOran", al("arabuluculuk", "Nispi oran"));
  koy("blkTaban", al("bilirkisi", "Taban ücret"));
  koy("blkSaat", al("bilirkisi", "Saat ücreti"));
  koy("gz6183", al("gecikme-zammi", "6183 aylık oran"));
  koy("gzVuk", al("gecikme-zammi", "VUK aylık oran"));
  koy("gz5510", al("gecikme-zammi", "5510 aylık oran"));
  koy("asgariBrut", al("asgari-ucret", "Brüt asgari ücret"));
  koy("kidemTavan", kidemTavaniSonu(g.find((t) => t.tanim.ad === "kidem-tavani")?.satirlar ?? []));
  const y = faiz("yasal-faiz");
  const t = faiz("ticari-avans");
  const k = faiz("ttk-1530");
  if (y.length) cikti.yasalSatirlar = y;
  if (t.length) cikti.ticariSatirlar = t;
  if (k.length) cikti.ttkSatirlar = k;
  return cikti;
}

function yuzdeOku(m: string): number | undefined {
  const g = /^(\d+)(?:,(\d{1,3}))?$/.exec(m.trim());
  return g ? Number(g[1]) * 1000 + Number((g[2] ?? "").padEnd(3, "0")) : undefined;
}
function guncelGun(t: TabloGorunumu | undefined): string | null {
  const z = t?.elle?.z ?? "";
  const tr = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(z);
  if (tr) return `${tr[3]}-${tr[2]}-${tr[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(z) ? z.slice(0, 10) : null;
}

/** `tabloOkuma(gorunum)` of hesapModul.ts. */
export function eskiTabloOkuma(gorunum: readonly TabloGorunumu[] | null): TabloOkuma {
  const bul = (ad: string): TabloGorunumu | undefined => gorunum?.find((t) => t.tanim.ad === ad);
  return {
    deger(tablo, ad) {
      const t = bul(tablo);
      const s = t?.satirlar.find((x) => x.a === ad);
      const tur = t?.tanim.degerler?.find((d) => d.ad === ad)?.tur;
      if (!s || !tur) return undefined;
      if (tur === "yuzde") return yuzdeOku(s.b);
      const k = kurusOku(s.b);
      return k.ok ? k.deger : undefined;
    },
    oranlar(tablo) {
      const t = bul(tablo);
      if (!t || t.tanim.tur !== "oran") return [];
      return t.satirlar.flatMap((s) => {
        const b = yuzdeOku(s.b);
        return b === undefined ? [] : [{ a: s.a, b }];
      });
    },
    tarih: (tablo) => guncelGun(bul(tablo)),
  };
}

/** ModulSayfasi: `modul.hesapla(girdi, tabloOkuma(gorunum), gunIso)`. */
export function eskiModul(modul: HesapModulu, girdi: Girdi, gorunum: readonly TabloGorunumu[], bugun: string): HesapDonus {
  return modul.hesapla(girdi, eskiTabloOkuma(gorunum), bugun);
}

/** GenelHesap.tsx: the local `tabloDegeri`. */
function yerelTabloDegeri(gorunum: readonly TabloGorunumu[], alan: Alan, girilen: (ad: string) => string): string | undefined {
  if (!alan.tablo) return undefined;
  const t = gorunum.find((x) => x.tanim.ad === alan.tablo?.ad);
  if (!t) return undefined;
  if (t.tanim.ad !== "kidem-tavani" && t.tanim.tur !== "oran") return t.satirlar.find((s) => s.a === alan.tablo?.deger)?.b;
  if (alan.tablo.deger === "*") return t.satirlar.length ? t.satirlar.map((s) => `${s.goster} ${s.b}`).join("\n") : undefined;
  const gun = alan.tablo.donem ? girilen(alan.tablo.donem) : "";
  if (!gun) return undefined;
  if (t.tanim.ad === "kidem-tavani") {
    const r = kidemTavaniGunde(t.satirlar, gun);
    return r.ok ? r.b : undefined;
  }
  return [...t.satirlar].filter((s) => s.a <= gun).sort((x, y) => (x.a < y.a ? 1 : -1))[0]?.b;
}

/** GenelHesap.tsx `SenaryoFormu`: the fields as the engine gets them (`ham`), and the result. `bordroYili` is the screen's own "Bordro yılı". */
export function eskiGenel(tanim: HesapTanim, girdi: Record<string, string>, gorunum: readonly TabloGorunumu[], gunIso: string): { ham: Record<string, string>; sonuc: Hesap } {
  const bordro = tanim.id === "bruttennete" || tanim.id === "nettenbrute";
  const yil = girdi.bordroYili ?? gunIso.slice(0, 4);
  const ucretler = gorunum.find((t) => t.tanim.ad === "asgari-ucret")?.satirlar ?? [];
  const tarihli = bordro && ucretler.some((r) => ucretDonemi(r.a));
  const aylik = tarihli ? aylikUcretler(ucretler, yil) : null;
  const ayKurus = aylik?.map((v) => kurusOku(v)).flatMap((k) => (k.ok ? [k.deger] : [])) as Kurus[] | undefined;
  const vergiYili = bordro ? yil : girdi.yil ?? (girdi.satisGun ?? girdi.satis ?? "").slice(0, 4);
  function deger(a: Alan): string {
    if (tarihli && a.ad === "asgari") return aylik?.[Number(girdi.ilkAy ?? 1) - 1] ?? "";
    if (Object.prototype.hasOwnProperty.call(girdi, a.ad)) return girdi[a.ad] ?? "";
    if (a.tablo && yillikVergiTablosu(a.tablo.ad)) {
      const rows = gorunum.find((t) => t.tanim.ad === a.tablo?.ad)?.satirlar ?? [];
      return tarifeDegeri(rows, vergiYili, a.tablo.deger) ?? "";
    }
    const donemi = (ad: string): string => {
      const f = tanim.alanlar.find((x) => x.ad === ad);
      return f ? deger(f) : "";
    };
    return yerelTabloDegeri(gorunum, a, donemi) ?? a.varsayilan ?? (a.tur === "evet" ? "hayir" : "");
  }
  const ham: Record<string, string> = {};
  for (const a of tanim.alanlar) {
    ham[a.ad] = deger(a);
    // 2.22 (R-20): the engine is told whether a marked field was typed or read from the table (the same marker as the one reader)
    if (a.kaynakIsareti) ham[`${a.ad}Kaynak`] = Object.prototype.hasOwnProperty.call(girdi, a.ad) ? "yazilan" : "tablo";
  }
  const sonuc = tarihli && (!ayKurus || ayKurus.length !== 12) ? ({ ok: false as const, metin: "Seçilen bordro yılı için tüm aylarda geçerli onaylı brüt tutar gerekli." }) : tanim.hesapla(ham, ayKurus, gunIso);
  return { ham, sonuc };
}

/** Hesapla.tsx `SenaryoFormu`: the asgari / bilirkisi pages. `alan` is the form's own cells; for asgari the day is `alan.tarih`. */
export function eskiSayfa(arac: HesapAraci, alanGirdi: Record<string, string>, gorunum: readonly TabloGorunumu[], gunIso: string): HesapGorunum {
  const alan: Record<string, string> = { ...(arac === "bilirkisi" ? { mod: "resmi", kisi: "gercek", saat: "" } : { brut: "" }), ...alanGirdi };
  const donem = alan.tarih && arac === "asgari" ? alan.tarih : gunIso;
  const tablo: ResmiGirdi = { ...eskiResmiGirdi(gorunum) };
  const ucret = gorunum.find((t) => t.tanim.ad === "asgari-ucret");
  if (arac === "asgari" && ucret) {
    const tutar = donemUcreti(ucret.satirlar, donem);
    if (tutar) tablo.asgariBrut = tutar;
    else delete tablo.asgariBrut;
    // 20-K-04 (the one deliberate change of a golden): the ceiling follows the form's day, no longer the newest period
    const kt = kidemTavaniGunde(gorunum.find((t) => t.tanim.ad === "kidem-tavani")?.satirlar ?? [], donem);
    if (kt.ok) tablo.kidemTavan = kt.b;
    else delete tablo.kidemTavan;
  }
  const resmi = arac === "bilirkisi" && alan.mod === "resmi";
  const uzman = gorunum.find((t) => t.tanim.ad === "bilirkisi");
  if (resmi && uzman?.bozuk) return { ok: false, metin: "Bilirkişi tablosu okunamadı. Resmî tabloları kontrol edin.", adimlar: [] };
  return hesaplaGoster(arac, alan, tablo, uzman?.satirlar);
}

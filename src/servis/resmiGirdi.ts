import { vergiSatirAdi } from "../alan/hukuk/vergiTarifeYili";
export { vergiSatirAdi, yillikVergiTablosu, tarifeDegeri } from "../alan/hukuk/vergiTarifeYili";
import { liraMetni, type Kurus } from "../cekirdek/para";
import type { ResmiGirdi } from "./hesapla";
import { RESMI_TABLOLAR, endeksMetni, resmiTablo, tabloListesi, type ResmiSatir, type TabloTanimi } from "../alan/hukuk/tablolar";
import type { Magaza } from "../oturum/baglan";
import { depoKur } from "../oturum/komutlar";
import { kidemTavaniGunde, kidemTavaniSonu } from "../alan/hukuk/kidemTavani";

export { aylikUcretler, donemUcreti, ucretDonemi } from "../alan/hukuk/ucretDonemi";
export { kidemDonemi, kidemTavaniGunde, kidemTavaniSonu } from "../alan/hukuk/kidemTavani";

/** yüzde binde → the text a lawyer types: 36 500 → `36,5`, 24 000 → `24`. */
function oranMetni(yb: number): string {
  const tam = Math.floor(yb / 1000);
  const kalan = String(yb % 1000).padStart(3, "0").replace(/0+$/, "");
  return kalan ? `${tam},${kalan}` : String(tam);
}
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export interface TabloGorunumu {
  tanim: TabloTanimi;
  durum: "Değer yok" | "Kayıtlı";
  son?: string;
  satirlar: { a: string; goster: string; b: string }[];
  elle: { kim: string; z: string } | null;
  gecmis: { z: string; kim: string; ne: string }[];
  bozuk: boolean;
}

/** The Resmî tablolar page: every table of the office with its rows, as the connection file holds them. Null when it is not read. */
export function resmiTabloGorunumu(m: Magaza): TabloGorunumu[] | null {
  const d = depoKur(m);
  if (!d.ok || !d.deger.baglantiTablolari?.ayar) return null;
  const liste = tabloListesi(d.deger);
  return RESMI_TABLOLAR.flatMap((t) => {
    const r = resmiTablo(d.deger, t.ad);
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

/** The tables the calculators read, from what the office saved: the typed forms they already take. */
/** `gun`: the day the ceiling is wanted for; without it the newest period's ceiling is shown. */
export function resmiGirdiKur(m: Magaza, gun?: string): ResmiGirdi {
  const g = resmiTabloGorunumu(m);
  if (!g) return {};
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
  const kidemSatirlari = g.find((t) => t.tanim.ad === "kidem-tavani")?.satirlar ?? [];
  koy("kidemTavan", gun ? (() => { const r = kidemTavaniGunde(kidemSatirlari, gun); return r.ok ? r.b : undefined; })() : kidemTavaniSonu(kidemSatirlari));
  const y = faiz("yasal-faiz");
  const t = faiz("ticari-avans");
  const k = faiz("ttk-1530");
  if (y.length) cikti.yasalSatirlar = y;
  if (t.length) cikti.ticariSatirlar = t;
  if (k.length) cikti.ttkSatirlar = k;
  return cikti;
}

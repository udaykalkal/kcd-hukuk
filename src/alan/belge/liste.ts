import { kayitAnahtari } from "../../cekirdek/kayit";
import { metin, type DosyaDeposu } from "../dosya/depo";
import { dosyaBul } from "../dosya/depo";
import { katla } from "../ortak";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf } from "../yazim";
import { trKarsilastir } from "../../cekirdek/sirala";

/** An unsaved draft of this session (it has no row yet). */
export interface Taslak {
  taslakId: string;
  ad: string;
  tur?: string;
  dosya?: string;
  kim: string;
  neZaman: string;
}

export interface BelgeSatiri {
  kayitNo: string | null;
  taslakId: string | null;
  ad: string;
  tur: string;
  dosya: string | null;
  dosyaEtiketi: string;
  /** The client of the dosya, as its row says; empty with no dosya. */
  muvekkil: string;
  /** The version in the file name ("Cevap v2.docx" gives 2); null when the name has none. */
  surum: number | null;
  durum: "Kaydedilmedi" | "Taslak" | "Gönderildi";
  driveId: string | null;
  gonderim?: string;
  kanal?: string;
  kim: string;
  neZaman: string;
  /** "Taslağı sil" is offered. */
  taslakVar: boolean;
}

/** The dosya's label: its court and number, else its subject, else its number; "Dosyasız" with none (K-197). */
function dosyaEtiketi(depo: DosyaDeposu, no: string | null): string {
  if (!no) return "Dosyasız";
  const b = dosyaBul(depo, no);
  if (!b) return no;
  const merci = metin(b.kayit, "merci").trim();
  const esas = metin(b.kayit, "esas").trim();
  if (merci || esas) return [gorunenMahkeme(merci), gorunenEsas(esas)].filter(Boolean).join(" ");
  return metin(b.kayit, "konu").trim() || b.kayit.kayitNo;
}

/** The client named on a dosya's row, in display form; empty when there is no such dosya. */
function muvekkilAdi(depo: DosyaDeposu, no: string | null): string {
  const b = no ? dosyaBul(depo, no) : null;
  return b ? gorunenTaraf(metin(b.kayit, "muvekkil").trim()) : "";
}

/** "Cevap v2.docx" gives 2: the number after the last " v" of a Drive file name. */
function surumNo(ad: string): number | null {
  const m = /\sv(\d+)(?:\.[A-Za-z0-9]+)?$/.exec(ad.trim());
  return m ? Number(m[1]) : null;
}

const siraAnahtari = (s: string): string => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})(?: (\d{2}:\d{2}))?/.exec(s.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4] ?? "00:00"}` : "";
};

/** Documents of the session: every BELGE KAYITLARI row and every unsaved draft; drafts first, then newest first (docs/spec/belge.md §4). */
export function belgeListesi(depo: DosyaDeposu, taslaklar: readonly Taslak[], p: { arama?: string; dosya?: string; durum?: string } = {}): { satirlar: BelgeSatiri[]; sayi: number } {
  const hepsi: BelgeSatiri[] = [];
  for (const t of taslaklar) {
    hepsi.push({ kayitNo: null, taslakId: t.taslakId, ad: t.ad, tur: t.tur ?? "", dosya: t.dosya ?? null, dosyaEtiketi: dosyaEtiketi(depo, t.dosya ?? null), muvekkil: muvekkilAdi(depo, t.dosya ?? null), surum: null, durum: "Kaydedilmedi", driveId: null, kim: t.kim, neZaman: t.neZaman, taslakVar: true });
  }
  const t = depo.kayitTablolari.belge;
  const ilk = hepsi.length;
  for (const k of t?.kayitlar ?? []) {
    const d = metin(k, "durum").trim();
    const g = /^g[oö]nderildi$/i.test(d.replace("İ", "I")) ? "Gönderildi" : "Taslak";
    const dosya = metin(k, "dosyaNo").trim() || null;
    const gon = k.alanlar.gonderim?.deger;
    hepsi.push({ kayitNo: k.kayitNo, taslakId: null, ad: metin(k, "ad"), tur: metin(k, "tur"), dosya, dosyaEtiketi: dosyaEtiketi(depo, dosya), muvekkil: muvekkilAdi(depo, dosya), surum: surumNo(metin(k, "ad")), durum: g, driveId: metin(k, "belge") || null, ...(typeof gon === "string" ? { gonderim: gon } : {}), ...(metin(k, "kanal") ? { kanal: metin(k, "kanal") } : {}), kim: metin(k, "kim"), neZaman: metin(k, "neZaman"), taslakVar: g === "Taslak" });
  }
  // saved rows: newest first, a row with no time follows in sheet order (the sort is stable)
  const kayitli = hepsi.slice(ilk).map((s, i) => ({ s, i })).sort((a, b) => (siraAnahtari(b.s.neZaman) > siraAnahtari(a.s.neZaman) ? 1 : siraAnahtari(b.s.neZaman) < siraAnahtari(a.s.neZaman) ? -1 : a.i - b.i)).map((x) => x.s);
  const sirali = [...hepsi.slice(0, ilk), ...kayitli];
  const ara = p.arama ? katla(p.arama) : "";
  const satirlar = sirali.filter((s) => {
    if (p.dosya && (!s.dosya || kayitAnahtari(s.dosya) !== kayitAnahtari(p.dosya))) return false;
    if (p.durum && s.durum !== p.durum) return false;
    if (ara && !katla([s.ad, s.tur, s.dosyaEtiketi, s.kim].join(" ")).includes(ara)) return false;
    return true;
  });
  return { satirlar, sayi: satirlar.length };
}

export const dosyaBelgeleri = (depo: DosyaDeposu, taslaklar: readonly Taslak[], dosya: string) => belgeListesi(depo, taslaklar, { dosya });

export interface SablonDosyasi {
  id: string;
  ad: string;
  tur?: string;
}

/** The office templates the Drive plug listed, hidden ones dropped, Turkish order by name (K-196). */
export function sablonListesi(sablonlar: readonly SablonDosyasi[], gizli: readonly string[], arama = ""): SablonDosyasi[] {
  const ara = arama ? katla(arama) : "";
  return sablonlar
    .filter((s) => !gizli.includes(s.id) && (!ara || katla(`${s.ad} ${s.tur ?? ""}`).includes(ara)))
    .sort((a, b) => trKarsilastir(a.ad, b.ad));
}

/** The name a document is saved under in Drive (docs/spec/belge.md §5). */
export function driveDosyaAdi(g: { tarih: string; muvekkil?: string; esas?: string; baslik: string; surum: number; uzanti: string }): string {
  const kisalt = (s: string, en: number): string => {
    if (s.length <= en) return s;
    const kes = s.slice(0, en + 1);
    const son = kes.lastIndexOf(" ");
    return (son > 0 ? kes.slice(0, son) : s.slice(0, en)).trim();
  };
  const baslik = kisalt(g.baslik.replace(/^\d{4}-\d{2}-\d{2}\s+/, "").replace(/\bD-\d{4,}\b/g, "").replace(/\s+/g, " ").trim(), 50);
  const buyukHarf = (w: string): string => (w.length > 3 && !/[\d.]/.test(w) && w === w.toLocaleUpperCase("tr") ? w.charAt(0) + w.slice(1).toLocaleLowerCase("tr") : w);
  const muv = kisalt((g.muvekkil ?? "").split(" ").map(buyukHarf).join(" "), 28);
  const esas = (g.esas ?? "").trim() === "—" ? "" : (g.esas ?? "").trim().replace("/", "-");
  const govde = [g.tarih, muv, esas, baslik].filter((x) => x !== "").join(" ").replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 110).trim();
  return `${govde} v${g.surum}.${g.uzanti}`;
}

/** A template's display name: a trailing document extension removed. */
export function sablonAdiTemizle(ad: string): string {
  const t = ad.replace(/\.(udf|docx?|pdf|txt)$/i, "").trim();
  return t === "" ? "Şablon" : t;
}

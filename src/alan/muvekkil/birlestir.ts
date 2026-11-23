import { kayitAnahtari } from "../../cekirdek/kayit";
import { pasifMi } from "../../sema/durumlar";
import type { Adim, Hucre } from "../../veri/plan";
import { damgala, muvekkilBul, metin, refOf, sayilar, yazAdimi, type Baglam, type DosyaDeposu } from "../dosya/depo";
import { referansBul } from "../dosya/referans";
import { katla, reddet, type KomutSonuc } from "../ortak";

export interface Onizleme {
  /** Every cell that will be rewritten: the tab kind, the record, the field. */
  satirlar: { sekme: string; kayitNo: string; alan: string }[];
  /** Changes whenever the list changes: the merge asks for the one the lawyer saw. */
  imza: string;
  engel?: "eski_masraf_sekmesi";
}

/** A short stable hash of text (FNV-1a), enough to tell that a list changed. */
function ozet(metin: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** What a merge would rewrite: every link to the absorbed client in every live row of every tab. */
export function birlestirmeOnizle(depo: DosyaDeposu, kalan: string, yutulan: string): Onizleme {
  const satirlar = referansBul(depo.referanslar, yutulan)
    .map((r) => ({ sekme: r.sekme, kayitNo: r.kayitNo, alan: r.alan }))
    .sort((a, b) => `${a.sekme}/${a.kayitNo}/${a.alan}`.localeCompare(`${b.sekme}/${b.kayitNo}/${b.alan}`));
  const imza = ozet(`${kayitAnahtari(kalan)}>${kayitAnahtari(yutulan)}|` + satirlar.map((s) => `${s.sekme}/${s.kayitNo}/${s.alan}`).join(";"));
  return { satirlar, imza, ...(depo.eskiMasraf.has(kayitAnahtari(yutulan)) ? { engel: "eski_masraf_sekmesi" as const } : {}) };
}

export interface BirlestirGirdi {
  komutId: string;
  kalan: string;
  yutulan: string;
  imza: string;
}

/** The link cell with the absorbed client replaced by the one that stays (or taken out of the staying client's own list). */
function yeniListe(ham: string, kalan: string, yutulan: string, kendisi: boolean): string {
  const gorulen = new Set<string>();
  const cikti: string[] = [];
  for (const t of ham.split(/[\s;,]+/).filter(Boolean)) {
    const a = kayitAnahtari(t) === kayitAnahtari(yutulan) ? (kendisi ? "" : kalan) : t;
    if (!a || gorulen.has(kayitAnahtari(a))) continue;
    gorulen.add(kayitAnahtari(a));
    cikti.push(a);
  }
  return cikti.join("; ");
}

/**
 * "Birleştir": every link to the absorbed client goes to the one that stays, the absorbed name is kept as an other
 * name, and the absorbed row is retired LAST so that a stop half way leaves two clients, never a dangling link
 * (docs/spec/dosya.md §3.12; the files are written rows first).
 */
export function muvekkilBirlestir(ctx: Baglam, g: BirlestirGirdi): KomutSonuc {
  const d = ctx.depo;
  const kalan = muvekkilBul(d, g.kalan);
  const yutulan = muvekkilBul(d, g.yutulan);
  if (!kalan || !yutulan) return reddet("kayit_yok");
  if (kayitAnahtari(kalan.kayitNo) === kayitAnahtari(yutulan.kayitNo)) return reddet("ayni_kayit");
  if (pasifMi(metin(kalan, "durum"))) return reddet("pasif_kayit", ["kalan"]);
  const onizleme = birlestirmeOnizle(d, kalan.kayitNo, yutulan.kayitNo);
  if (onizleme.engel) return reddet(onizleme.engel);
  if (onizleme.imza !== g.imza) return reddet("liste_degisti");

  const satirlar = new Map<string, { dosya: string; sekmeId: number; kayitNo: string; hucreler: Hucre[] }>();
  for (const r of referansBul(d.referanslar, yutulan.kayitNo)) {
    const anahtar = `${r.dosya}|${r.sekmeId}|${kayitAnahtari(r.kayitNo)}`;
    const s = satirlar.get(anahtar) ?? { dosya: r.dosya, sekmeId: r.sekmeId, kayitNo: r.kayitNo, hucreler: [] };
    const sonra = yeniListe(r.ham, kalan.kayitNo, yutulan.kayitNo, kayitAnahtari(r.kayitNo) === kayitAnahtari(kalan.kayitNo));
    if (sonra !== r.ham) s.hucreler.push({ alan: r.alan, once: r.ham, sonra });
    if (r.etiket !== null && katla(r.etiket) === katla(metin(yutulan, "ad")) && !s.hucreler.some((h) => h.alan === "muvekkil")) s.hucreler.push({ alan: "muvekkil", once: r.etiket, sonra: metin(kalan, "ad") });
    satirlar.set(anahtar, s);
  }
  const adimlar: Adim[] = [];
  for (const s of satirlar.values()) {
    if (s.hucreler.length) adimlar.push({ tur: "yaz", ref: { dosya: s.dosya, sekmeId: s.sekmeId, kayitNo: s.kayitNo as never }, hucreler: s.hucreler });
  }
  const diger = metin(kalan, "digerAdlar").split(/[;\n]/).map((x) => x.trim()).filter(Boolean);
  const ad = metin(yutulan, "ad");
  const adlar = !ad || [metin(kalan, "ad"), ...diger].some((x) => katla(x) === katla(ad)) ? diger : [...diger, ad];
  const sayi = sayilar(d, [kalan.kayitNo, yutulan.kayitNo]);
  const kalanYaz = yazAdimi(d.muvekkil, kalan, { digerAdlar: adlar.join("; "), derdest: String(sayi.derdest), toplam: String(sayi.toplam) });
  if (kalanYaz) adimlar.push(kalanYaz);
  adimlar.push({ tur: "sil", ref: refOf(d.muvekkil, yutulan.kayitNo), mod: "silinenler", neden: `BİRLEŞTİ → ${kalan.kayitNo}` });
  const tablolar = [d.muvekkil, ...Object.values(d.dosyalar), ...d.digerTablolar];
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkiller birleştirildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli: [] },
    uyarilar: [],
    etkinlik: `Müvekkiller birleştirildi · ${yutulan.kayitNo} → ${kalan.kayitNo}`,
  };
}

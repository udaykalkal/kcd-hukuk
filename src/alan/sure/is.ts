import { hucreBos } from "../../cekirdek/metin";
import type { KayitNo } from "../../cekirdek/kayit";
import { tarihOku } from "../../cekirdek/tarih";
import { gunYaz } from "../../cekirdek/sure";
import { H } from "./baslik";
import type { DosyaSatiri, SureDeposu } from "./depo";
import type { Adim } from "./plan";

export interface SureGorunum {
  kayitNo: string;
  dosya: string;
  baslik: string;
  sonGun: string;
  durum: string;
}

export function acikDurum(durum: string): boolean {
  const d = durum.trim();
  return d === "" || d === "Onaylandı";
}

export function kapaliDurum(durum: string): boolean {
  const d = durum.trim();
  return d === "Yapıldı" || d === "İptal";
}

/** "GG.AA.YYYY <süre türü>" — the only sentence the program itself writes. */
export function programCumlesi(sonGun: string, baslik: string): string | null {
  const o = tarihOku(sonGun);
  if (!o.ok) return null;
  const metin = `${gunYaz(o.deger)} ${baslik}`.trim();
  return metin === "" ? null : metin;
}

export function enErkenMetin(satirlar: readonly SureGorunum[], dosyaNo: string): string {
  const acik = satirlar.filter((s) => s.dosya === dosyaNo && acikDurum(s.durum));
  acik.sort((a, b) => {
    const ga = tarihOku(a.sonGun);
    const gb = tarihOku(b.sonGun);
    const ia = ga.ok ? ga.deger : "9999-99-99";
    const ib = gb.ok ? gb.deger : "9999-99-99";
    if (ia !== ib) return ia < ib ? -1 : 1;
    return a.kayitNo < b.kayitNo ? -1 : a.kayitNo > b.kayitNo ? 1 : 0;
  });
  const ilk = acik[0];
  if (!ilk) return "";
  return programCumlesi(ilk.sonGun, ilk.baslik) ?? "";
}

export function gorunumler(depo: SureDeposu): SureGorunum[] {
  return depo.sureler.map((s) => ({
    kayitNo: s.kayitNo,
    dosya: s.dosya,
    baslik: s.baslik,
    sonGun: s.sonGun,
    durum: s.durum,
  }));
}

/**
 * The dosya list's deadline note. `bugun` is the injected day; an open süre stays in the
 * note after that day, so the sentence does not depend on it.
 */
export function sureliIsMetni(depo: SureDeposu, dosyaNo: string, bugunGun: string): string {
  void bugunGun;
  if (!dosyaNo) return "";
  return enErkenMetin(gorunumler(depo), dosyaNo);
}

function kabulKumesi(depo: SureDeposu, dosyaNo: string): Set<string> {
  const k = new Set<string>();
  // a retired süre's sentence is still the program's own: it may be replaced, never shown again as a deadline
  for (const s of [...depo.sureler, ...(depo.geriAlinan ?? [])]) {
    if (s.dosya !== dosyaNo) continue;
    const c = programCumlesi(s.sonGun, s.baslik);
    if (c) k.add(c);
  }
  return k;
}

/**
 * Writes SÜRELİ İŞ only on a dava or icra row, and only when the cell is empty or still
 * holds a sentence the program wrote for a süre of this dosya. The office's own sentence stays.
 */
export function sureliAdim(depo: SureDeposu, dosyaNo: string, yeni: string): Adim | null {
  const dosya = depo.dosyalar.find((d) => d.kayitNo === dosyaNo);
  if (!dosya || (dosya.tur !== "dava" && dosya.tur !== "icra")) return null;
  if (dosya.sureliIs.trim() === yeni) return null;
  const mevcut = dosya.sureliIs.trim();
  if (!hucreBos(dosya.sureliIs) && !kabulKumesi(depo, dosyaNo).has(mevcut)) return null;
  return {
    tur: "yaz",
    ref: {
      dosya: depo.yer.listeDosya,
      sekmeId: sekme(depo, dosya),
      kayitNo: dosya.kayitNo as KayitNo,
    },
    hucreler: [{ alan: H.sureli, once: dosya.sureliIs, sonra: yeni }],
  };
}

function sekme(depo: SureDeposu, dosya: DosyaSatiri): number {
  return dosya.tur === "icra" ? depo.yer.icra : depo.yer.davalar;
}

export function projeksiyon(depo: SureDeposu, etki: SureGorunum | null, dus: string | null): SureGorunum[] {
  const liste = gorunumler(depo).filter((s) => s.kayitNo !== dus);
  if (etki) {
    const i = liste.findIndex((s) => s.kayitNo === etki.kayitNo);
    if (i >= 0) liste[i] = etki;
    else liste.push(etki);
  }
  return liste;
}

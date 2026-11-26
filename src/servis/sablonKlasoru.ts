import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { klasorKimligi } from "../google/aktarici";
import { SABLON_TURLERI, sablonTuru, type SablonTuru } from "../alan/belge/sablonBelge";
import type { Oturum } from "../oturum/oturum";

/** What the program found in a folder before it is mapped as the template folder. */
export interface SablonKlasorBilgisi {
  id: string;
  ad: string;
  /** The folder above, or null at a bound folder. */
  ust: string | null;
  /** Files of any kind in it. */
  dosyaSayisi: number;
  /** Files usable as templates. */
  sayi: number;
  turler: Partial<Record<SablonTuru, number>>;
}

/** One file of the template folder. `tur` is null for a kind that cannot be a template. */
export interface SablonDosyasi {
  id: string;
  /** The name without its extension. */
  ad: string;
  dosyaAdi: string;
  tur: SablonTuru | null;
  degisti: string;
  boyut: number;
  mime: string;
}

const uzantisiz = (ad: string): string => ad.replace(/\.(docx|udf|txt)$/i, "");

/** Reads a folder (a Drive link or an id) through the relay: its name and how many templates it holds. Writes nothing. */
export async function sablonKlasoruBak(oturum: Pick<Oturum, "belgeListesi">, girdi: string): Promise<Sonuc<SablonKlasorBilgisi>> {
  const id = klasorKimligi(girdi);
  if (!id) return red("sablon_klasor_degil");
  const s = await oturum.belgeListesi(id);
  if (!s.ok) return s.kod === "klasor_izin_yok" ? red("sablon_erisim_yok") : s;
  const dosyalar = s.deger.ogeler.filter((o) => o.tur === "dosya");
  const turler: Partial<Record<SablonTuru, number>> = {};
  for (const o of dosyalar) {
    const t = sablonTuru(o.ad, o.mime);
    if (t) turler[t] = (turler[t] ?? 0) + 1;
  }
  const sayi = Object.values(turler).reduce((a, b) => a + b, 0);
  return tamam({ id, ad: s.deger.klasor.ad, ust: s.deger.klasor.ust, dosyaSayisi: dosyalar.length, sayi, turler });
}

/** The files of the mapped folder, by name; the folders inside it are not templates. */
export async function sablonlariOku(oturum: Pick<Oturum, "belgeListesi">, klasor: string): Promise<Sonuc<{ ad: string; dosyalar: SablonDosyasi[] }>> {
  const s = await oturum.belgeListesi(klasor);
  if (!s.ok) return s;
  const dosyalar = s.deger.ogeler
    .filter((o) => o.tur === "dosya")
    .map((o): SablonDosyasi => ({ id: o.id, ad: uzantisiz(o.ad), dosyaAdi: o.ad, tur: sablonTuru(o.ad, o.mime), degisti: o.degisti, boyut: o.boyut, mime: o.mime }))
    .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  return tamam({ ad: s.deger.klasor.ad, dosyalar });
}

/** "2 Word · 1 UDF": the kinds found, for the confirm step. */
export function turOzeti(turler: Partial<Record<SablonTuru, number>>): string {
  return (Object.keys(SABLON_TURLERI) as SablonTuru[]).flatMap((t) => (turler[t] ? [`${turler[t]} ${SABLON_TURLERI[t]}`] : [])).join(" · ");
}

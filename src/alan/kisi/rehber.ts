import { baslikNorm } from "../../cekirdek/metin";
import { fotoAdresi, fotoOkunabilir } from "./foto";
import { varsayilanFoto } from "./varsayilanFoto";

/**
 * The person directory (Phase 5U, U4): the office writes one lawyer as "AD", "Ayşe Demir", "ayse demir", "A.D." or by e-mail,
 * and every grouping and filter has to see ONE person. Built from the EKİP list (short name, full name, e-mail, the short name
 * the Gelir sheet uses). Pure: no sheet, no clock.
 *
 * A value is placed by its folded letters (case, Turkish letters, dots, spaces and a title such as "Av." do not matter): first
 * by what a person is called outright (short name, gelir short name, full name, e-mail), then by the initials of a full name.
 * A value that fits two people at one step is nobody's: it is never guessed.
 */
export interface EkipKaydi {
  kisa: string;
  ad: string;
  eposta?: string;
  /** The short name the Gelir sheet's SORUMLU column uses. */
  gelir?: string;
  aktif?: boolean;
  /** The person's own photo (a small data URL), when they set one. */
  foto?: string;
}

export interface Kisi {
  kisa: string;
  ad: string;
  eposta: string;
  gelir: string;
  aktif: boolean;
  /** Their own photo, or an empty text. */
  foto: string;
}

/** What a screen draws for one person: the name and the picture to show (their own, else the built-in one, else none = initials). */
export interface KisiResmi {
  ad: string;
  foto: string | null;
}

export interface Rehber {
  kisiler: readonly Kisi[];
  /** The one person a written value names; null for an empty, unknown or ambiguous value. */
  coz(deger: string): Kisi | null;
  /** The text to show: the full name of a known person, else the value as typed with its spaces put right. A cell of several people is placed piece by piece. */
  ad(deger: string): string;
  /** The name and picture of the one person a value names; null when the value names nobody (the screen then shows initials of the text). */
  resim(deger: string): KisiResmi | null;
  /** A key equal for every spelling of one person (the full name's folded letters); an unknown value keys by its own folded letters. */
  anahtar(deger: string): string;
}

const UNVAN = new Set(["AV", "AVUKAT", "STJ", "STAJYER"]); // katman: baslik-degil
const AYIRAC = /\s*[,;/+]\s*/;

const kelimeler = (s: string): string[] => baslikNorm(s).split(" ").filter((w) => w !== "" && !UNVAN.has(w));
const sikisik = (s: string): string => kelimeler(s).join("");
const bosluksuz = (s: string): string => s.normalize("NFC").replace(/\s+/g, " ").trim();

export function rehberKur(ekip: readonly EkipKaydi[]): Rehber {
  const kisiler: Kisi[] = ekip.filter((e) => e.kisa.trim() !== "" || e.ad.trim() !== "").map((e) => ({ kisa: e.kisa.trim(), ad: bosluksuz(e.ad) || e.kisa.trim(), eposta: (e.eposta ?? "").trim(), gelir: (e.gelir ?? "").trim(), aktif: e.aktif !== false, foto: fotoOkunabilir((e.foto ?? "").trim()) ? (e.foto ?? "").trim() : "" }));
  const dizin = (anahtarlar: (k: Kisi) => string[]): Map<string, Kisi | null> => {
    const m = new Map<string, Kisi | null>();
    for (const k of kisiler) {
      for (const a of anahtarlar(k)) {
        if (a === "") continue;
        const var_ = m.get(a);
        m.set(a, var_ === undefined || var_ === k ? k : null);
      }
    }
    return m;
  };
  const acik = dizin((k) => [sikisik(k.kisa), sikisik(k.gelir), sikisik(k.ad), k.eposta === "" ? "" : k.eposta.toLowerCase().replace(/\s+/g, "")]);
  const bas = dizin((k) => [kelimeler(k.ad).map((w) => Array.from(w)[0] ?? "").join("")]);

  const coz = (deger: string): Kisi | null => {
    const s = bosluksuz(deger);
    if (s === "") return null;
    const a = deger.includes("@") ? s.toLowerCase().replace(/\s+/g, "") : sikisik(s);
    if (a === "") return null;
    if (acik.has(a)) return acik.get(a) ?? null;
    return bas.get(a) ?? null;
  };
  const parca = (p: string): string => coz(p)?.ad ?? bosluksuz(p);
  const ad = (deger: string): string => deger.split(AYIRAC).map(parca).filter((x) => x !== "").join(", ");
  const anahtar = (deger: string): string => {
    const k = coz(deger);
    return k ? sikisik(k.ad) : sikisik(deger);
  };
  const resim = (deger: string): KisiResmi | null => {
    const k = coz(deger);
    return k ? { ad: k.ad, foto: k.foto !== "" ? fotoAdresi(k.foto) : varsayilanFoto(k.ad) } : null;
  };
  return { kisiler, coz, ad, resim, anahtar };
}

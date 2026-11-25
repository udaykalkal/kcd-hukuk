import { type HesapAraci, type ResmiGirdi } from "../../../servis/hesapla";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { yenilemeNotu } from "./yenilemeNotu";

/** One table a calculation reads, and whether the office has entered it. Nothing here holds a legal number. */
export interface GerekenTablo {
  /** The table's name in the office's list (`RESMI_TABLOLAR`). */
  ad: string;
  baslik: string;
  var: boolean;
  /** Only the lines of the screen: "AAÜT · güncel olarak işaretli 24.11.2026". */
  satir: string;
  /** Present but nothing says which day it is in force from. A quiet note, not a block. */
  tarihsiz: boolean;
  /** A quiet reminder when this year's entry is due (`yenilemeNotu`); empty otherwise. */
  not: string;
}

export interface TabloDurumu {
  /** Every table the calculation needs is entered. */
  hazir: boolean;
  tablolar: GerekenTablo[];
  /** The names of the missing tables ("AAÜT"), for the sentence in the result area. */
  eksik: string[];
}

const dolu = (m: string | undefined): boolean => m !== undefined && m.trim() !== "";

interface Tanim {
  ad: string;
  baslik: string;
  var: (t: ResmiGirdi) => boolean;
  /** Optional tables: shown when present, never block the result. */
  istege?: boolean;
}

const BLK: Tanim = { ad: "bilirkisi", baslik: "Bilirkişi ücreti", var: (t) => dolu(t.blkTaban) && dolu(t.blkSaat) };
const ASGARI: Tanim = { ad: "asgari-ucret", baslik: "Asgari ücret", var: (t) => dolu(t.asgariBrut) };
const KIDEM: Tanim = { ad: "kidem-tavani", baslik: "Kıdem tazminatı tavanı", var: (t) => dolu(t.kidemTavan), istege: true };
/** Which tables a calculation reads. */
export function gerekenTanimlar(arac: HesapAraci): Tanim[] {
  if (arac === "bilirkisi") return [BLK];
  return [ASGARI, KIDEM];
}

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const yilOku = (gg: string): string => /^\d{2}\.\d{2}\.(\d{4})$/.exec(gg)?.[1] ?? "";

/** The latest row of a rate table that is already in force on `bugunIso`; the first row when none is yet. */
export function gecerliSatir(t: TabloGorunumu, bugunIso: string): { a: string; goster: string; b: string } | undefined {
  const gecerli = t.satirlar.filter((s) => s.a <= bugunIso);
  return gecerli[gecerli.length - 1] ?? t.satirlar[0];
}

function satirYaz(baslik: string, t: TabloGorunumu | undefined, bugunIso: string): { satir: string; tarihsiz: boolean } {
  if (!t || t.satirlar.length === 0) return { satir: `${baslik} girildi`, tarihsiz: true };
  if (t.tanim.tur === "oran") {
    const s = gecerliSatir(t, bugunIso);
    const gun = s?.goster ?? "";
    const yil = yilOku(gun);
    return { satir: `${baslik}${yil ? ` ${yil}` : ""} · yürürlük ${gun}`, tarihsiz: false };
  }
  // a parameter table keeps no in-force day, only the day the office marked it current
  const z = t.elle?.z ?? "";
  const gun = /^\d{2}\.\d{2}\.\d{4}/.exec(z)?.[0] ?? (/^\d{4}-\d{2}-\d{2}/.test(z) ? trGun(z) : "");
  return gun ? { satir: `${baslik} · güncel olarak işaretli ${gun}`, tarihsiz: false } : { satir: `${baslik} girildi · güncel olarak işaretlenmedi`, tarihsiz: true };
}

/**
 * The state of the tables a calculation needs, from the data. `tablo` says whether a value is entered (it is the same
 * typed form the calculators read, so it works connected or not); `gorunum` (connected only) adds the day it is in force.
 */
export function tabloDurumu(arac: HesapAraci, tablo: ResmiGirdi, gorunum: readonly TabloGorunumu[] | null, bugunIso: string): TabloDurumu {
  const tablolar: GerekenTablo[] = [];
  for (const t of gerekenTanimlar(arac)) {
    const var_ = t.var(tablo);
    if (!var_ && t.istege) continue;
    if (!var_) {
      tablolar.push({ ad: t.ad, baslik: t.baslik, var: false, satir: `${t.baslik} ${bugunIso.slice(0, 4)} girilmedi`, tarihsiz: false, not: "" });
      continue;
    }
    const g = gorunum?.find((x) => x.tanim.ad === t.ad);
    const y = satirYaz(t.baslik, g, bugunIso);
    tablolar.push({ ad: t.ad, baslik: t.baslik, var: true, satir: y.satir, tarihsiz: y.tarihsiz, not: g ? yenilemeNotu(g, bugunIso) : "" });
  }
  const eksik = tablolar.filter((t) => !t.var).map((t) => t.baslik);
  return { hazir: eksik.length === 0, tablolar, eksik };
}

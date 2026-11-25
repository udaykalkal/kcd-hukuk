import { tarihOku } from "../../cekirdek/tarih";
import { durumKat, emekliMi, isoGun, katla, saatNorm } from "./kural";
import type { GorevKaydi, KayitDeposu } from "./tipler";

/** The note the removed title text is kept in, so nothing a person typed is lost. */
export const ONCEKI_BASLIK = "Önceki başlık: ";

const EK = /\s*\(Drive incelemesi\s*[—–-]\s*kontrol edin\)\s*$/i;
const TARIH = /^\s*(\d{1,2})([./])(\d{1,2})\2(\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?(?=$|[\s\-–—:,;])\s*[-–—:,;]?\s*/;

/** What one imported görev would become. `once` is the title as it stands, `sonra` the cleaned title. */
export interface GorevOnerisi {
  kayitNo: string;
  once: string;
  sonra: string;
  /** The day the title carried (ISO), or "" when it carried none. */
  tarih: string;
  /** The time it carried (SS:DD), or "". */
  saat: string;
  /** The day cell as it stands (ISO), or "". */
  mevcutGun: string;
  /** The day cell is empty, so the title's day is written there. */
  gunYaz: boolean;
  /** The time is written too (the time cell is empty). */
  saatYaz: boolean;
  /** The day cell holds another day than the title carried: nothing is moved, the lawyer looks. */
  kontrol: boolean;
  /** A past hearing görev that is still open: "tamamlandı olarak işaretle?" is offered, never ticked by itself. */
  tamamlaOner: boolean;
  /** The note after the change, with the removed title text kept in it. */
  yeniNot: string;
  /** The day the row shows after the change, for the "Gün" column (ISO or ""). */
  gun: string;
}

/** The day and time at the head of a title in "17.11.2026 11:15" or "17/11/2026 09:25" form, and the title without them. */
function basTarih(baslik: string): { tarih: string; saat: string; kalan: string } | null {
  const m = TARIH.exec(baslik);
  if (!m) return null;
  const iso = `${m[4]}-${(m[3] ?? "").padStart(2, "0")}-${(m[1] ?? "").padStart(2, "0")}`;
  if (!tarihOku(iso).ok) return null;
  const saat = m[5] !== undefined ? (saatNorm(`${m[5]}:${m[6]}`) ?? "") : "";
  if (m[5] !== undefined && saat === "") return null;
  return { tarih: iso, saat, kalan: baslik.slice(m[0].length) };
}

/** Sentence case: the first letter capital; a title typed all in capitals is lowered first. */
export function cumleHali(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  if (t === "") return "";
  const govde = t === t.toLocaleUpperCase("tr") && t !== t.toLocaleLowerCase("tr") ? t.toLocaleLowerCase("tr") : t;
  return govde.charAt(0).toLocaleUpperCase("tr") + govde.slice(1);
}

/** A görev title for DISPLAY: without the day or time an import typed at its head and without the "(Drive incelemesi …)" tail. Nothing is stored. */
export function gorevBasligiGorunen(is: string): string {
  const govde = is.trim().replace(EK, "");
  const t = basTarih(govde);
  const temiz = t ? t.kalan : govde;
  return temiz.trim() === "" ? is.trim() : cumleHali(temiz);
}

function oneri(g: GorevKaydi, bugun: string): GorevOnerisi | null {
  const once = g.is.trim();
  const ekVar = EK.test(once);
  const govde = once.replace(EK, "");
  const t = basTarih(govde);
  if (!t && !ekVar) return null;
  const sonra = cumleHali(t ? t.kalan : govde);
  if (sonra === "") return null;
  const mevcutGun = g.son ? (isoGun(g.son) ?? "") : "";
  const gunYaz = t !== null && mevcutGun === "";
  const kontrol = t !== null && mevcutGun !== "" && mevcutGun !== t.tarih;
  const saatYaz = t !== null && t.saat !== "" && (g.saat ?? "").trim() === "" && !kontrol;
  const gun = mevcutGun || (t?.tarih ?? "");
  const not = (g.not ?? "").trim();
  const yeniNot = `${not ? `${not}\n` : ""}${ONCEKI_BASLIK}${once}`;
  const tamamlaOner = durumKat(g.durum) === "acik" && gun !== "" && gun < bugun && katla(sonra).includes(katla("duruşma"));
  return { kayitNo: g.kayitNo, once, sonra, tarih: t?.tarih ?? "", saat: t?.saat ?? "", mevcutGun, gunYaz, saatYaz, kontrol, tamamlaOner, yeniNot, gun };
}

/**
 * The görev rows an import left with the day or time typed into the title ("17.11.2026 11:15 Dilekçe", "17/11/2026 09:25 …") or with the
 * "(Drive incelemesi — kontrol edin)" tail, each with the title it should have. Nothing is changed by looking; a title already clean is not listed.
 */
export function gorevTemizlikOnerileri(store: KayitDeposu, bugun: string): GorevOnerisi[] {
  const cikti: GorevOnerisi[] = [];
  for (const g of store.gorevler) {
    if (emekliMi(store, g.kayitNo)) continue;
    const o = oneri(g, bugun);
    if (o) cikti.push(o);
  }
  return cikti;
}

/** One proposal by row number, as the command recomputes it from the sheet it reads (the screen's copy is never trusted). */
export function gorevOnerisi(store: KayitDeposu, kayitNo: string, bugun: string): GorevOnerisi | null {
  const g = store.gorevler.find((x) => katla(x.kayitNo) === katla(kayitNo));
  return g && !emekliMi(store, g.kayitNo) ? oneri(g, bugun) : null;
}

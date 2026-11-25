import { baslikNorm } from "../../cekirdek/metin";
import { saatOku, tarihOku } from "../../cekirdek/tarih";
import type { Okunan } from "../../veri/deger";
import { tarihYaz } from "../yazim";
import { baglantiKimligi, guvenliKimlik, kimlikCoz } from "./kimlik";

/** The shape of an old number that is not the simple one: letters, a dash, and digits somewhere (`E-D-0321-2026-11-19-1255`). */
const DIGER_KIMLIK = /^[A-Za-z]{1,3}-[\w.-]*\d[\w.-]*$/;

/** What one cell became. `ham` means it could not be typed: the text is kept under `ham.<alan>` and the cell is listed. */
export type Tipli<T> =
  | { durum: "bos" }
  | { durum: "deger"; deger: T; /** The text a person would have typed, when this spelling is not the usual one: a line of the report. */ degisiklik?: { eski: string; yeni: string; kural: string }; /** The kind counted when the spelling is the usual one. */ donusum?: string; /** The hour found in the same cell. */ saat?: string }
  | { durum: "ham"; ham: string; soru: string }
  /** Not typable and kept as typed in a field of its own (`<alan>Metni`), with the kind of case. */
  | { durum: "birakildi"; ham: string; tur: string };

const bos = <T>(): Tipli<T> => ({ durum: "bos" });
const ham = <T>(h: string, soru: string): Tipli<T> => ({ durum: "ham", ham: h, soru });
const deger = <T>(d: T, donusum: string, usulden: boolean, eski: string, yeni: string): Tipli<T> => (usulden ? { durum: "deger", deger: d, donusum } : { durum: "deger", deger: d, degisiklik: { eski, yeni, kural: donusum } });

const BOS_HAM = (o: Okunan): boolean => o.ham.trim() === "";

/** A date: `YYYY-MM-DD`. The usual spellings (GG.AA.YYYY, ISO, a sheet's date number) are counted; another one ("17/11/2026", "17.11.26") is a line. */
export function tarihTipla(o: Okunan): Tipli<string> {
  if (BOS_HAM(o)) return bos();
  if (!o.ok || typeof o.deger !== "string") {
    // a day with an hour, an ISO moment with an offset, "22/072025": read by the naming rule; no such day: kept as typed
    const r = tarihYaz(o.ham);
    if (r.iso) return { durum: "deger", deger: r.iso, degisiklik: { eski: o.ham, yeni: r.iso, kural: "tarih" }, ...(r.saat ? { saat: r.saat } : {}) };
    return { durum: "birakildi", ham: o.ham, tur: r.birakildi ?? "tarihMetni" };
  }
  const usulden = /^\d{2}\.\d{2}\.\d{4}$/.test(o.ham) || /^\d{4}-\d{2}-\d{2}$/.test(o.ham) || /^\d{5}$/.test(o.ham);
  return deger(o.deger, "tarih", usulden, o.ham, o.deger);
}

/** An hour: `HH:MM`. */
export function saatTipla(o: Okunan): Tipli<string> {
  if (BOS_HAM(o)) return bos();
  if (!o.ok || typeof o.deger !== "string") return ham(o.ham, "Saat okunamadı.");
  const usulden = /^\d{2}:\d{2}$/.test(o.ham) || /^0[.,]\d+$/.test(o.ham);
  return deger(o.deger, "saat", usulden, o.ham, o.deger);
}

/** A moment: `YYYY-MM-DDTHH:MM`; a cell holding only a day gives the day. */
export function tarihSaatTipla(o: Okunan): Tipli<string> {
  if (BOS_HAM(o)) return bos();
  if (o.ok && typeof o.deger === "string") {
    const usulden = /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/.test(o.ham) || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.ham) || /^\d+(\.\d+)?$/.test(o.ham);
    return deger(o.deger, "tarihSaat", usulden, o.ham, o.deger);
  }
  const t = tarihOku(o.ham);
  if (t.ok) return { durum: "deger", deger: t.deger, degisiklik: { eski: o.ham, yeni: t.deger, kural: "tarih" } };
  // an ISO moment with an offset ("2026-11-24T22:06:00+03:00") is read by the naming rule, in Istanbul time
  const y = tarihYaz(o.ham);
  if (y.iso) {
    const yeni = y.saat ? `${y.iso}T${y.saat}` : y.iso;
    return { durum: "deger", deger: yeni, degisiklik: { eski: o.ham, yeni, kural: "tarih" } };
  }
  return ham(o.ham, "Tarih ve saat okunamadı.");
}

/** Money: whole kuruş. "1.250,50 TL" is a line; "1.250,50" and a plain number are the usual spellings. */
export function paraTipla(o: Okunan): Tipli<number> {
  if (BOS_HAM(o)) return bos();
  if (!o.ok || typeof o.deger !== "number") return ham(o.ham, "Tutar okunamadı.");
  const usulden = /^-?\d+([.,]\d+)?$/.test(o.ham) || /^-?\d{1,3}(\.\d{3})*,\d{2}$/.test(o.ham);
  return deger(o.deger, "para", usulden, o.ham, String(o.deger));
}

/** A number (a rate, an instalment number). A leading `T` ("T2") is dropped. */
export function sayiTipla(o: Okunan): Tipli<number> {
  if (BOS_HAM(o)) return bos();
  if (o.ok && typeof o.deger === "number") return deger(o.deger, "sayi", true, o.ham, String(o.deger));
  const m = /^[Tt]\s*(\d+)$/.exec(o.ham);
  if (m) return { durum: "deger", deger: Number(m[1]), degisiklik: { eski: o.ham, yeni: String(Number(m[1])), kural: "sayi" } };
  return ham(o.ham, "Sayı okunamadı.");
}

const EVET = ["evet", "e", "var", "true"];
const HAYIR = ["hayir", "h", "yok", "false"];

/** Yes / no. The words the sheets use are Evet / Hayır and, for KDV and stopaj, Var / Yok. */
export function mantikTipla(o: Okunan): Tipli<boolean> {
  if (BOS_HAM(o)) return bos();
  const n = baslikNorm(o.ham).toLowerCase();
  if (EVET.includes(n)) return { durum: "deger", deger: true, donusum: "evetHayir" };
  if (HAYIR.includes(n)) return { durum: "deger", deger: false, donusum: "evetHayir" };
  return ham(o.ham, "Evet / Hayır sütununda başka bir söz var; karar verilmeli.");
}

/** A value of a closed list in the list's spelling, with the words that mean the same thing. */
export function secimTipla(metin: string, liste: readonly string[], esanlam: Readonly<Record<string, string>> = {}): Tipli<string> {
  const s = metin.trim();
  if (s === "") return bos();
  const n = baslikNorm(s).toLowerCase();
  const bulunan = liste.find((x) => x === s) ?? liste.find((x) => baslikNorm(x).toLowerCase() === n) ?? esanlam[n];
  if (bulunan === undefined) return ham(s, "Bu değer listede yok; karar verilmeli.");
  return bulunan === s ? { durum: "deger", deger: bulunan, donusum: "secim" } : { durum: "deger", deger: bulunan, degisiklik: { eski: s, yeni: bulunan, kural: "liste" } };
}

const YOK_SOZLERI = ["yok", "muvekkil degil"];

/** The "no client" words of Gelir and Masraf rows. */
export const muvekkilYokMu = (metin: string): boolean => YOK_SOZLERI.includes(baslikNorm(metin).toLowerCase());

/** Links: one or more record numbers separated by space, `;`, `,` or a line break. Each is written in canonical form. */
export function bagTipla(metin: string): Tipli<string[]> {
  const s = metin.trim();
  if (s === "") return bos();
  const parcalar = s.split(/[\s;,]+/).filter(Boolean);
  if (parcalar.length === 0) return bos();
  if (!parcalar.every((p) => kimlikCoz(p) !== null || DIGER_KIMLIK.test(p))) return ham(s, "Kayıt numarası okunamadı.");
  const idler = [...new Set(parcalar.map((p) => (kimlikCoz(p) ? baglantiKimligi(p) : guvenliKimlik(p))))];
  const ayni = idler.length === parcalar.length && idler.every((x, i) => x === parcalar[i]);
  return ayni ? { durum: "deger", deger: idler, donusum: "bag" } : { durum: "deger", deger: idler, degisiklik: { eski: s, yeni: idler.join(" "), kural: "kayitNo" } };
}

/** A Drive folder or file: its id, from a link or from the id itself. */
export function driveKimligi(metin: string): string | null {
  const s = metin.trim();
  const m = /\/folders\/([\w-]{10,})/.exec(s) ?? /\/d\/([\w-]{10,})/.exec(s) ?? /[?&]id=([\w-]{10,})/.exec(s);
  if (m) return m[1] ?? null;
  return /^[\w-]{10,}$/.test(s) ? s : null;
}

/** Labels typed in one cell: split on `;` and `,`. */
export function listeBol(metin: string): string[] {
  return [...new Set(metin.split(/[;,\n]/).map((p) => p.trim()).filter(Boolean))];
}

const PARA_BIRIMLERI: Readonly<Record<string, string>> = { tl: "TRY", try: "TRY", usd: "USD", eur: "EUR", gbp: "GBP" };

/** The currency code of a cell ("TL" → "TRY"); empty reads as the lira. */
export function paraBirimiTipla(metin: string): Tipli<string> {
  const s = metin.trim();
  if (s === "") return { durum: "deger", deger: "TRY", donusum: "paraBirimi" };
  const n = baslikNorm(s).replace(/ /g, "").toLowerCase();
  const kod = PARA_BIRIMLERI[n] ?? (n === "dolar" || n === "$" ? "USD" : n === "euro" ? "EUR" : n === "sterlin" ? "GBP" : undefined);
  if (!kod) return ham(s, "Para birimi tanınmadı.");
  return { durum: "deger", deger: kod, donusum: "paraBirimi" };
}

/** SON GÜNCELLEME: `GG.AA.YYYY SS:DD · KISA AD` → the moment and who. */
export function damgaCoz(metin: string): { zaman: string; kim: string | null } | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})(?:\s*[·|-]\s*(.+))?$/.exec(metin.trim());
  if (!m) return null;
  const t = tarihOku(`${m[1]}.${m[2]}.${m[3]}`);
  const s = saatOku(`${m[4]}:${m[5]}`);
  if (!t.ok || !s.ok) return null;
  return { zaman: `${t.deger}T${s.deger}`, kim: m[6] ? m[6].trim() : null };
}

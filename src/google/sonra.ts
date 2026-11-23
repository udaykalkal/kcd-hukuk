import type { Yanit } from "../cekirdek/yanit";
import { klasorYazilabilir } from "./sinir";

export interface TakvimOneri {
  tur: "tasindi" | "silindi" | "yeni";
  kayit: string;
  uygulandi: false;
}

/** A calendar change is a proposal. The sheet is not touched. */
export function takvimOneri(tur: TakvimOneri["tur"], kayit: string): TakvimOneri {
  return { tur, kayit, uygulandi: false };
}

export interface TakvimKaydi {
  durum: "kuyrukta";
  kayit: string;
  baslik: string;
}

/** Queues an event only after the sheet read-back matched. No calendar call. */
export function takvimKuyruk(yazildi: boolean, kayit: string, baslik: string): TakvimKaydi | { durum: "reddedildi" } {
  if (!yazildi || !kayit.trim()) return { durum: "reddedildi" };
  return { durum: "kuyrukta", kayit, baslik };
}

export interface PostaTaslagi {
  tur: "taslak";
  konu: string;
  govde: string;
}

export function postaTaslagi(konu: string, govde: string): PostaTaslagi {
  return { tur: "taslak", konu, govde };
}

export function postaGonder(): { durum: "reddedildi" } {
  return { durum: "reddedildi" };
}

export function postaCop(): { durum: "reddedildi" } {
  return { durum: "reddedildi" };
}

export interface DriveSonuc {
  durum: "yazildi" | "reddedildi";
  ad?: string;
  neden?: "klasor" | "ayh" | "revizyon" | "kayit" | "once";
}

/**
 * A copy of a Drive save. Choosing a folder is not a save.
 * A new file is named with the kayıt no. An existing file is replaced only when the revision matches.
 */
export function driveKaydet(girdi: {
  sayfaYazildi: boolean;
  klasorId: string;
  ebeveyn: readonly string[];
  kayitNo: string;
  yeni: boolean;
  revizyon: string;
  okunanRevizyon: string;
}): DriveSonuc {
  if (!girdi.klasorId.trim()) return { durum: "reddedildi", neden: "klasor" };
  if (!klasorYazilabilir(girdi.klasorId, girdi.ebeveyn)) return { durum: "reddedildi", neden: "ayh" };
  if (!girdi.sayfaYazildi) return { durum: "reddedildi", neden: "once" };
  if (!girdi.kayitNo.trim()) return { durum: "reddedildi", neden: "kayit" };
  if (!girdi.yeni && girdi.revizyon !== girdi.okunanRevizyon) return { durum: "reddedildi", neden: "revizyon" };
  const ad = `${girdi.kayitNo}.pdf`;
  if (!ad.includes(girdi.kayitNo)) return { durum: "reddedildi", neden: "kayit" };
  return { durum: "yazildi", ad };
}

export function klasorSecimiKayitDegil(klasorId: string): Yanit {
  return klasorId.trim()
    ? { durum: "reddedildi", kod: "okuma_uyusmaz" }
    : { durum: "reddedildi", kod: "canli_defter" };
}

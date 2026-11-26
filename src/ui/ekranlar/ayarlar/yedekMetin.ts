import { hataKoduMu, hataMetni } from "../../../cekirdek/hata";
import { gunMetni } from "../../../cekirdek/tarih";

/** The names the relay gives its backup files (hizmet/aktarici/yedek.mjs). */
const DESEN = /^KCD Yedek (\d{4}-\d{2}-\d{2})(?: (\d{2})\.(\d{2})\.\d{2})?(?: \([a-z0-9_-]+\))?( geri yükleme öncesi)?\.zip$/;

/** The day of a backup file as typed on screen, and the longer name its row carries. */
export function yedekBasligi(ad: string): { gun: string; baslik: string } {
  const m = DESEN.exec(ad);
  if (!m) return { gun: ad, baslik: ad };
  const gun = gunMetni(m[1] ?? "");
  return { gun, baslik: `${gun}${m[2] ? ` ${m[2]}:${m[3]}` : ""}${m[4] ? " · geri yükleme öncesi" : ""}` };
}

/** Why a backup failed, in words; a code the page does not know is not shown as it is. */
export const yedekNedeni = (kod: string | undefined): string => (kod && hataKoduMu(kod) ? hataMetni(kod) : "Neden bilinmiyor.");

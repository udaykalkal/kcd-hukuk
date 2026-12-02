import { hataKoduMu, hataMetni } from "../../../cekirdek/hata";
import { anMetni, gunMetni } from "../../../cekirdek/tarih";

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

/** The state of the second backup copy (a bucket in Belgium), drawn only when the feature is on: the relay then names it in the backup record. */
export interface IkinciKopya {
  durum: "tamam" | "alinamadi";
  zaman: string;
  neden?: string;
}
export function ikinciKopyaOku(son: unknown): IkinciKopya | null {
  const k = (son as { ikinciKopya?: unknown } | null | undefined)?.ikinciKopya;
  if (typeof k !== "object" || k === null) return null;
  const { durum, zaman, neden } = k as { durum?: unknown; zaman?: unknown; neden?: unknown };
  if (durum !== "tamam" && durum !== "alinamadi") return null;
  return { durum, zaman: typeof zaman === "string" ? zaman : "", ...(typeof neden === "string" ? { neden } : {}) };
}

const IKINCI_NEDEN: Record<string, string> = {
  yetki: "Yedek kovasına yazma yetkisi yok.",
  kova_hata: "Yedek kovası hata verdi.",
  zaten_var: "Bu adla bir dosya kovada zaten var.",
  baglanti: "Kovaya bağlanılamadı.",
  karsilastirma: "Kovadaki dosya gönderilenle aynı çıkmadı.",
  kova_adi: "Kovanın adı geçerli değil.",
  kova_yasak: "Kova bu işleme izin vermiyor.",
};

/** One line for the backup card: "İkinci kopya: 24.11.2026 03:12 · doğrulandı", or why it was not taken. Drive's own backup is never judged by it. */
export function ikinciKopyaMetni(k: IkinciKopya): string {
  const an = k.zaman ? anMetni(k.zaman) : "";
  if (k.durum === "tamam") return `İkinci kopya: ${an ? `${an} · ` : ""}alındı ve boyutu doğrulandı`;
  return `İkinci kopya alınamadı${an ? ` (${an})` : ""}. ${(k.neden && IKINCI_NEDEN[k.neden]) ?? "Neden bilinmiyor."} Drive’daki yedek etkilenmedi.`;
}

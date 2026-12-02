import { hataKoduMu, hataMetni, yedekAdimiMetni } from "../../../cekirdek/hata";
import type { YedekKaydi } from "../../../oturum/yedekTipleri";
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

/** Why a backup failed, in words and with the step it stopped in; a code the page does not know is shown as it is, never as "unknown". */
export function yedekNedeni(kod: string | undefined, adim?: string): string {
  if (!kod) return "Neden kaydedilmemiş.";
  const adimMetni = yedekAdimiMetni(adim);
  if (hataKoduMu(kod)) {
    const metin = hataMetni(kod, { adim: adimMetni, kod });
    return adim && !hataMetni(kod).includes("{adim}") ? `${metin} (${adimMetni})` : metin;
  }
  return hataMetni("yedek_kod_bilinmiyor", { kod, adim: adimMetni });
}

/** Which route wrote a good backup, in words (20-UB-11); null when the record does not say. */
export function yedekYolu(son: YedekKaydi): string | null {
  return son.yol === "oturumlu" ? "iki adımlı gönderim" : son.yol === "tek-parca" ? "tek parça gönderim (yedek yol)" : null;
}

/**
 * For the administrator: one quiet line with the technical detail of a failed or roundabout backup, to copy to support. Names and
 * lengths only, never a value, never a token. A good backup says which route wrote it; one that took the fallback also says where
 * and why the two-step route stopped.
 */
export function yedekAyrintisi(son: YedekKaydi): string | null {
  const parca: string[] = [];
  if (son.durum !== "tamam") {
    if (son.hata) parca.push(`kod: ${son.hata}`);
    if (son.adim) parca.push(`adım: ${son.adim}`);
    if (son.http !== undefined) parca.push(`http: ${son.http}`);
    if (son.oturumAnahtarlari) parca.push(`oturum adresi anahtarları: ${son.oturumAnahtarlari.join(", ")}`);
    if (son.kimlikUzunlugu !== undefined) parca.push(`oturum kimliği uzunluğu: ${son.kimlikUzunlugu}`);
    if (son.oncekiHata) parca.push(`önce: ${son.oncekiAdim ?? "?"}/${son.oncekiHata}`);
  } else {
    const yol = yedekYolu(son);
    if (yol) parca.push(yol);
    const h = son.oturumHatasi;
    if (h) {
      parca.push(`adım: ${h.adim ?? "?"}`, `kod: ${h.kod ?? "?"}`);
      if (h.http !== undefined) parca.push(`http: ${h.http}`);
      if (h.oturumAnahtarlari) parca.push(`oturum adresi anahtarları: ${h.oturumAnahtarlari.join(", ")}`);
      if (h.kimlikUzunlugu !== undefined) parca.push(`oturum kimliği uzunluğu: ${h.kimlikUzunlugu}`);
    }
  }
  return parca.length ? parca.join(" · ") : null;
}

/** The one calm sentence when the fallback wrote the file (the two-step route failed first); null otherwise. */
export function yedekYolUyarisi(son: YedekKaydi): string | null {
  const h = son.durum === "tamam" ? son.oturumHatasi : undefined;
  if (!h) return null;
  return `İki adımlı gönderim çalışmadı (${yedekAdimiMetni(h.adim)} · ${h.kod ?? "kod yok"}); yedek tek parça yolla alındı. 5 MB'ı aşan yedek alınamaz: destek ile paylaşın.`;
}

/** The state of the second backup copy (a bucket in Belgium), drawn only when the feature is on: the relay then names it in the backup record. */
export interface IkinciKopya {
  durum: "tamam" | "alinamadi";
  zaman: string;
  neden?: string;
}
export function ikinciKopyaOku(son: YedekKaydi | null | undefined): IkinciKopya | null {
  const k = son?.ikinciKopya;
  if (!k || (k.durum !== "tamam" && k.durum !== "alinamadi")) return null;
  return { durum: k.durum, zaman: typeof k.zaman === "string" ? k.zaman : "", ...(typeof k.neden === "string" ? { neden: k.neden } : {}) };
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

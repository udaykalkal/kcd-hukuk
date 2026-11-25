import { hataMetni } from "../cekirdek/hata";

/** Read-back of one Drive file. A new petition is a new file named with the kayıt no. */
export interface DriveOkuma {
  klasorde: boolean;
  eslesir: boolean;
  yeni: boolean;
  ad: string;
  kayitNo: string;
  /** True only when an existing file's revision was still the one that was read. */
  revizyonAyni: boolean;
}

export type KlasorYeri = "kcd" | "kcd_disi" | "ayh";

/**
 * What a save attempt actually did. `Kaydedildi.` is returned only for a sheet
 * read-back that matched, or a Drive read-back of a file in a KCD folder.
 */
export type KayitOlgu =
  | { tur: "kapali" }
  | { tur: "dosyaYok" }
  | { tur: "onizleme" }
  | { tur: "cakisma" }
  | { tur: "secildi" }
  | { tur: "klasorRed"; yer: Exclude<KlasorYeri, "kcd"> }
  | { tur: "revizyon" }
  | { tur: "okumaUyusmaz" }
  | { tur: "hucreKlasor" }
  | { tur: "sayfa"; eslesir: boolean }
  | { tur: "drive"; yer: KlasorYeri; okuma: DriveOkuma | null };

/** The page remembers a folder id. It has no Drive read-back, so this is never a save. */
export function ekranKaydi(klasorId: string): KayitOlgu {
  return klasorId.trim() ? { tur: "secildi" } : { tur: "kapali" };
}

/** Why a control that needs a connected, signed-in office is greyed out. One sentence, shown as its title. */
export const YAZMA_YOK_NEDENI = "Değişiklik yapmak için önce büroyu açın ve adınızı seçin.";

export function kayitSatiri(olgu: KayitOlgu): string {
  if (kaydedildi(olgu)) return "Kaydedildi.";
  return `Kaydedilmedi. ${neden(olgu)}`;
}

function kaydedildi(olgu: KayitOlgu): boolean {
  if (olgu.tur === "sayfa") return olgu.eslesir;
  if (olgu.tur === "drive" && olgu.yer === "kcd" && olgu.okuma) return driveKaydi(olgu.okuma);
  return false;
}

function driveKaydi(okuma: DriveOkuma): boolean {
  if (!okuma.klasorde || !okuma.eslesir || !adUygun(okuma)) return false;
  return okuma.yeni || okuma.revizyonAyni;
}

function adUygun(okuma: DriveOkuma): boolean {
  const no = okuma.kayitNo.trim();
  return no.length > 0 && okuma.ad.includes(no);
}

function neden(olgu: KayitOlgu): string {
  switch (olgu.tur) {
    case "kapali":
      return "Kaydetmek için önce büroyu açın ve adınızı seçin.";
    case "dosyaYok":
      return "Dosyaya kaydetmek için bir dosya seçin.";
    case "onizleme":
      return "Bu yalnız bir önizleme.";
    case "cakisma":
      return hataMetni("cakisma");
    case "secildi":
      return "Klasör seçildi ama dosya henüz oluşturulmadı.";
    case "klasorRed":
      return klasorNeden(olgu.yer);
    case "revizyon":
      return "Dosya siz açtıktan sonra değişmiş; yeniden açıp deneyin.";
    case "okumaUyusmaz":
      return "Kaydedilen dosya beklenenle uyuşmadı; yeniden deneyin.";
    case "hucreKlasor":
      return "Klasör bağlantısı belgeyi kaydetmez; dosyayı klasöre kaydedin.";
    case "sayfa":
      return "Kaydedilen dosya beklenenle uyuşmadı; yeniden deneyin.";
    case "drive":
      if (olgu.yer !== "kcd") return klasorNeden(olgu.yer);
      if (!olgu.okuma) return "Klasör seçildi ama dosya henüz oluşturulmadı.";
      return driveNeden(olgu.okuma);
  }
}

function klasorNeden(yer: Exclude<KlasorYeri, "kcd">): string {
  return yer === "ayh" ? "AYH klasörüne yazılmaz." : "Klasör KCD dışında.";
}

function driveNeden(okuma: DriveOkuma): string {
  if (!okuma.klasorde) return "Dosya seçilen klasörde yok.";
  if (!okuma.eslesir) return "Kaydedilen dosya beklenenle uyuşmadı; yeniden deneyin.";
  if (!adUygun(okuma)) return "Dosya adı kayıt no taşımıyor.";
  if (!okuma.yeni && !okuma.revizyonAyni) return "Dosya siz açtıktan sonra değişmiş; yeniden açıp deneyin.";
  return "Kaydedilen dosya beklenenle uyuşmadı; yeniden deneyin.";
}

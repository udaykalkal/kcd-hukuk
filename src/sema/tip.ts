/** Field words the contracts use (docs/sozlesme/genel.md §0, bağlantı uses tamsayi). */

export type Tur =
  | "metin"
  | "para"
  | "tarih"
  | "saat"
  | "tarihSaat"
  | "sayi"
  | "tamsayi"
  | "oran"
  | "secim"
  | "coklu"
  | "evetHayir"
  | "kayitNo"
  | "bag"
  | `bag:${string}`
  | "eposta"
  | "telefon"
  | "ayrinti"
  | "turetilmis"
  | "formul"
  | "damga"
  | "json";

export type Yazar = "ofis" | "program" | "ikisi";

export type Gizlilik = "gelirPara" | "kimlik" | "ad" | "iletisim" | "serbest" | "-";

export type SekmeTuru = "liste" | "defter" | "ayIzgarasi" | "arsiv" | "ayar";

export interface Sutun {
  alan: string;
  baslik: string;
  takma: readonly string[];
  tur: Tur;
  yazar: Yazar;
  gizlilik: Gizlilik;
}

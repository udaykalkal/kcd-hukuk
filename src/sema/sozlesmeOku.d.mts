export interface SozlesmeSatiri {
  kaynak: string;
  sekme: string;
  baslik: string;
  takma?: readonly string[];
  tur?: string;
  yazar?: "ofis" | "program" | "ikisi";
  gizlilik?: "-" | "gelirPara" | "kimlik" | "ad" | "iletisim" | "serbest";
}

export function sozlesmeSatirlari(): SozlesmeSatiri[];
export function anlasilan(satirlar: readonly SozlesmeSatiri[]): {
  sonuc: SozlesmeSatiri[];
  catisma: string[];
};

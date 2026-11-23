/** The eight places in the rail. The hash is only the place name. */
export const YERLER = ["bugun", "dosyalar", "takvim", "belgeler", "asistan", "hukuk", "mali", "ayarlar"] as const;

export type Yer = (typeof YERLER)[number];

export const YER_ADI: Record<Yer, string> = {
  bugun: "Bugün",
  dosyalar: "Dosyalar",
  takvim: "Takvim",
  belgeler: "Belgeler",
  asistan: "Asistan",
  hukuk: "Hukuk",
  mali: "Mali",
  ayarlar: "Ayarlar",
};

export interface KayitAdres {
  tur: "dosya" | "muvekkil";
  no: string;
}

/** A record opened from Dosyalar. The hash place stays `dosyalar`. */
export function belgeOku(hash: string): string | null {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  return p.get("b");
}

export function kayitOku(hash: string): KayitAdres | null {
  const sorgu = hash.split("?")[1] ?? "";
  const p = new URLSearchParams(sorgu);
  const k = p.get("k");
  const m = p.get("m");
  if (k) return { tur: "dosya", no: k };
  if (m) return { tur: "muvekkil", no: m };
  return null;
}

export function yerOku(hash: string): Yer {
  const ad = hash.replace(/^#/, "").split(/[/?]/)[0] ?? "";
  return (YERLER as readonly string[]).includes(ad) ? (ad as Yer) : "bugun";
}

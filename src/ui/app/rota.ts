/** The nine places of the program. The hash is only the place name. */
export const YERLER = ["bugun", "dosyalar", "muvekkiller", "takvim", "belgeler", "asistan", "hukuk", "mali", "ayarlar"] as const;

export type Yer = (typeof YERLER)[number];

export const YER_ADI: Record<Yer, string> = {
  bugun: "Bugün",
  dosyalar: "Dosyalar",
  muvekkiller: "Müvekkiller",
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

/** A record opened from Dosyalar or Müvekkiller: the hash carries k (dosya), m (müvekkil) or b (belge). */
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

/**
 * The place an address names. The client list used to be a tab of Dosyalar, and a client's page is still opened as
 * "#dosyalar?m=M-0001": both belong to Müvekkiller, so old links and bookmarks keep working.
 */
export function yerOku(hash: string): Yer {
  const [yol = "", sorgu = ""] = hash.replace(/^#/, "").split("?");
  const ad = yol.split("/")[0] ?? "";
  if (!(YERLER as readonly string[]).includes(ad)) return "bugun";
  if (ad === "dosyalar") {
    const p = new URLSearchParams(sorgu);
    if (!p.has("k") && (p.has("m") || p.get("sekme") === "Müvekkiller")) return "muvekkiller";
  }
  return ad as Yer;
}

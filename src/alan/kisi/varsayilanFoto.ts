import { baslikNorm } from "../../cekirdek/metin";

/**
 * The built-in portraits of the four people of the office (owner, 26.11.2026: taken once from the firm's own public team page,
 * cropped square, 256x256 JPEG). A person's OWN uploaded photo wins over these; a name with no portrait here shows initials.
 *
 * Matched by the folded letters of the name (case, Turkish letters, dots, spaces and a title such as "Av." do not matter):
 * first by the full name (with or without the second surname), then by first name + the first letter of the surname
 * ("Asena D."). A first name alone never matches, and a value that fits two people is nobody's.
 */
const adres = (dosya: string): string => new URL(`../../assets/avatars/${dosya}`, import.meta.url).href;

interface Varsayilan {
  /** Every written form: first name followed by its surnames, folded. */
  adlar: readonly string[];
  dosya: string;
}

const LISTE: readonly Varsayilan[] = [
  { adlar: ["asena dogan", "asena dogan kalkal"], dosya: "asena-dogan.jpg" },
  { adlar: ["ahmet bayram"], dosya: "ahmet-bayram.jpg" },
  { adlar: ["gokce coskuner", "gokce coskuner bayram"], dosya: "gokce-coskuner.jpg" },
  { adlar: ["selen kolan", "selen kolan imir"], dosya: "selen-kolan.jpg" },
];

const UNVAN = new Set(["av", "avukat", "dr", "prof", "doc", "stj", "stajyer", "uzm", "llm"]);
const sozcukler = (s: string): string[] => baslikNorm(s).toLowerCase().split(" ").filter((w) => w !== "" && !UNVAN.has(w));

/** The asset address of the built-in portrait for a full name, or null. */
export function varsayilanFoto(adSoyad: string): string | null {
  const w = sozcukler(adSoyad);
  if (w.length < 2) return null;
  const tam = w.join(" ");
  const tamlar = LISTE.filter((p) => p.adlar.includes(tam));
  if (tamlar.length === 1) return adres((tamlar[0] as Varsayilan).dosya);
  if (tamlar.length > 1) return null;
  const [ilk, ikinci] = w as [string, string];
  const bas = LISTE.filter((p) => p.adlar.some((a) => {
    const [i, s] = a.split(" ") as [string, string];
    return i === ilk && ikinci.length <= 2 && s.startsWith(ikinci.charAt(0));
  }));
  return bas.length === 1 ? adres((bas[0] as Varsayilan).dosya) : null;
}

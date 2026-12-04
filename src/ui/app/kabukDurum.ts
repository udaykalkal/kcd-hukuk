import { ilkBuro } from "../../alan/buro/sorgular";
import { bekleyenCip, type BekleyenOge } from "../../oturum/bekleyen";
import type { OturumAsamasi } from "../../oturum/oturum";
import type { IkonAd } from "./Ikon";

export interface UstCip {
  metin: string;
  /** Warning tone (amber); false for a neutral, passing state such as reading. */
  uyari: boolean;
  ikon: IkonAd;
}

export interface UstCipGirdisi {
  asama: OturumAsamasi;
  okundu: boolean;
  ilerleme: { okunan: number; toplam: number } | null;
  bekleyen: readonly BekleyenOge[];
  cihaz: string;
  simdi: number;
}

/**
 * The top-bar chips (U16): only something that waits or failed. When the tables were read and nothing waits there is
 * no chip; the quiet state is a dot by the profile in the rail.
 */
export function ustCipler(g: UstCipGirdisi): UstCip[] {
  const cikti: UstCip[] = [];
  const cip = bekleyenCip(g.bekleyen, g.cihaz, g.simdi);
  if (cip) {
    const sorunlu = cip.bant || g.bekleyen.some((o) => o.cihaz === g.cihaz && (o.durum === "cakisma" || o.durum === "reddedildi"));
    cikti.push({ metin: sorunlu ? cip.metin : `${cip.bekleyen} değişiklik yazılmayı bekliyor`, uyari: true, ikon: "cloudOff" });
  }
  if (g.asama === "okunuyor") cikti.push({ metin: `Okunuyor · ${g.ilerleme?.okunan ?? 0} / ${g.ilerleme?.toplam || "—"}`, uyari: false, ikon: "cloudOff" });
  else if (!g.okundu) cikti.push({ metin: g.asama === "ulasilamadi" ? "Büro kayıtlarına ulaşılamadı" : "Bağlı değil", uyari: true, ikon: "cloudOff" });
  return cikti;
}

/** "AY" from "Ayşe Yılmaz": the first letters of up to two words, in Turkish capitals. */
export function baslamaHarfleri(ad: string): string {
  return ad
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k.charAt(0).toLocaleUpperCase("tr"))
    .join("");
}

export interface ProfilGorunumu {
  bas: string;
  ad: string;
  ofis: string;
}

/** The rail profile: initials in the avatar, the person's name, the office below. */
export function profilGorunumu(g: {
  kisa: string;
  ekip: readonly { kisa: string; ad: string; buro: string }[];
  burolar: readonly { kod: string; ad: string }[];
  tercihKisi: string;
}): ProfilGorunumu {
  const kisa = g.kisa || g.tercihKisi;
  if (!kisa) return { bas: "·", ad: "Bu bilgisayar", ofis: "" };
  const kisi = g.ekip.find((e) => e.kisa === kisa);
  const ad = kisi?.ad || kisa;
  // a person can work in two büros: the first one written is theirs
  const ofis = g.burolar.find((b) => b.kod === ilkBuro(kisi?.buro))?.ad ?? "";
  return { bas: (kisi?.ad ? baslamaHarfleri(kisi.ad) : "") || kisa.slice(0, 2).toLocaleUpperCase("tr"), ad, ofis };
}

/** The tooltip of the quiet dot. */
export function okunduMetni(an: Date): string {
  return `Kayıtlar okundu · ${an.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
}

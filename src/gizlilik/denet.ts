import { GUVENLI_SON } from "../sema/yazi";
import { MASKE_TURLERI, maskeMetni, type MaskeSayilari } from "./maske";

/** Quote check, client-letter language, coverage line, and model choice. */

export interface Okunan {
  ad: string;
  kisaltildi?: boolean;
  okunamadi?: boolean;
}

/** The masked counts of a trace line (`… · Maskelenen: IBAN 2, TELEFON 1`), as written by `hazirla`. */
export function maskeSayilari(iz: string): MaskeSayilari {
  const m = /Maskelenen: ([^·]+)/.exec(iz);
  const cikti: MaskeSayilari = {};
  for (const parca of (m?.[1] ?? "").split(",")) {
    const [tur, n] = parca.trim().split(/\s+/);
    if ((MASKE_TURLERI as readonly string[]).includes(tur ?? "") && Number(n) > 0) cikti[tur as keyof MaskeSayilari] = Number(n);
  }
  return cikti;
}

export function kapsamSatiri(girdi: { okunan: readonly Okunan[]; karar?: readonly Okunan[]; secilmeyen: number; gizlenenTutar: number; maskeli?: MaskeSayilari; /** Documents the size limit left out altogether. */ sigmayan?: readonly string[] }): string {
  const okunan = girdi.okunan.filter((b) => !b.okunamadi);
  const kararlar = girdi.karar ?? [];
  const kisaltildi = [...girdi.okunan, ...kararlar].filter((b) => b.kisaltildi).map((b) => b.ad);
  const okunamadi = girdi.okunan.filter((b) => b.okunamadi).map((b) => b.ad);
  const parca = [`Okunan: ${okunan.length} belge${kararlar.length ? `, ${kararlar.length} karar` : ""}${okunan.length + kararlar.length > 0 ? " (siz seçtiniz)" : ""}`, `Seçilmeyen: ${girdi.secilmeyen}`];
  if (kisaltildi.length) parca.push(`Kısaltıldı: ${kisaltildi.join(", ")}`);
  if (okunamadi.length) parca.push(`Okunamadı: ${okunamadi.join(", ")}`);
  if (girdi.sigmayan?.length) parca.push(`Sığmadığı için okunmadı: ${girdi.sigmayan.join(", ")}`);
  if (girdi.gizlenenTutar > 0) parca.push("Belgede Gelir tutarı vardı; gizlendi");
  const maskeli = maskeMetni(girdi.maskeli ?? {});
  if (maskeli) parca.push(`Gönderilmedi (yerine etiket kondu): ${maskeli}`);
  return parca.join(" · ");
}

function katla(metin: string): string {
  return metin
    .normalize("NFC")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .toLocaleLowerCase("tr")
    .replace(/\s+/g, " ")
    .trim();
}

export function alintiDogrula(alinti: string, belgeMetni: string): "dogrulandi" | "dogrulanamadi" {
  const a = katla(alinti);
  if (a.length < 10) return "dogrulanamadi";
  return katla(belgeMetni).includes(a) ? "dogrulandi" : "dogrulanamadi";
}

const KAYIT = /(?:YZ|EM|OZ|BK|[MDEGNT])-\d{4}(?:-[A-Za-z0-9]+)?(?!\d)/g;

const SABIT = ["[DOLDURULACAK", "Onay bekliyor", "Kaydedilmedi", GUVENLI_SON, "kayıt no"];

export function uygulamaDiliVar(metin: string): string[] {
  const bulunan: { i: number; t: string }[] = [];
  for (const m of metin.matchAll(KAYIT)) bulunan.push({ i: m.index ?? 0, t: m[0] });
  for (const s of SABIT) {
    let i = metin.indexOf(s);
    while (i >= 0) {
      bulunan.push({ i, t: s });
      i = metin.indexOf(s, i + s.length);
    }
  }
  const gorulen = new Set<string>();
  const sira: string[] = [];
  for (const b of bulunan.sort((a, c) => a.i - c.i)) {
    if (gorulen.has(b.t)) continue;
    gorulen.add(b.t);
    sira.push(b.t);
  }
  return sira;
}

type Kademe = "quick" | "default" | "complex" | "cevap";
const AGIRLIK: Record<string, number> = {
  "claude-haiku-5-5": 1,
  "claude-sonnet-5-5": 2,
  "claude-fable-5-2": 2,
  "claude-opus-5-5": 3,
};
const IHTIYAC: Record<Kademe, number> = { quick: 1, default: 2, complex: 3, cevap: 3 };

export function modelSecenegi(
  secim: string,
  kademe: Kademe,
  efor: "" | "low" | "medium" | "high",
  calisanKademeler: readonly string[],
): { model?: string; modelTier: string; effort?: string } {
  const bilinen = secim in AGIRLIK;
  const tier = kademe === "cevap" ? "complex" : kademe;
  let sonuc: { model?: string; modelTier: string; effort?: string };
  if (secim === "inherit") {
    sonuc = { modelTier: calisanKademeler.includes("inherit") ? "inherit" : tier };
  } else if (secim === "oto" || !bilinen) {
    sonuc = { modelTier: tier };
  } else {
    const helper = kademe === "quick" || kademe === "default";
    const agir = AGIRLIK[secim] ?? 0;
    const gecer = !helper || agir < IHTIYAC[kademe];
    sonuc = gecer ? { model: secim, modelTier: tier } : { modelTier: tier };
  }
  if (!efor) return sonuc;
  if (kademe === "complex" || (kademe === "cevap" && efor !== "high")) return { ...sonuc, effort: efor };
  return sonuc;
}

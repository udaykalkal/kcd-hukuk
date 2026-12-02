import { ROL_ADAY_EN_COK, ROL_EN_COK, type Rol, type RolAdayi, type RolEfor } from "../../../oturum/asistanModeller";
import { baslikNorm } from "../../../cekirdek/metin";

/** The four levels of a role's default effort, in the words the lawyer's own picker uses. */
export const ROL_EFOR_ADI: Record<RolEfor, string> = { ise_gore: "İşe göre", low: "Hızlı", medium: "Dengeli", high: "Derin" };
export const ROL_EFOR_SIRASI: readonly RolEfor[] = ["ise_gore", "low", "medium", "high"];

/** "Ücretsiz" only when every candidate is marked free; "Ücretli" when none is; else "Karma". */
export function rolUcreti(r: Pick<Rol, "adaylar">): "Ücretsiz" | "Ücretli" | "Karma" {
  const u = r.adaylar.filter((a) => a.ucretli).length;
  return u === 0 ? "Ücretsiz" : u === r.adaylar.length ? "Ücretli" : "Karma";
}

/** A role's id from its name (letters and digits, no accents), made unique among the others. */
export function rolKimligiUret(ad: string, mevcut: readonly Pick<Rol, "id">[]): string {
  const govde = baslikNorm(ad).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "rol";
  const var_ = new Set(mevcut.map((r) => r.id.toLowerCase()));
  if (!var_.has(govde)) return govde;
  for (let n = 2; n < 100; n++) {
    const y = `${govde}-${n}`;
    if (!var_.has(y)) return y;
  }
  return `${govde}-${mevcut.length + 1}`;
}

export const adayAnahtari = (a: Pick<RolAdayi, "saglayici" | "model"> & { anahtar?: string | undefined }): string => `${a.saglayici}|${a.saglayici === "diger" ? (a.anahtar ?? "") : ""}|${a.model}`;

/** A new candidate goes last and starts "Ücretli": the office marks a model free by hand, never the other way. Over the limit or already there: unchanged. */
export function adayEkle(adaylar: readonly RolAdayi[], a: Pick<RolAdayi, "saglayici" | "model"> & { ucretli?: boolean; anahtar?: string | undefined }): RolAdayi[] {
  if (adaylar.length >= ROL_ADAY_EN_COK || adaylar.some((x) => adayAnahtari(x) === adayAnahtari(a))) return [...adaylar];
  return [...adaylar, { saglayici: a.saglayici, model: a.model, ucretli: a.ucretli ?? true, ...(a.saglayici === "diger" && a.anahtar ? { anahtar: a.anahtar } : {}) }];
}

export function adayKaldir(adaylar: readonly RolAdayi[], i: number): RolAdayi[] {
  return adaylar.filter((_, k) => k !== i);
}

/** Moves the candidate at `i` to `hedef` (the order is the order the relay tries them in). */
export function adayTasi(adaylar: readonly RolAdayi[], i: number, hedef: number): RolAdayi[] {
  if (i < 0 || i >= adaylar.length || hedef < 0 || hedef >= adaylar.length || i === hedef) return [...adaylar];
  const y = [...adaylar];
  const [x] = y.splice(i, 1);
  y.splice(hedef, 0, x as RolAdayi);
  return y;
}

export function adayUcretiDegistir(adaylar: readonly RolAdayi[], i: number): RolAdayi[] {
  return adaylar.map((a, k) => (k === i ? { ...a, ucretli: !a.ucretli } : a));
}

/** The role put in its place by id (or at the end when new). Over the limit: unchanged. */
export function rolKoy(roller: readonly Rol[], r: Rol): Rol[] {
  const i = roller.findIndex((x) => x.id === r.id);
  if (i < 0) return roller.length >= ROL_EN_COK ? [...roller] : [...roller, r];
  return roller.map((x, k) => (k === i ? r : x));
}

export const rolSil = (roller: readonly Rol[], id: string): Rol[] => roller.filter((r) => r.id !== id);

/** The roles a person may save: a name, and at least one model. */
export const rolGecerli = (r: Pick<Rol, "ad" | "adaylar">): boolean => r.ad.trim() !== "" && r.adaylar.length > 0;

/**
 * The setting's text. The roles are written as `{ roller }`; the lawyer's picker and the model request still read the old pair
 * (`hizli`, `ayrintili`) until the page sends the role itself, so the roles named "hizli" and "ayrintili" are mirrored there with
 * the office key that lists their first model. `anahtarBul` answers that key's reference, or "" when no office key lists it.
 */
export function ayarMetni(roller: readonly Rol[], anahtarBul: (a: RolAdayi) => string): string {
  const cikti: Record<string, unknown> = { roller: roller.map((r) => ({ id: r.id, ad: r.ad, varsayilanEfor: r.varsayilanEfor, adaylar: r.adaylar.map((a) => ({ saglayici: a.saglayici, model: a.model, ucretli: a.ucretli, ...(a.saglayici === "diger" && a.anahtar ? { anahtar: a.anahtar } : {}) })) })) };
  for (const id of ["hizli", "ayrintili"] as const) {
    const ilk = roller.find((r) => r.id === id)?.adaylar[0];
    const k = ilk ? anahtarBul(ilk) : "";
    if (ilk && k) cikti[id] = { anahtar: k, model: ilk.model };
  }
  return JSON.stringify(cikti);
}

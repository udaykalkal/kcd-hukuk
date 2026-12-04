/**
 * "Belge" pressed anywhere (Ekle, Yeni, a template's "Bununla yaz"): the Asistan of that file (kayıt no "" is the Asistan page)
 * takes the request and asks one thing, "Şablonsuz" or "Şablonla". What the paper is, the lawyer says in the box.
 */
export interface BelgeIstegi {
  dosyaNo: string;
  /** The template is already chosen ("Bununla yaz"): nothing is asked. */
  sablonId?: string;
}

let bekleyen: BelgeIstegi | null = null;
const dinleyenler = new Set<() => void>();

export function belgeIste(i: BelgeIstegi): void {
  bekleyen = i;
  dinleyenler.forEach((f) => f());
}
export const bekleyenBelge = (dosyaNo: string): BelgeIstegi | null => (bekleyen && bekleyen.dosyaNo === dosyaNo ? bekleyen : null);
export function belgeIstegiAl(dosyaNo: string): BelgeIstegi | null {
  const i = bekleyenBelge(dosyaNo);
  if (i) bekleyen = null;
  return i;
}
export function belgeIstegiDinle(f: () => void): () => void {
  dinleyenler.add(f);
  return () => { dinleyenler.delete(f); };
}

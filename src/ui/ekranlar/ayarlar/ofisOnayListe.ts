import { eksikRakamlar, onayKalemleri, onaylandiMi, type OnayHaritasi } from "../../../servis/ofisOnay";
import { eskiOnayNedeni } from "../../../servis/hesapSonuc";

/**
 * What a bulk approval would do with each id, for the list a person reads BEFORE the one confirmation. It mirrors the command's own
 * check (`ofisOnayTopluDenetle`, which the command runs again at the moment of writing; the command's answer is the one that counts).
 * The screen holds this copy because `ui/` may not import that file (layer rule; request R-UB2-1 asks for a `sorgu*` re-export of
 * it); the changed-calculator reason is the core's own (`eskiOnayNedeni`, through the door `servis/hesapSonuc`).
 */
export interface OnayOnizleme {
  id: string;
  ad: string;
  durum: "onaylanabilir" | "zaten" | "bekliyor";
  neden?: string;
}

export function ofisOnayOnizleme(idler: readonly string[], harita: OnayHaritasi, tabloVar: (tablo: string) => boolean, tabloAdi: (tablo: string) => string): OnayOnizleme[] {
  const kalemler = onayKalemleri();
  const kalem = (id: string) => kalemler.find((x) => x.id === id);
  const kendiBasina = (id: string): boolean => {
    const k = kalem(id);
    return !!k && !onaylandiMi(harita, id) && eksikRakamlar(k, tabloVar).length === 0;
  };
  const goruldu = new Set<string>();
  return idler.map((id): OnayOnizleme => {
    const k = kalem(id);
    if (!k) return { id, ad: id, durum: "bekliyor", neden: "Böyle bir hesap yok." };
    if (goruldu.has(id)) return { id, ad: k.ad, durum: "bekliyor", neden: "Aynı hesap iki kez istendi." };
    goruldu.add(id);
    if (onaylandiMi(harita, id)) return { id, ad: k.ad, durum: "zaten" };
    const onaysiz = (k.parcalar ?? []).filter((p) => !onaylandiMi(harita, p) && !(idler.includes(p) && kendiBasina(p)));
    if (onaysiz.length > 0) return { id, ad: k.ad, durum: "bekliyor", neden: `Önce şu hesapları onaylayın: ${onaysiz.map((p) => kalem(p)?.ad ?? p).join(", ")}.` };
    const eksik = eksikRakamlar(k, tabloVar);
    if (eksik.length > 0) return { id, ad: k.ad, durum: "bekliyor", neden: `Önce Resmî tablolar'a rakamı girin: ${eksik.map(tabloAdi).join(", ")}.` };
    return { id, ad: k.ad, durum: "onaylanabilir", ...(eskiOnayNedeni(harita, id) ? { neden: eskiOnayNedeni(harita, id) as string } : {}) };
  });
}

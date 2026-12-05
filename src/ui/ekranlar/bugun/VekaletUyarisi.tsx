import { vekaletUyarilari } from "../../../alan/muvekkil/sorguVekalet";
import { muvekkilSatirlari } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { useOturum, useSorgu } from "../../kancalar";

/** Powers of attorney that end within 30 days or have ended, at the top of Bugün. Draws nothing when there are none. */
export function useVekaletUyarilari(bugun: string): { muvekkil: string; sonGun: string; kalan: number; ad: string }[] {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const liste = vekaletUyarilari(o.magaza?.baglanti?.ayarlar ?? {}, bugun);
  const adlar = new Map(muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).map((m) => [m.kayit ?? "", m.ad ?? ""]));
  return liste.map((u) => ({ ...u, ad: adlar.get(u.muvekkil) || u.muvekkil }));
}

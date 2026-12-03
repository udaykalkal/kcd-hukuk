import { vekaletUyarilari } from "../../../alan/muvekkil/sorguVekalet";
import { muvekkilSatirlari } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { gunMetni } from "../../../cekirdek/tarih";
import { useOturum, useSorgu } from "../../kancalar";

/** Powers of attorney that end within 30 days or have ended, at the top of Bugün. Draws nothing when there are none. */
export function useVekaletUyarilari(bugun: string): { muvekkil: string; sonGun: string; kalan: number; ad: string }[] {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const liste = vekaletUyarilari(o.magaza?.baglanti?.ayarlar ?? {}, bugun);
  const adlar = new Map(muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).map((m) => [m.kayit ?? "", m.ad ?? ""]));
  return liste.map((u) => ({ ...u, ad: adlar.get(u.muvekkil) || u.muvekkil }));
}

export function VekaletUyarisi({ bugun }: { bugun: string }) {
  const liste = useVekaletUyarilari(bugun);
  if (liste.length === 0) return null;
  return (
    <ul className="set-list card vekalet-uyari" aria-label="Süresi dolan vekaletnameler">
      {liste.map((u) => (
        <li key={`${u.muvekkil}-${u.sonGun}`} className="set-row">
          <a className="set-n" href={`#dosyalar?m=${encodeURIComponent(u.muvekkil)}&s=vekaletname`}>Vekaletname · {u.ad}</a>
          <span className={u.kalan < 0 ? "set-status bad" : "set-status"}>{u.kalan < 0 ? "süresi doldu" : `${u.kalan} gün kaldı`} · {gunMetni(u.sonGun)}</span>
        </li>
      ))}
    </ul>
  );
}

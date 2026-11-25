import type { CSSProperties } from "react";
import { gunMetni } from "../../../alan/takvim/sorgular";
import { TUR_ADI, type TakvimOgesi } from "../../../alan/takvim/sorgular";

/** "3 Aralık" for a day of a view: the year is in the heading, not in every entry. */
const gunKisa = (iso: string): string => gunMetni(iso).replace(/\s\d{4}$/, "");

/** What a screen reader says for one entry: "Duruşma, 3 Aralık 14:00, Konya 2. Asliye Ticaret Mahkemesi, D-0123", then what is wrong with it. */
export function ogeEtiketi(o: TakvimOgesi, uyarilar: readonly string[] = []): string {
  const son = o.durum === "gecmis_sonucsuz" ? "sonucu girilmedi" : o.durum === "gecikmis" ? "gecikmiş" : o.durum === "yapildi" ? "yapıldı" : "";
  return [TUR_ADI[o.tur], `${gunKisa(o.gun)}${o.saat ? ` ${o.saat}` : ""}`, o.baslik, o.dosyaNo, son, ...uyarilar].filter((x) => x !== "").join(", ");
}

/** The short line of a month cell: "09:30 Konya 2. ATM" or "Süre: istinaf". */
export function ogeKisaMetin(o: TakvimOgesi): string {
  return o.saat ? `${o.saat} ${o.baslik}` : o.tur === "durusma" ? o.baslik : `${TUR_ADI[o.tur]}: ${o.baslik}`;
}

/** An entry is a button: it opens the window of its record. A warning mark shows a clash or a hearing waiting for its result. */
export function OgeDugmesi({ oge, uyarilar = [], onAc, sinif = "", stil, ikinci = true, kisa = false }: { oge: TakvimOgesi; uyarilar?: readonly string[]; onAc: (o: TakvimOgesi) => void; sinif?: string; stil?: CSSProperties; ikinci?: boolean; kisa?: boolean }) {
  const sonucsuz = oge.durum === "gecmis_sonucsuz";
  const ipucu = [...uyarilar, sonucsuz ? "Sonucu girilmedi" : "", oge.durum === "gecikmis" ? "Gecikmiş" : ""].filter((x) => x !== "").join("\n");
  return (
    <button
      type="button"
      className={`tkv-oge tkv-t-${oge.tur} tkv-d-${oge.durum}${uyarilar.length > 0 ? " tkv-cakisma" : ""}${sinif ? ` ${sinif}` : ""}`}
      style={stil}
      aria-label={ogeEtiketi(oge, uyarilar)}
      title={ipucu || undefined}
      onClick={() => onAc(oge)}
    >
      {kisa ? (
        <>
          {oge.durum === "yapildi" ? <span className="tkv-tik" aria-hidden="true">✓</span> : null}
          <span className="tkv-oge-k">{ogeKisaMetin(oge)}</span>
        </>
      ) : (
        <>
          <span className="tkv-oge-ust">
            {oge.saat ? <span className="tkv-saat num">{oge.saat}</span> : <span className="tkv-tur">{TUR_ADI[oge.tur]}</span>}
            {oge.durum === "yapildi" ? <span className="tkv-tik" aria-hidden="true">✓</span> : null}
            {uyarilar.length > 0 ? <span className="tkv-uyari" aria-hidden="true">!</span> : null}
            {sonucsuz ? <span className="tkv-nokta-uyari" aria-hidden="true" /> : null}
          </span>
          <span className="tkv-oge-b">{oge.baslik}</span>
          {ikinci && oge.altBaslik ? <span className="tkv-oge-a">{oge.altBaslik}</span> : null}
        </>
      )}
      {kisa && uyarilar.length > 0 ? <span className="tkv-uyari" aria-hidden="true">!</span> : null}
      {kisa && sonucsuz ? <span className="tkv-nokta-uyari" aria-hidden="true" /> : null}
    </button>
  );
}

import type { CSSProperties } from "react";
import { gunMetni, ogeDurumMetni, ogeIpucu, ogeSatirlari, TUR_ADI, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { Kapsul, ListeSatiri, type ListeTon } from "../../ds";
import { SatirBuroIsareti } from "../ortak/Buro";

/** "3 Aralık" for a day of a view: the year is in the heading, not in every entry. */
const gunKisa = (iso: string): string => gunMetni(iso).replace(/\s\d{4}$/, "");

/**
 * What a screen reader says for one entry: its kind (the colour edge says it to the eye), the day, then the two lines it shows,
 * the dosya number and what is wrong or done, then the warnings: "Duruşma, 3 Aralık 14:00 Konya 2. Asliye Ticaret, Taş Kasap – Akkuş, D-0123".
 */
export function ogeEtiketi(o: TakvimOgesi, uyarilar: readonly string[] = []): string {
  const { ust, alt } = ogeSatirlari(o);
  const durum = o.durum === "acik" ? "" : ogeDurumMetni(o);
  const bas = o.saat ? [`${gunKisa(o.gun)} ${ust}`] : [gunKisa(o.gun), ust];
  return [TUR_ADI[o.tur], ...bas, alt, o.dosyaNo, durum, ...uyarilar].filter((x, i, hepsi) => x !== "" && hepsi.indexOf(x) === i).join(", ");
}

/** The short line of a month cell: "09:30 Konya 2. Asliye Ticaret" or "Süre: istinaf". */
export function ogeKisaMetin(o: TakvimOgesi): string {
  const { ust } = ogeSatirlari(o);
  return o.saat || o.kayitTur === "durusma" ? ust : `${TUR_ADI[o.tur]}: ${ust}`;
}

/**
 * An entry is a button: it opens the window of its record. The kind colour is its left edge; two lines say what it is (hour and
 * court, then the parties) and the pointer's rest shows esas, sorumlu and the state. A warning mark shows a clash or a hearing
 * waiting for its result.
 */
export function OgeDugmesi({ oge, uyarilar = [], onAc, sinif = "", stil, ikinci = true, kisa = false }: { oge: TakvimOgesi; uyarilar?: readonly string[]; onAc: (o: TakvimOgesi) => void; sinif?: string; stil?: CSSProperties; ikinci?: boolean; kisa?: boolean }) {
  const sonucsuz = oge.durum === "gecmis_sonucsuz";
  const { ust, alt } = ogeSatirlari(oge);
  return (
    <button
      type="button"
      className={`tkv-oge tkv-t-${oge.tur} tkv-d-${oge.durum}${uyarilar.length > 0 ? " tkv-cakisma" : ""}${sinif ? ` ${sinif}` : ""}`}
      style={stil}
      aria-label={ogeEtiketi(oge, uyarilar)}
      title={ogeIpucu(oge, uyarilar)}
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
            {oge.durum === "yapildi" ? <span className="tkv-tik" aria-hidden="true">✓</span> : null}
            <span className="tkv-oge-b">{oge.saat && ust.startsWith(oge.saat) ? <><span className="tkv-oge-saat num">{oge.saat}</span><span className="tkv-oge-ad">{ust.slice(oge.saat.length)}</span></> : ust}</span>
            {uyarilar.length > 0 ? <span className="tkv-uyari" aria-hidden="true">!</span> : sonucsuz ? <span className="tkv-nokta-uyari" aria-hidden="true" /> : null}
          </span>
          {" "}
          {ikinci ? <span className="tkv-oge-a">{alt}</span> : null}
        </>
      )}
      {kisa && uyarilar.length > 0 ? <span className="tkv-uyari" aria-hidden="true">!</span> : null}
      {kisa && uyarilar.length === 0 && sonucsuz ? <span className="tkv-nokta-uyari" aria-hidden="true" /> : null}
    </button>
  );
}

/** "10:30 · İst. 3. Asliye": the hour, a dot, then the short court or the title. */
export function ogeBasligi(o: TakvimOgesi): string {
  const { ust } = ogeSatirlari(o);
  return o.saat && ust.startsWith(o.saat) ? `${o.saat} · ${ust.slice(o.saat.length).trim()}` : ust;
}

/** The capsule of an entry that is not plainly open: a hearing waiting for its result, a finished one, a late one; a clash. */
const DURUM_TONU: Partial<Record<TakvimOgesi["durum"], ListeTon>> = { gecmis_sonucsuz: "kum", yapildi: "yaprak", gecikmis: "kiremit" };

/** One entry as a row of the one list (day pop-up, the chosen day of the month on a phone, the clash window). */
export function OgeSatiri({ oge, uyarilar = [], onAc }: { oge: TakvimOgesi; uyarilar?: readonly string[]; onAc: (o: TakvimOgesi) => void }) {
  const ton = DURUM_TONU[oge.durum];
  const { alt } = ogeSatirlari(oge);
  return (
    <ListeSatiri
      ton={oge.tur}
      baslik={ogeBasligi(oge)}
      alt={alt}
      sag={<><SatirBuroIsareti dosya={oge.dosyaNo} />{ton ? <Kapsul ton={ton}>{ogeDurumMetni(oge)}</Kapsul> : uyarilar.length > 0 ? <Kapsul ton="kiremit">Çakışma</Kapsul> : null}</>}
      onClick={() => onAc(oge)}
      etiket={ogeEtiketi(oge, uyarilar)}
    />
  );
}

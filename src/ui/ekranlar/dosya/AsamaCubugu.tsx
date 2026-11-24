import { baslikNorm } from "../../../cekirdek/metin";
import { Ikon } from "../../app/Ikon";

/**
 * The stage line of a dosya: earlier stages ticked, the current one filled and named, later ones hollow. With no stage
 * recorded (or one this kind of dosya does not list) the line is muted and says so. The stage itself is changed
 * elsewhere; this only shows it.
 */
export function AsamaCubugu({ adimlar, asama }: { adimlar: readonly string[]; asama: string }) {
  const sira = adimlar.findIndex((ad) => baslikNorm(ad) === baslikNorm(asama));
  const bos = asama.trim() === "";
  return (
    <div className={bos ? "dy-asama dy-asama-bos" : "dy-asama"}>
      <ol className="dy-adimlar" aria-label={bos ? "Aşama girilmemiş" : `Aşama: ${asama}`}>
        {adimlar.map((ad, i) => (
          <li key={ad} className={sira < 0 ? "dy-adim" : i < sira ? "dy-adim dy-bitti" : i === sira ? "dy-adim dy-simdi" : "dy-adim"} aria-current={i === sira ? "step" : undefined}>
            <span className="dy-isaret">{i < sira ? <Ikon ad="check" sm /> : null}</span>
            <span className="dy-ad">{ad}</span>
          </li>
        ))}
      </ol>
      {bos ? <span className="dy-asama-not small">Aşama girilmemiş</span> : sira < 0 ? <span className="dy-asama-not small">Aşama: {asama}</span> : null}
    </div>
  );
}

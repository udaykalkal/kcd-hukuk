import { Ikon } from "../../app/Ikon";

/**
 * The stepper of a dosya: the steps before the current one are ticked, the current one is filled and named, the later ones
 * are plain. The stage shown is mapped by `gercekAsama`. A step the lawyer may set (`secilir`) is a button that asks
 * before it writes (plan D5). With no known stage every step is plain and a short note says so.
 */
export function AsamaCubugu({ adimlar, gecerli, girilmis, kapanis, secilir, onSec }: { /** Set for a closed file: what to say of it. */ kapanis?: string; secilir?: readonly string[]; onSec?: (adim: string) => void; adimlar: readonly string[]; gecerli: string; /** The sheet holds some stage text, even if no step can be read from it. */ girilmis: boolean }) {
  const sira = adimlar.indexOf(gecerli);
  const bilinmiyor = sira < 0;
  const not = kapanis ?? (girilmis ? "Aşama belli değil" : "Aşama girilmemiş");
  return (
    <div className={bilinmiyor ? "dy-asama dy-asama-bos" : "dy-asama"}>
      <ol className="dy-adimlar" aria-label={bilinmiyor ? not : `Aşama: ${gecerli}`}>
        {adimlar.map((ad, i) => (
          <li key={ad} className={bilinmiyor ? "dy-adim" : i < sira ? "dy-adim dy-bitti" : i === sira ? "dy-adim dy-simdi" : "dy-adim"} aria-current={i === sira ? "step" : undefined}>
            <span className="dy-nokta">{i < sira ? <Ikon ad="check" sm /> : null}</span>
            {onSec && i !== sira && secilir?.includes(ad) ? (
              <button type="button" className="btn link dy-ad dy-ad-sec" title={`Aşamayı “${ad}” yap`} onClick={() => onSec(ad)}>{ad}</button>
            ) : (
              <span className="dy-ad">{ad}</span>
            )}
          </li>
        ))}
      </ol>
      {bilinmiyor || kapanis ? <span className="dy-asama-not small">{not}</span> : null}
    </div>
  );
}

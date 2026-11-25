import { Ikon } from "../../app/Ikon";

/**
 * The stepper of a dosya: the steps before the current one are ticked, the current one is filled and named, the later ones
 * are plain. It only shows the stage (mapped from the sheet by `gercekAsama`); the stage is moved by events, never by a
 * click here, so a step is no button. With no known stage every step is plain and a short note says so.
 */
export function AsamaCubugu({ adimlar, gecerli, girilmis }: { adimlar: readonly string[]; gecerli: string; /** The sheet holds some stage text, even if no step can be read from it. */ girilmis: boolean }) {
  const sira = adimlar.indexOf(gecerli);
  const bilinmiyor = sira < 0;
  const not = girilmis ? "Aşama belli değil" : "Aşama girilmemiş";
  return (
    <div className={bilinmiyor ? "dy-asama dy-asama-bos" : "dy-asama"}>
      <ol className="dy-adimlar" aria-label={bilinmiyor ? not : `Aşama: ${gecerli}`}>
        {adimlar.map((ad, i) => (
          <li key={ad} className={bilinmiyor ? "dy-adim" : i < sira ? "dy-adim dy-bitti" : i === sira ? "dy-adim dy-simdi" : "dy-adim"} aria-current={i === sira ? "step" : undefined}>
            <span className="dy-nokta">{i < sira ? <Ikon ad="check" sm /> : null}</span>
            <span className="dy-ad">{ad}</span>
          </li>
        ))}
      </ol>
      {bilinmiyor ? <span className="dy-asama-not small">{not}</span> : null}
    </div>
  );
}

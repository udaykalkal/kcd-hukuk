import { useId } from "react";

/**
 * The one on/off setting: Apple's switch. The words at the left (and a quieter line under them when `aciklama` is given),
 * the switch at the right. It is a real check box with role "switch", so the label, the keyboard and a screen reader work.
 * A choice among many (a list's rows, a filter's options) is a plain check box, not this.
 */
export function Anahtar({ etiket, acik, onDegis, aciklama, devre = false, yalniz = false }: { etiket: string; acik: boolean; onDegis: (acik: boolean) => void; aciklama?: string; devre?: boolean; /** Only the switch is drawn; its name stays for a screen reader (a settings line that already shows the words). */ yalniz?: boolean }) {
  const kimlik = useId();
  const aciklamaKimligi = `${kimlik}-acik`;
  return (
    <label className={`anahtar${devre ? " devre" : ""}${yalniz ? " yalniz" : ""}`} htmlFor={kimlik}>
      <span className="metin">
        <span>{etiket}</span>
        {aciklama ? <span id={aciklamaKimligi} className="acik">{aciklama}</span> : null}
      </span>
      <input id={kimlik} type="checkbox" role="switch" checked={acik} disabled={devre} {...(aciklama ? { "aria-describedby": aciklamaKimligi } : {})} onChange={(e) => onDegis(e.target.checked)} />
    </label>
  );
}

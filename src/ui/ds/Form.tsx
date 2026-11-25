import type { ReactNode } from "react";

/**
 * An inset-grouped form (docs/devir/APPLE-ORNEKLER.md, System Settings): one white card, each field a row with its label at
 * the left and its control at the right on a computer, stacked on a phone. A row's quiet hint sits under its control.
 * Hukuk › Süre hesabı and the calculators draw their inputs through these parts.
 */
export function FormKarti({ baslik, etiket, children }: { baslik?: ReactNode; etiket?: string; children: ReactNode }) {
  return (
    <section className="lk fk" aria-label={etiket}>
      {baslik ? (
        <header className="lk-h">
          <h3 className="lk-t">{baslik}</h3>
        </header>
      ) : null}
      <div className="fk-g">{children}</div>
    </section>
  );
}

/** One row. `htmlFor` names the control the label belongs to; without it (a switch, a group) the children carry their own words. */
export function FormSatiri({ etiket, htmlFor, not, children }: { etiket?: string; htmlFor?: string; /** Quiet hint under the control. */ not?: string | undefined; children: ReactNode }) {
  return (
    <div className={etiket ? "fk-s" : "fk-s fk-tam"}>
      {etiket ? <label className="fk-e" htmlFor={htmlFor}>{etiket}</label> : null}
      <div className="fk-c">
        {children}
        {not ? <span className="fk-n">{not}</span> : null}
      </div>
    </div>
  );
}

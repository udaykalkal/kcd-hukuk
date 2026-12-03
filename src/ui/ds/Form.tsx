import type { ReactNode } from "react";

/**
 * An inset-grouped form: one white card, each field a row with its label at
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
export function FormSatiri({ etiket, htmlFor, not, etiketEk, etiketAlt, children }: { etiket?: string; htmlFor?: string; /** One quiet line under the label (a source, a period), at the label column's left. */ etiketAlt?: string | undefined; /** Quiet hint under the control. */ not?: string | undefined; /** A small tag beside the label ("Dosyadan"). */ etiketEk?: ReactNode; children: ReactNode }) {
  return (
    <div className={etiket ? "fk-s" : "fk-s fk-tam"}>
      {etiket ? (etiketEk || etiketAlt ? <span className="fk-e fk-e-sar"><label htmlFor={htmlFor}>{etiket}</label>{etiketEk}{etiketAlt ? <span className="fk-e-alt">{etiketAlt}</span> : null}</span> : <label className="fk-e" htmlFor={htmlFor}>{etiket}</label>) : null}
      <div className="fk-c">
        {children}
        {not ? <span className="fk-n">{not}</span> : null}
      </div>
    </div>
  );
}

/**
 * The one form grid of the product (release 2.21): a label column and ONE control column, both with a single left edge, the
 * controls on one right edge, helper text left-aligned under the control in one quiet line. A switch row ends on the same
 * right edge as a field row. Under 600 px the label stands above its control. Put `FormAlani` rows inside; a window's form, a
 * calculator and a settings card all use it, and `araclar/yolculuk.mjs` measures the edges (`kenarOlc`).
 * `FormKarti` and `FormSatiri` are the same grid inside a white card.
 */
export function FormIzgara({ children, etiket, sinif }: { children: ReactNode; etiket?: string; sinif?: string | undefined }) {
  return (
    <div className={`form-izgara${sinif ? ` ${sinif}` : ""}`} role="group" {...(etiket ? { "aria-label": etiket } : {})}>
      {children}
    </div>
  );
}

/**
 * One row of the grid. `etiket` stands at the control's first baseline; `htmlFor` names the control. `yardim` is the one quiet
 * helper line under the control. `etiketsiz` lets the control use both columns (a switch with its own words).
 */
export function FormAlani({ etiket, htmlFor, yardim, etiketsiz = false, children }: { etiket?: string; htmlFor?: string; yardim?: string | undefined; etiketsiz?: boolean; children: ReactNode }) {
  return (
    <div className={`form-alani${etiket && !etiketsiz ? "" : " form-alani-tam"}`}>
      {etiket && !etiketsiz ? <label className="form-etiket" htmlFor={htmlFor}>{etiket}</label> : null}
      <div className="form-denetim">
        {children}
        {yardim ? <span className="form-yardim">{yardim}</span> : null}
      </div>
    </div>
  );
}

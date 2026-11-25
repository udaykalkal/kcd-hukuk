import type { ReactNode } from "react";

/**
 * One section of a record page (docs/devir/APPLE-ORNEKLER.md §2, an inset-grouped card): a white card with its title in the
 * card's own header, the section's buttons at the right of the title, then the body. A list inside is `<ul className="lk-l">`
 * of `ListeSatiri` rows; text sits in the body as it is. An empty section is one grey line (`BolumBos`), never a bare title.
 */
export function Bolum({ baslik, eylemler, etiket, children }: { baslik: ReactNode; /** The section's buttons, drawn right of the title. */ eylemler?: ReactNode; etiket?: string; children: ReactNode }) {
  return (
    <section className="lk bl" aria-label={etiket}>
      <header className="lk-h">
        <h3 className="lk-t">{baslik}</h3>
        {eylemler ? <span className="bl-e">{eylemler}</span> : null}
      </header>
      <div className="bl-g">{children}</div>
    </section>
  );
}

/** The one grey line of an empty section. */
export function BolumBos({ children }: { children: ReactNode }) {
  return <p className="bl-bos">{children}</p>;
}

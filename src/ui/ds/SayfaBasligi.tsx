import type { ReactNode } from "react";

/**
 * The head of every page: a small grey line above (`ustSatir`: "7 açık dosya"), the page title below it (30 px, bold, tight) and
 * the page's actions on the same line at the right. One title per page: the top bar does not repeat it. `ustSatir` is
 * optional and one line; `eylemler` holds at most one filled button.
 */
export function SayfaBasligi({ baslik, ustSatir, eylemler, sinif }: { baslik: string; ustSatir?: ReactNode; eylemler?: ReactNode; sinif?: string | undefined }) {
  return (
    <header className={`sayfa-basligi${sinif ? ` ${sinif}` : ""}`}>
      <div className="sayfa-basligi-metin">
        {ustSatir ? <p className="sayfa-basligi-ust">{ustSatir}</p> : null}
        <h1>{baslik}</h1>
      </div>
      {eylemler ? <div className="sayfa-basligi-eylem">{eylemler}</div> : null}
    </header>
  );
}

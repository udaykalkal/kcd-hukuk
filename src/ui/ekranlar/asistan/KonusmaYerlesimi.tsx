import type { ReactNode } from "react";
import type { BilgisayardanEk } from "./BilgisayardanEk";

/**
 * Where the pieces of the Asistan sit. In a file (side panel, document window) the conversation fills the height and the composer
 * is at the bottom; on the Asistan page the first screen is a greeting with the composer under it, and the composer drops to the
 * bottom once there are messages. Files dragged over any of it are taken by `ek`.
 */
export function KonusmaYerlesimi({ dosyali, basladi, ek, besteci, konusma, secimler, emsal, karsilama, son, ust }: {
  /** The page header of an open conversation of the Asistan page: "‹ Asistan" on the left, "Yeni konuşma" on the right. */
  ust?: ReactNode;
  /** The greeting of the page's first screen (mark, hello, one grey line). */
  karsilama?: ReactNode;
  /** "Son konuşmalar" under the box of the first screen. */
  son?: ReactNode;
  dosyali: boolean;
  basladi: boolean;
  ek: BilgisayardanEk;
  besteci: ReactNode;
  konusma: ReactNode;
  secimler: ReactNode;
  /** The precedent steps, drawn beside the conversation (a strip under it in a narrow panel). */
  emsal: ReactNode;
  /** The three suggestions of an empty conversation. */
}) {
  if (dosyali) {
    const govde = (
      <>
        <div className="ag-kok ag-sade" {...ek.birakma}>
          {ek.ortu}
          <div className="as-msgs ag-msgs">
            {basladi ? <div className="card-b">{konusma}</div> : <div className="ag-selam">{karsilama}</div>}
          </div>
          <div className="ag-yazim">{besteci}</div>
        </div>
        {secimler}
      </>
    );
    return emsal ? (
      <div className="ag-kok ag-emsal-ikili">
        <div className="ag-emsal-konusma">{govde}</div>
        <div className="ag-emsal-serit" role="region" aria-label="Emsal araması">{emsal}</div>
      </div>
    ) : govde;
  }
  return (
    <>
      <div className="pane grow as-main" {...ek.birakma}>
        {ek.ortu}
        {basladi && ust ? <div className="as-ust">{ust}</div> : null}
        <div className="as-msgs">
          {!basladi ? (
            <div className="as3-hello as-start">
              {karsilama}
              <div className="as-comp">{besteci}</div>
              {son}
            </div>
          ) : (
            <div className="card-b">{konusma}</div>
          )}
        </div>
        {basladi ? <div className="as-comp">{besteci}</div> : null}
      </div>
      {secimler}
    </>
  );
}

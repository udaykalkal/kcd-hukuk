import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import type { BilgisayardanEk } from "./BilgisayardanEk";

/**
 * A new message brings the lawyer's last question to the top of the conversation, so the answer under it is read from its
 * beginning (a narrow side panel used to leave it below the fold). Only on a new message: opening or scrolling is left alone.
 * Parts of an answer drawn a moment later (a proposal, a check) are followed for a short while, until the lawyer scrolls himself.
 */
function useSonSoruyaKay() {
  const ref = useRef<HTMLDivElement>(null);
  const onceki = useRef<number | null>(null);
  const birak = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    const kutu = ref.current;
    if (!kutu) return;
    const adet = kutu.querySelectorAll(".as2-mesaj").length;
    const yeni = onceki.current !== null && adet > onceki.current;
    onceki.current = adet;
    if (!yeni) return;
    const soru = [...kutu.querySelectorAll(".as2-ben")].at(-1);
    if (!soru) return;
    birak.current();
    const kay = () => { kutu.scrollTop += soru.getBoundingClientRect().top - kutu.getBoundingClientRect().top - 8; };
    kay();
    const icerik = kutu.firstElementChild;
    if (!icerik || typeof ResizeObserver !== "function") return;
    const izle = new ResizeObserver(kay);
    const sure = setTimeout(() => birak.current(), 1500);
    const elle = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    birak.current = () => {
      izle.disconnect();
      clearTimeout(sure);
      for (const o of elle) kutu.removeEventListener(o, birak.current);
      birak.current = () => undefined;
    };
    for (const o of elle) kutu.addEventListener(o, birak.current, { passive: true });
    izle.observe(icerik);
  });
  useEffect(() => () => birak.current(), []);
  return ref;
}

/**
 * Where the pieces of the Asistan sit. In a file (side panel, document window) the conversation fills the height and the composer
 * is at the bottom; on the Asistan page the first screen is a greeting with the composer under it, and the composer drops to the
 * bottom once there are messages. Files dragged over any of it are taken by `ek`.
 */
export function KonusmaYerlesimi({ dosyali, basladi, ek, besteci, konusma, secimler, emsal, karsilama, son, ust, baslangic }: {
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
  /** The precedent steps, drawn beside the conversation (a strip under it in a narrow panel; in its place on the page). */
  emsal: ReactNode;
  /** The calm starts of an empty conversation; null once there is anything of the lawyer's. */
  baslangic?: ReactNode;
}) {
  const akis = useSonSoruyaKay();
  if (dosyali) {
    const govde = (
      <>
        <div className="ag-kok ag-sade" {...ek.birakma}>
          {ek.ortu}
          <div className="as-msgs ag-msgs" ref={akis}>
            {basladi ? <div className="card-b">{konusma}</div> : <div className="ag-selam"><div>{karsilama}{baslangic}</div></div>}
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
  // on the page (a paper open beside it) the search takes the conversation's place until "Konuşmaya dön"
  if (emsal) {
    return (
      <>
        <div className="pane grow as-main" {...ek.birakma}>
          {ek.ortu}
          <div className="as-msgs" role="region" aria-label="Emsal araması">{emsal}</div>
          <div className="as-comp">{besteci}</div>
        </div>
        {secimler}
      </>
    );
  }
  return (
    <>
      <div className="pane grow as-main" {...ek.birakma}>
        {ek.ortu}
        {basladi && ust ? <div className="as-ust">{ust}</div> : null}
        <div className="as-msgs" ref={akis}>
          {!basladi ? (
            <div className="as3-hello as-start">
              {karsilama}
              <div className="as-comp">{besteci}{baslangic}</div>
              {son}
            </div>
          ) : (
            <div className="card-b">{konusma}</div>
          )}
        </div>
        {basladi ? <div className="as-comp">{baslangic}{besteci}</div> : null}
      </div>
      {secimler}
    </>
  );
}

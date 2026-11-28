import { useCallback, useEffect, useState } from "react";
import { useKagitKaldir } from "../ortak/KagitYazdir";
import { createPortal } from "react-dom";
import { bugun, gunMetni } from "../../../cekirdek/tarih";

/** The short list of what was typed: each label of the form next to its value, read from the form the button sits beside. */
export function girdileriOku(kok: Element | null): { ad: string; deger: string }[] {
  if (!kok) return [];
  const cikti: { ad: string; deger: string }[] = [];
  for (const et of Array.from(kok.querySelectorAll<HTMLLabelElement>("label[for]"))) {
    const el = kok.ownerDocument.getElementById(et.htmlFor) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
    if (!el) continue;
    const deger = el instanceof HTMLSelectElement ? (el.selectedOptions[0]?.textContent ?? "") : el.value;
    if (deger.trim() !== "") cikti.push({ ad: (et.textContent ?? "").trim(), deger: deger.trim() });
  }
  return cikti;
}

/**
 * "Yazdır" of a calculator's result card: prints only that card on A4: the title, what was typed as a short list, the large figure,
 * the numbered working, the dayanak and the date. The sheet is drawn only while printing; the page around it is hidden by the print
 * stylesheet (hesapYazdir.css).
 */
export function YazdirDugmesi({ baslik, buyuk, alt, adimlar, dayanak, formAdi = "Bilgiler", simdi }: {
  baslik: string;
  buyuk: string;
  alt?: string | undefined;
  adimlar: readonly string[];
  dayanak: readonly string[];
  /** The aria-label of the form card whose fields are listed. */
  formAdi?: string;
  simdi: Date;
}) {
  const [girdiler, setGirdiler] = useState<{ ad: string; deger: string }[] | null>(null);
  useEffect(() => {
    if (girdiler !== null) window.print();
  }, [girdiler]);
  const kaldir = useCallback(() => setGirdiler(null), []);
  useKagitKaldir(girdiler !== null, kaldir);
  return (
    <>
      <button type="button" className="btn" onClick={(e) => setGirdiler(girdileriOku(e.currentTarget.closest(".hk-sayfa")?.querySelector(`[aria-label="${formAdi}"]`) ?? null))}>Yazdır</button>
      {girdiler
        ? createPortal(
            <div className="hk-yazdir-kok" aria-hidden="true">
              <article className="hk-yazdir">
                <h1>{baslik}</h1>
                <p className="hk-yazdir-tarih">{gunMetni(bugun(simdi))}</p>
                {girdiler.length > 0 ? (
                  <ul className="hk-yazdir-girdi">
                    {girdiler.map((g) => <li key={g.ad}><span>{g.ad}</span> <strong>{g.deger}</strong></li>)}
                  </ul>
                ) : null}
                <p className="hk-yazdir-buyuk">{buyuk}</p>
                {alt ? <p>{alt}</p> : null}
                <ol className="hk-yazdir-adim">{adimlar.map((a, i) => <li key={`${i}-${a}`}>{a}</li>)}</ol>
                {dayanak.length > 0 ? <p className="hk-yazdir-dayanak">Dayanak: {dayanak.join("; ")}</p> : null}
              </article>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

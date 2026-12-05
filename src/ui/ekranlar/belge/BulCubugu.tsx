import { enterMi } from "../../ds/klavye";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { bul, degistirilmis, type Eslesme, type Paragraf, type Secim } from "../../../alan/belge/sorgular";

/**
 * "Bul ve değiştir" above the paper: the places of a word, one shown at a time, replaced one by one or all at once. The
 * paper owns the text; this bar only asks it to show a place or to take a changed list of paragraphs (one undo step).
 */
export function BulCubugu({ paragraflar, onGoster, onDegistir, onKapat }: {
  paragraflar: readonly Paragraf[];
  onGoster(yer: Eslesme | null): void;
  onDegistir(par: Paragraf[], secim: Secim): void;
  onKapat(): void;
}) {
  const [aranan, setAranan] = useState("");
  const [yeni, setYeni] = useState("");
  const [sira, setSira] = useState(0);
  const [bitti, setBitti] = useState("");
  const ilk = useRef<HTMLInputElement>(null);
  const yerler = bul(paragraflar, aranan);
  const gosterilen = yerler.length ? Math.min(sira, yerler.length - 1) : -1;
  const yer = yerler[gosterilen] ?? null;

  useEffect(() => { ilk.current?.focus(); }, []);
  useEffect(() => {
    onGoster(yer);
    // the place is the same while its numbers are
  }, [yer?.p, yer?.bas, yer?.son, paragraflar]);
  useEffect(() => () => onGoster(null), []);

  const git = (yon: 1 | -1) => {
    setBitti("");
    if (yerler.length) setSira((gosterilen + yon + yerler.length) % yerler.length);
  };

  function degistir(hepsi: boolean) {
    const secilen = hepsi ? yerler : yer ? [yer] : [];
    const r = degistirilmis(paragraflar, secilen, aranan, yeni);
    if (!r) return;
    if (hepsi) setBitti(`${secilen.length} yer değiştirildi. Geri al ile döner.`);
    else {
      // the next place after what was just written, so a new word holding the old one is not found again at once
      const son = r.secim.son;
      const sonraki = bul(r.par, aranan).findIndex((y) => y.p > son.p || (y.p === son.p && y.bas >= son.o));
      setSira(Math.max(sonraki, 0));
    }
    onDegistir(r.par, r.secim);
    ilk.current?.focus();
  }

  function tus(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onKapat();
    }
  }
  const girisTusu = (f: () => void, geri?: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (!enterMi(e)) return;
    e.preventDefault();
    if (e.shiftKey && geri) geri();
    else f();
  };

  return (
    <div className="bw-bul" role="search" aria-label="Bul ve değiştir" onKeyDown={tus}>
      <div className="bw-bul-sira">
        <input ref={ilk} className="input" aria-label="Bul" placeholder="Bul" value={aranan} onChange={(e) => { setAranan(e.target.value); setSira(0); setBitti(""); }} onKeyDown={girisTusu(() => git(1), () => git(-1))} />
        <span className="small muted bw-bul-sayi" role="status">{bitti || (aranan === "" ? "" : yerler.length ? `${gosterilen + 1} / ${yerler.length}` : "Bulunamadı")}</span>
        <button type="button" className="btn ghost sm" aria-label="Önceki" disabled={yerler.length < 2} onClick={() => git(-1)}>‹</button>
        <button type="button" className="btn ghost sm" aria-label="Sonraki" disabled={yerler.length < 2} onClick={() => git(1)}>›</button>
        <button type="button" className="btn ghost sm bw-bul-kapat" aria-label="Bulmayı kapat" onClick={onKapat}>×</button>
      </div>
      <div className="bw-bul-sira">
        <input className="input" aria-label="Yerine" placeholder="Yerine" value={yeni} onChange={(e) => { setYeni(e.target.value); setBitti(""); }} onKeyDown={girisTusu(() => degistir(false))} />
        <button type="button" className="btn sm" disabled={!yer} onClick={() => degistir(false)}>Değiştir</button>
        <button type="button" className="btn sm" disabled={!yerler.length} onClick={() => degistir(true)}>{yerler.length > 1 ? `Tümünü değiştir (${yerler.length})` : "Tümünü değiştir"}</button>
      </div>
    </div>
  );
}

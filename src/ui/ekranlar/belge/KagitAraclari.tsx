import { bicimiTemizle, girintiUygula, listeUygula, rolUygula, type Hiza, type Isaret, type Paragraf, type Secim } from "../../../alan/belge/sorgular";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { STILLER } from "./kagitYardim";

/** What the toolbar reads of the paper and the commands it gives it (all of them act on the selection). */
export interface KagitAracGirdisi {
  /** The paragraph that holds the caret, when there is one. */
  p0: Paragraf | undefined;
  isaret: { k: boolean; i: boolean; a: boolean };
  hiza: Hiza;
  gerilebilir: boolean;
  yinelenebilir: boolean;
  /** Runs a change on the selection (the paper's own `uygula`). */
  uygula(f: (par: Paragraf[], s: Secim) => { par: Paragraf[]; secim: Secim } | null): void;
  isaretDegistir(a: Isaret): void;
  hizala(h: Hiza): void;
  geri(): void;
  ileri(): void;
  bulAcik: boolean;
  bul(): void;
}

/** The formatting toolbar above the paper. */
export function KagitAraclari({ g }: { g: KagitAracGirdisi }) {
  const { p0, isaret, hiza, uygula, isaretDegistir, hizala, geri, ileri } = g;
  const dugme = (ad: string, ikon: IkonAd, tikla: () => void, basili?: boolean, kapali?: boolean, kisayol?: string) => (
    <button
      key={ad}
      type="button"
      className="btn ghost sm bw-ab"
      aria-label={ad}
      title={kisayol ? `${ad} (${kisayol})` : ad}
      {...(basili === undefined ? {} : { "aria-pressed": basili })}
      disabled={kapali}
      onMouseDown={(e) => e.preventDefault()}
      onClick={tikla}
    >
      <Ikon ad={ikon} />
    </button>
  );
  const harf = (ad: string, kisayol: string, sinif: string, a: Isaret, yazi: string) => (
    <button key={ad} type="button" className="btn ghost sm bw-ab" aria-label={ad} title={`${ad} (${kisayol})`} aria-pressed={isaret[a]} onMouseDown={(e) => e.preventDefault()} onClick={() => isaretDegistir(a)}>
      <span className={sinif} aria-hidden="true">{yazi}</span>
    </button>
  );

  return (
        <div className="bw-arac" role="toolbar" aria-label="Biçim araçları">
          <select
            className="select bw-stil"
            aria-label="Stil"
            title="Paragraf stili"
            value={p0?.rol ?? "govde"}
            onChange={(e) => uygula((par, s) => ({ par: rolUygula(par, s, e.target.value as Paragraf["rol"]), secim: s }))}
          >
            {STILLER.some(([k]) => k === (p0?.rol ?? "govde")) ? null : <option value={p0?.rol}>Taraf</option>}
            {STILLER.map(([k, ad]) => (
              <option key={k} value={k}>{ad}</option>
            ))}
          </select>
          <span className="bw-grup" role="group" aria-label="Yazı biçimi">
            {harf("Kalın", "Ctrl+B", "bw-k", "k", "K")}
            {harf("İtalik", "Ctrl+I", "bw-i", "i", "İ")}
            {harf("Altı çizili", "Ctrl+U", "bw-a", "a", "A")}
          </span>
          <span className="bw-grup" role="group" aria-label="Listeler">
            {dugme("Madde işaretli liste", "listBul", () => uygula((par, s) => ({ par: listeUygula(par, s, "madde"), secim: s })), p0?.liste === "madde")}
            {dugme("Numaralı liste", "listNum", () => uygula((par, s) => ({ par: listeUygula(par, s, "numara"), secim: s })), p0?.liste === "numara")}
            {dugme("Girintiyi azalt", "indentOut", () => uygula((par, s) => ({ par: girintiUygula(par, s, -1), secim: s })), undefined, (p0?.girinti ?? 0) === 0)}
            {dugme("Girintiyi artır", "indentIn", () => uygula((par, s) => ({ par: girintiUygula(par, s, 1), secim: s })), undefined, (p0?.girinti ?? 0) >= 3)}
          </span>
          <span className="bw-grup" role="group" aria-label="Hizalama">
            {dugme("Sola hizala", "alignL", () => hizala("sol"), hiza === "sol")}
            {dugme("Ortala", "alignC", () => hizala("orta"), hiza === "orta")}
            {dugme("Sağa hizala", "alignR", () => hizala("sag"), hiza === "sag")}
            {dugme("İki yana yasla", "alignJ", () => hizala("iki"), hiza === "iki")}
          </span>
          <span className="bw-grup" role="group" aria-label="Geri al">
            {dugme("Geri al", "undo", geri, undefined, !g.gerilebilir, "Ctrl+Z")}
            {dugme("Yinele", "redo", ileri, undefined, !g.yinelenebilir, "Ctrl+Shift+Z")}
            {dugme("Biçimi temizle", "clearFormat", () => uygula((par, s) => ({ par: bicimiTemizle(par, s), secim: s })))}
          </span>
          <span className="bw-grup" role="group" aria-label="Arama">
            {dugme("Bul ve değiştir", "search", g.bul, g.bulAcik, false, "Ctrl+H")}
          </span>
        </div>
  );
}

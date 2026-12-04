import { buroSec, useBuro } from "../../kancalar";
import { useState } from "react";
import { buroKodlari } from "../../../alan/buro/sorgular";
import { Ikon } from "../../app/Ikon";

const RENK = /^#[0-9a-f]{6}$/i;

const BuroNokta = ({ renk }: { renk: string }) => <i className="buro-nokta" aria-hidden="true" style={RENK.test(renk) ? { background: renk } : undefined} />;

/** The büro switch (side menu; "Daha" on a phone). It is drawn only when the office has two or more büros. */
export function BuroSecici() {
  const b = useBuro();
  if (!b.coklu) return null;
  const adi = (x: { kod: string; ad: string }) => (x.ad && x.ad !== x.kod ? `${x.kod} · ${x.ad}` : x.kod);
  return (
    <span className={b.secili ? "buro-sec secili" : "buro-sec"}>
      <BuroNokta renk={b.secili?.renk ?? ""} />
      <select className="select sm" aria-label="Büro" title={b.secili ? adi(b.secili) : "Hangi büronun işleri gösterilsin"} value={b.durum.secili} onChange={(e) => buroSec(e.target.value)}>
        <option value="">Tüm bürolar</option>
        {b.acik.map((x) => <option key={x.kod} value={x.kod}>{adi(x)}</option>)}
      </select>
      {/* drawn only on the wide side menu, as the line under the office's name: the short code can never overflow it (the full
          name is in the list); the list lies unseen over the line */}
      <span className="buro-ad" aria-hidden="true">{b.secili ? `${b.secili.kod} bürosu` : "Tüm bürolar"}</span>
      <span className="buro-ok" aria-hidden="true"><Ikon ad="chevD" sm /></span>
      {/* drawn only on a narrow side menu, where the list itself has no room: which büro is shown stays readable */}
      <span className="buro-kisa" aria-hidden="true">{b.secili?.kod ?? "Tümü"}</span>
    </span>
  );
}

/** On a phone the switch is behind "Daha": while one büro is chosen the page says so at the top, and one press shows all. */
export function BuroCipi() {
  const b = useBuro();
  if (!b.secili) return null;
  return (
    <button type="button" className="btn sm buro-ust" aria-label={`Yalnız ${b.secili.kod} gösteriliyor. Hepsini göster`} onClick={() => buroSec("")}>
      <BuroNokta renk={b.secili.renk} />
      Yalnız {b.secili.kod}
      <span aria-hidden="true">✕</span>
    </button>
  );
}

/** Colour mark and short code of a record's büro; an empty cell is the main büro's. Drawn only with two or more büros. */
export function BuroIsareti({ kod }: { kod: string | undefined }) {
  const b = useBuro();
  if (!b.coklu) return null;
  const yazili = buroKodlari(kod ?? "");
  return (
    <span className="buro-isareti">
      {(yazili.length ? yazili : [b.durum.ana]).map((k) => (
        <span key={k}>
          <BuroNokta renk={b.acik.find((x) => x.kod === k)?.renk ?? ""} />
          {k}
        </span>
      ))}
    </span>
  );
}

/** The mark of the büro of a line's dosya, or of its client when it names no dosya. A line with neither is nobody's and carries none. */
export function SatirBuroIsareti({ dosya, muvekkil }: { dosya?: string | null | undefined; muvekkil?: string | null | undefined }) {
  const b = useBuro();
  if (!b.coklu) return null;
  const hucre = dosya ? b.burosu("dosya", dosya) : muvekkil ? b.burosu("muvekkil", muvekkil) : undefined;
  return hucre === undefined ? null : <BuroIsareti kod={hucre} />;
}

/** An empty list that is empty only because of the switch says so, and one press shows every büro. */
export function BuroBos({ ne }: { ne: string }) {
  const { secili } = useBuro();
  if (!secili) return null;
  return (
    <>
      <h3>{secili.kod} bürosunda {ne} yok.</h3>
      <button type="button" className="btn" onClick={() => buroSec("")}>Bütün büroları göster</button>
    </>
  );
}

/**
 * The büro a new record is opened in. With one büro nothing is asked; the choice starts at `oneri` (the switch's büro first).
 * When every other büro is closed the main one is named, so a client of a closed büro does not carry new work into it.
 */
export function useYeniKayitBurosu(oneri: string | undefined): { deger: string; sec: (kod: string) => void } {
  const b = useBuro();
  const [elle, setElle] = useState("");
  const gecerli = (k: string | undefined) => b.acik.find((x) => x.kod === k)?.kod;
  const tek = b.durum.kodlar.length > 1 ? b.durum.ana : "";
  return { deger: b.coklu ? (gecerli(elle) ?? b.secili?.kod ?? gecerli(buroKodlari(oneri ?? "")[0]) ?? b.durum.ana) : tek, sec: setElle };
}

export function BuroAlani({ id, deger, onDegis }: { id: string; deger: string; onDegis: (kod: string) => void }) {
  const b = useBuro();
  if (!b.coklu) return null;
  return (
    <>
      <label className="small" htmlFor={id}>Büro</label>
      <select id={id} className="select" value={deger} onChange={(e) => onDegis(e.target.value)}>
        {b.acik.map((x) => <option key={x.kod} value={x.kod}>{x.ad && x.ad !== x.kod ? `${x.kod} · ${x.ad}` : x.kod}</option>)}
      </select>
    </>
  );
}

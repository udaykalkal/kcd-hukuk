import { useId, useMemo, useState } from "react";
import { SayfaliListe } from "../../ds";
import { trKarsilastir } from "../../../cekirdek/sirala";

/** One question a rule could not decide: its kind, the value it was asked about and the line that tells where. */
export interface KararSatiri {
  tur: string;
  deger: string;
  metin: string;
}

interface DegerGrubu {
  deger: string;
  satirlar: string[];
}
interface TurGrubu {
  tur: string;
  sayi: number;
  degerler: DegerGrubu[];
}

const sirala = <T,>(l: T[], say: (x: T) => number, ad: (x: T) => string): T[] => l.sort((x, y) => say(y) - say(x) || trKarsilastir(ad(x), ad(y)));

/** Kind of question → its distinct values with row counts → the lines; the most frequent first. */
function grupla(sorular: readonly KararSatiri[]): TurGrubu[] {
  const turler = new Map<string, Map<string, string[]>>();
  for (const s of sorular) {
    const t = turler.get(s.tur) ?? new Map<string, string[]>();
    t.set(s.deger, [...(t.get(s.deger) ?? []), s.metin]);
    turler.set(s.tur, t);
  }
  const l = [...turler.entries()].map(([tur, t]) => {
    const degerler = sirala([...t.entries()].map(([deger, satirlar]) => ({ deger, satirlar })), (d) => d.satirlar.length, (d) => d.deger);
    return { tur, sayi: degerler.reduce((n, d) => n + d.satirlar.length, 0), degerler };
  });
  return sirala(l, (t) => t.sayi, (t) => t.tur);
}

function Dugme({ acik, ad, kimlik, onClick }: { acik: boolean; ad: string; kimlik: string; onClick: () => void }) {
  return (
    <button type="button" className="btn ghost sm" aria-label={`${acik ? "Gizle" : "Göster"} ${ad}`} aria-expanded={acik} aria-controls={kimlik} onClick={onClick}>
      {acik ? "Gizle" : "Göster"}
    </button>
  );
}

function DegerSatiri({ tur, g }: { tur: string; g: DegerGrubu }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  const ad = `${tur}: ${g.deger}`;
  return (
    <li className="small">
      <span>{g.deger || "(boş)"}: {g.satirlar.length} satır</span>{" "}
      <Dugme acik={acik} ad={ad} kimlik={kimlik} onClick={() => setAcik((v) => !v)} />
      {acik ? (
        <div id={kimlik}>
          <SayfaliListe etiket={ad} ogeler={g.satirlar} metin={(s) => s} satirlar={(sayfa) => (
            <ul className="set-list" aria-label={ad}>{sayfa.map((s, i) => <li key={i} className="small">{s}</li>)}</ul>
          )} />
        </div>
      ) : null}
    </li>
  );
}

function TurSatiri({ t }: { t: TurGrubu }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  return (
    <li className="set-row stack">
      <div className="set-l">
        <span className="set-n">{t.tur}</span>
        <span className="set-status">{t.sayi}</span>
        <Dugme acik={acik} ad={t.tur} kimlik={kimlik} onClick={() => setAcik((v) => !v)} />
      </div>
      {acik ? (
        <div id={kimlik}>
          <SayfaliListe etiket={`${t.tur}: değerler`} ogeler={t.degerler} metin={(d) => d.deger} satirlar={(sayfa) => (
            <ul className="set-list" aria-label={`${t.tur}: değerler`}>{sayfa.map((d) => <DegerSatiri key={d.deger} tur={t.tur} g={d} />)}</ul>
          )} />
        </div>
      ) : null}
    </li>
  );
}

/** The questions the rules left to a person, grouped by kind of question, then by the value asked about. Nothing here is changed by the program. */
export function KararGruplari({ etiket, sorular }: { etiket: string; sorular: readonly KararSatiri[] }) {
  const gruplar = useMemo(() => grupla(sorular), [sorular]);
  if (gruplar.length === 0) return <p className="small muted">Olduğu gibi bırakılan yok.</p>;
  return (
    <ul className="set-list" aria-label={etiket}>
      {gruplar.map((t) => <TurSatiri key={t.tur} t={t} />)}
    </ul>
  );
}

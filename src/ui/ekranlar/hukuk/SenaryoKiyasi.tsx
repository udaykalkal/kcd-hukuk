import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Degerler = Record<string, string>;
const FarkBaglami = createContext<((ad: string, metin: string) => void) | null>(null);

export interface Senaryo<T> {
  ilk?: T;
  ad: "A" | "B";
  acik: boolean;
  etkin: boolean;
  baslat: (girdi: T) => void;
}

/** The two mounted calculators share the live approved tables. Only the active
 * one renders fields, report actions and dialogs, so label IDs stay unique. */
export function SenaryoKiyasi<T>({ children }: { children: (senaryo: Senaryo<T>) => ReactNode }) {
  const [kopya, setKopya] = useState<{ ilk: T } | null>(null);
  const [etkin, setEtkin] = useState<"A" | "B">("A");
  const [veri, setVeri] = useState<Record<string, string>>({});
  const [bildir] = useState(() => (ad: string, metin: string) =>
    setVeri(once => once[ad] === metin ? once : { ...once, [ad]: metin }));
  const a: Degerler = JSON.parse(veri.A ?? "{}");
  const b: Degerler = JSON.parse(veri.B ?? "{}");
  const farklar = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
  function baslat(girdi: T) {
    setKopya({ ilk: structuredClone(girdi) });
    setEtkin("B");
  }
  return <FarkBaglami.Provider value={bildir}><div className={kopya ? "hk-kiyas" : undefined}>
    {kopya && <div className="hk-kiyas-ust" role="group" aria-label="Düzenlenecek senaryo">
      <div className="seg">{(["A","B"] as const).map(ad =>
        <button type="button" key={ad} aria-pressed={ad === etkin} onClick={() => setEtkin(ad)}>{ad} senaryosu</button>
      )}</div>
      <button type="button" className="btn ghost sm" onClick={() => { setEtkin("A"); setKopya(null); setVeri({}); }}>Tek hesaba dön</button>
    </div>}
    {children({ ad: "A", acik: !!kopya, etkin: etkin === "A", baslat })}
    {kopya && children({ ad: "B", acik: true, etkin: etkin === "B", ilk: kopya.ilk, baslat })}
    {kopya && <details className="hk-farklar"><summary>Değişen girdiler · {farklar.length}</summary>
      {farklar.length ? <table className="ayar-tablo"><thead><tr><th>Girdi</th><th>A</th><th>B</th></tr></thead><tbody>
        {farklar.map(k => <tr key={k}><th scope="row">{k}</th><td>{a[k] || "—"}</td><td>{b[k] || "—"}</td></tr>)}
      </tbody></table> : <p>Girdiler aynı.</p>}
    </details>}
  </div></FarkBaglami.Provider>;
}

export function SenaryoOzeti({ ad, sonuc, dokum, alanlar }: { ad: string; sonuc: string; dokum: string; alanlar: Degerler }) {
  const bildir = useContext(FarkBaglami);
  const metin = JSON.stringify(alanlar);
  useEffect(() => { bildir?.(ad, metin); }, [ad, metin, bildir]);
  return <div className="hk-kiyas-ozet" aria-label={ad + " senaryosunun sonucu"}>
    <span className="small muted">{ad} senaryosu</span><strong>{sonuc}</strong>
    {dokum && <details><summary>Girdiler ve dayanak</summary><p>{dokum}</p></details>}
  </div>;
}

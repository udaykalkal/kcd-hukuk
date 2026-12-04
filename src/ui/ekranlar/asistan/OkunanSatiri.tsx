import { useState } from "react";

/** Under an answer: how many documents were read (their names on demand) and, always in sight, any the model did not get whole. */
export function OkunanSatiri({ adlar, kesik = [], sigmayan = [], okunamayan = [] }: { adlar: readonly string[]; kesik?: readonly string[]; sigmayan?: readonly string[]; okunamayan?: readonly string[] }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      {adlar.length > 0 ? <button type="button" className="btn link as2-okunan" aria-expanded={acik} onClick={() => setAcik(!acik)}>{adlar.length} belge okundu</button> : null}
      {acik ? <ul className="as2-okunan-liste">{adlar.map((a, i) => <li key={`${i}|${a}`}>{a}</li>)}</ul> : null}
      {kesik.length > 0 ? <p className="as2-eksik">Yalnız bir bölümü okundu: {kesik.join(", ")}</p> : null}
      {sigmayan.length > 0 ? <p className="as2-eksik">Sığmadığı için okunmadı: {sigmayan.join(", ")}</p> : null}
      {okunamayan.length > 0 ? <p className="as2-eksik">Okunamadı, yanıta girmedi: {okunamayan.join(", ")}</p> : null}
    </>
  );
}

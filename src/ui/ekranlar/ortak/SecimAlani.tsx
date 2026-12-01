/** A drop-down of records that starts on the record given (or on its empty "… seçin" line) and never on the first of the list. */
export function SecimAlani({ id, etiket, bos, secenekler, deger, onDegis }: { id: string; etiket: string; bos: string; secenekler: readonly { deger: string; ad: string }[]; deger: string; onDegis: (v: string) => void }) {
  return (
    <>
      <label className="small" htmlFor={id}>{etiket}</label>
      <select id={id} className="select" value={deger} onChange={(e) => onDegis(e.target.value)}>
        <option value="">{bos}</option>
        {secenekler.map((x) => <option key={x.deger} value={x.deger}>{x.ad}</option>)}
      </select>
    </>
  );
}

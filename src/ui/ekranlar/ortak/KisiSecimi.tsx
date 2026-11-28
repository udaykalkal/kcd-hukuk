import { useOturum } from "../../kancalar";

/** The office's active people as a drop-down. `bos` names the choice that leaves it to the program. */
export function KisiSecimi({ id, etiket, deger, onDegis, bos }: { id: string; etiket: string; deger: string; onDegis: (v: string) => void; bos?: string }) {
  const o = useOturum();
  const ekip = (o.magaza?.baglanti?.ekip ?? []).filter((e) => e.aktif);
  return (
    <>
      <label className="small" htmlFor={id}>{etiket}</label>
      <select id={id} className="select" value={deger} onChange={(e) => onDegis(e.target.value)}>
        {bos !== undefined ? <option value="">{bos}</option> : null}
        {bos === undefined && !ekip.some((e) => e.kisa === deger) ? <option value={deger}>{deger || "—"}</option> : null}
        {ekip.map((e) => <option key={e.kisa} value={e.kisa}>{e.ad ? `${e.ad} · ${e.kisa}` : e.kisa}</option>)}
      </select>
    </>
  );
}

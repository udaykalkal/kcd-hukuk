import { useOturum } from "../../kancalar";

const ayir = (v: string): string[] => v.split(",").map((x) => x.trim()).filter(Boolean);

/** Ticked people as the cell writes them ("AY, MK"): team members in the office's order, then anyone written by hand. */
export function KisiListesi({ etiket, ekip, deger, onDegis }: { etiket: string; ekip: readonly { kisa: string; ad: string }[]; deger: string; onDegis: (v: string) => void }) {
  const secili = ayir(deger);
  const digerleri = secili.filter((k) => !ekip.some((e) => e.kisa === k));
  const cevir = (kisa: string, var_: boolean) => onDegis([...ekip.map((e) => e.kisa).filter((k) => (k === kisa ? var_ : secili.includes(k))), ...digerleri].join(", "));
  return (
    <fieldset>
      <legend className="small">{etiket}</legend>
      {ekip.map((e) => (
        <label key={e.kisa} className="small">
          <input type="checkbox" checked={secili.includes(e.kisa)} onChange={(x) => cevir(e.kisa, x.target.checked)} /> {e.ad ? `${e.ad} · ${e.kisa}` : e.kisa}
        </label>
      ))}
    </fieldset>
  );
}

/** The office's active people, any number of them (a hearing's "Katılan"). */
export function KisilerSecimi({ etiket, deger, onDegis }: { etiket: string; deger: string; onDegis: (v: string) => void }) {
  const o = useOturum();
  return <KisiListesi etiket={etiket} ekip={(o.magaza?.baglanti?.ekip ?? []).filter((e) => e.aktif)} deger={deger} onDegis={onDegis} />;
}

import { Ikon } from "../app/Ikon";

export interface Asama {
  id: string;
  ad: string;
}

/**
 * A file's stages as a row of pills, with the calmer colour rule (owner, 02.12.2026): finished = green with a tick, the
 * current one = blue and filled, not started = grey. One colour per state, never one colour per stage. `simdiki` is the id of
 * the current stage; an unknown id (a closed file) marks every stage finished. `ad` is the spoken name of the row.
 */
export function AsamaHaplari({ asamalar, simdiki, ad = "Aşamalar" }: { asamalar: readonly Asama[]; simdiki: string | null; ad?: string }) {
  const i = simdiki === null ? -1 : asamalar.findIndex((a) => a.id === simdiki);
  const bitti = simdiki !== null && i < 0;
  return (
    <ol className="asama-haplari" aria-label={ad}>
      {asamalar.map((a, k) => {
        const durum = bitti || k < i ? "bitti" : k === i ? "simdiki" : "bekler";
        return (
          <li key={a.id} className={`asama-hap asama-${durum}`} {...(durum === "simdiki" ? { "aria-current": "step" as const } : {})}>
            {durum === "bitti" ? <Ikon ad="onay" sm /> : null}
            <span>{a.ad}</span>
            <span className="sr-only">{durum === "bitti" ? " (bitti)" : durum === "simdiki" ? " (şimdiki)" : " (başlamadı)"}</span>
          </li>
        );
      })}
    </ol>
  );
}

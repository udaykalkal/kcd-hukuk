import type { ReactNode } from "react";
import { ADIM_SURESI, useBekleGorunur, useSureGecti } from "./Bekle";

/**
 * The grey placeholder of a screen whose data is still coming: the shape of the list that will appear,
 * so the page does not jump when the rows arrive. It says "Yükleniyor" to a screen reader and holds no figure of the office.
 * By the one waiting rule (`Bekle.tsx`) the shapes come after 0.3 s and after 2 s the step is named under them.
 * Under "reduce motion" it is still, not shimmering.
 */
export function YerTutucu({ satir = 8, etiket = "Yükleniyor", adim }: { satir?: number; etiket?: string; adim?: string }) {
  const gorunur = useBekleGorunur(true);
  const uzadi = useSureGecti(true, ADIM_SURESI);
  return <Sekiller satir={satir} etiket={etiket} adim={uzadi ? adim : undefined} bos={!gorunur} />;
}

/** A page that waits for its data: nothing for a quick read, else the placeholder (kept a moment once seen), then the page. */
export function BekleSayfa({ bekliyor, adim, children }: { bekliyor: boolean; adim?: string; children: ReactNode }) {
  const gorunur = useBekleGorunur(bekliyor);
  const uzadi = useSureGecti(bekliyor, ADIM_SURESI);
  if (!bekliyor && !gorunur) return <>{children}</>;
  return <Sekiller satir={8} etiket="Yükleniyor" adim={uzadi ? adim : undefined} bos={!gorunur} />;
}

function Sekiller({ satir, etiket, adim, bos }: { satir: number; etiket: string; adim: string | undefined; bos: boolean }) {
  return (
    <div className="page yt" role="status" aria-busy="true" aria-label={etiket}>
      {bos ? null : (
        <>
          <div className="yt-baslik" aria-hidden="true" />
          <div className="lk" aria-hidden="true">
            <ul className="lk-l">
              {Array.from({ length: satir }, (_, i) => (
                <li key={i} className="yt-satir">
                  <span className="yt-cubuk" />
                  <span className="yt-orta">
                    <span className="yt-t" style={{ width: `${48 + ((i * 17) % 36)}%` }} />
                    <span className="yt-a" style={{ width: `${28 + ((i * 23) % 30)}%` }} />
                  </span>
                  <span className="yt-sag" />
                </li>
              ))}
            </ul>
          </div>
          {adim ? <p className="small muted">{adim}</p> : null}
        </>
      )}
    </div>
  );
}

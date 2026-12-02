import { useLayoutEffect, useRef, useState } from "react";
import { Cubuklar } from "../../ds";
import { ayKisa, kurusMetni } from "../mali/maliDurum";

/** The narrowest a month may be drawn (the chart scales its months down to three quarters of 60). */
const AY_EN = 46;

/**
 * The client page's month chart: only the most recent months that fit the card, never a sideways scroll. When older months
 * exist a quiet "‹ Önceki aylar" steps back, and "Sonraki aylar ›" comes forward again.
 */
export function AylikGrafik({ aylik, ozet }: { aylik: readonly { ay: string; tutar: number }[]; ozet: string }) {
  const kap = useRef<HTMLDivElement>(null);
  const [en, setEn] = useState(0);
  const [geriSecim, setGeri] = useState<number | null>(null);
  useLayoutEffect(() => {
    const k = kap.current;
    if (!k) return undefined;
    const olc = () => setEn(k.clientWidth);
    olc();
    if (typeof ResizeObserver === "undefined") return undefined;
    const r = new ResizeObserver(olc);
    r.observe(k);
    return () => r.disconnect();
  }, []);
  // unknown width (a test without layout): everything is shown
  const sigar = en > 0 ? Math.max(3, Math.floor((en - 12) / AY_EN)) : aylik.length;
  const geriSinir = Math.max(0, aylik.length - sigar);
  // first drawn: the newest months; when all of those are empty, the window ends at the newest month that has money
  const sonDolu = aylik.reduce((s, a, i) => (a.tutar !== 0 ? i : s), -1);
  const bosPencere = sonDolu >= 0 && aylik.slice(aylik.length - sigar).every((a) => a.tutar === 0);
  const g = Math.min(geriSecim ?? (bosPencere ? aylik.length - 1 - sonDolu : 0), geriSinir);
  const bitis = aylik.length - g;
  const gorunen = aylik.slice(Math.max(0, bitis - sigar), bitis);
  const eski = bitis - gorunen.length;
  return (
    <div ref={kap} className="muv-aylik">
      <Cubuklar
        ad="Aylara göre tahsilat"
        ozet={ozet}
        yon="dikey"
        veri={gorunen.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: a.tutar, metin: kurusMetni(a.tutar) }))}
      />
      {eski > 0 || g > 0 ? (
        <div className="muv-aylik-gez">
          {eski > 0 ? <button type="button" className="btn link" onClick={() => setGeri(g + Math.max(1, Math.min(sigar, eski)))}>‹ Önceki aylar</button> : <span />}
          {g > 0 ? <button type="button" className="btn link" onClick={() => setGeri(Math.max(0, g - sigar))}>Sonraki aylar ›</button> : null}
        </div>
      ) : null}
    </div>
  );
}

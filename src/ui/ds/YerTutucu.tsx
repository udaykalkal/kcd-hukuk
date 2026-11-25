/**
 * The grey placeholder of a screen whose data is still coming (docs/PLAN.md 5.13): the shape of the list that will appear,
 * so the page does not jump when the rows arrive. It says "Yükleniyor" to a screen reader and holds no figure of the office.
 * Under "reduce motion" it is still, not shimmering.
 */
export function YerTutucu({ satir = 8, etiket = "Yükleniyor" }: { satir?: number; etiket?: string }) {
  return (
    <div className="page yt" role="status" aria-busy="true" aria-label={etiket}>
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
    </div>
  );
}

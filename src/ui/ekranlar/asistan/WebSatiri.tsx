import type { WebSonucu } from "../../../cekirdek/web";

/** Does the question ask for the web or for something that changes day to day? Only then is "no search with this key" said. */
export const webIstegiMi = (soru: string): boolean => /internet|\bweb\b|google|çevrimiçi|online|güncel|bugünkü|son dakika|son durum|haber/i.test(soru);

/**
 * Under an answer that searched the web: one quiet line "Web'de arandı" and the pages it read (title and domain), each a link that opens in
 * a new tab. A key that cannot search, with no other key to search for it, tells the lawyer to add one, when the question asked for the web. When another key searched for the chosen one, its name is said.
 */
export function WebSatiri({ web, soru }: { web: WebSonucu; soru: string }) {
  const ad = web.anahtarAdi ? `Web'de arandı (${web.anahtarAdi} anahtarıyla)` : "Web'de arandı";
  if (web.arandi && web.kaynaklar.length === 0) return <div className="as2-web"><span className="as2-web-ad">{ad}</span></div>;
  if (web.arandi) {
    return (
      <div className="as2-web">
        <span className="as2-web-ad">{ad}</span>
        <ul className="as2-web-liste" aria-label="Web kaynakları">
          {web.kaynaklar.map((k) => (
            <li key={k.adres}>
              <a href={k.adres} target="_blank" rel="noopener noreferrer">{k.baslik}</a> <span className="as2-web-alan">{k.alan}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return web.yok && webIstegiMi(soru) ? <div className="as2-web"><span className="as2-web-ad">Web araması için arama yapabilen bir anahtar ekleyin (Claude, OpenAI, Gemini ya da Z.AI).</span></div> : null;
}

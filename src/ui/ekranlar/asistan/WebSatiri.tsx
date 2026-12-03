import type { WebNedeni, WebSonucu } from "../../../cekirdek/web";

const NEDEN: Record<WebNedeni, string> = {
  anahtar_red: "Tavily anahtarı kabul edilmedi; yanıt web araması olmadan verildi. Ayarlar’dan anahtarı yeniden ekleyin.",
  limit: "Tavily arama sınırı dolmuş görünüyor; yanıt web araması olmadan verildi.",
  bos: "Web’de sonuç bulunamadı; yanıt web araması olmadan verildi.",
  ulasilamadi: "Tavily’ye ulaşılamadı; yanıt web araması olmadan verildi.",
  soz_yok: "Soruda aranacak bir söz kalmadı (telefon ve kimlik gibi bilgiler aranmaz); yanıt web araması olmadan verildi.",
};

/**
 * Under an answer that searched the web: one quiet line "Web'de arandı" and the pages it read (title and domain), each a link that opens in
 * a new tab. A key that cannot search, with no other key to search for it, tells the lawyer to add one (under every such answer, whatever the question: 2.22.2). When another key searched for the chosen one, its name is said.
 */
export function WebSatiri({ web }: { web: WebSonucu }) {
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
  return web.yok ? <div className="as2-web"><span className="as2-web-ad">{web.neden ? NEDEN[web.neden] : "Web araması için Ayarlar’dan bir Tavily anahtarı ekleyin; yanıt web araması olmadan verildi."}</span></div> : null;
}

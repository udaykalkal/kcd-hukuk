import type { KontrolBulgusu } from "../../../alan/belge/sorgular";
import { bulguSatiri } from "../belge/bulguMetni";
import { bulguSayilari } from "../belge/dogrulanacak";

/**
 * What the program's own check found in an answer that may become a paper: the red findings are written out where the lawyer sees
 * them before copying or opening the answer, the yellow ones are one chip. Nothing is blocked and nothing is corrected here.
 */
export function KontrolBilgisi({ bulgular }: { bulgular: readonly KontrolBulgusu[] }) {
  const { dogrulanacak, kirmizi } = bulguSayilari(bulgular);
  if (dogrulanacak === 0) return null;
  const hatalar = bulgular.filter((b) => b.seviye === "hata");
  return (
    <div className="as2-kontrol">
      {hatalar.length ? (
        <ul className="small" aria-label="Kırmızı bulgular">
          {hatalar.map((b, i) => (
            <li key={i}><span className="chip bad">Kontrol edin</span> {bulguSatiri(b)}</li>
          ))}
        </ul>
      ) : null}
      <span className="chip warn" role="status">Doğrulanacak {dogrulanacak}{kirmizi ? ` · kırmızı ${kirmizi}` : ""}</span>
    </div>
  );
}

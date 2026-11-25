import type { DosyaTur, OfisIzgara } from "../../../alan/dosya/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { OzetKart } from "./OzetKart";
import type { SiraSatiri } from "./siradaki";
import { SureBlok } from "./SureBlok";

/**
 * The first tab of a dosya: what the case is (Dava özeti), what comes next (Sıradaki) and the deadlines (Süre). They sit
 * here, under the header, so the working tabs start near the top of the page.
 */
export function OzetSekmesi({ kayit, drive, okuma, simdi, tur, sureli, sureler, sira, bosMetin, onGorev }: {
  kayit: string;
  drive: string;
  okuma: OfisIzgara | null;
  simdi: Date;
  tur: DosyaTur;
  sureli: string;
  sureler: string[][] | undefined;
  /** What comes after the date the header already shows. */
  sira: readonly SiraSatiri[];
  bosMetin: string;
  onGorev: () => void;
}) {
  return (
    <div>
      <OzetKart dosyaNo={kayit} klasor={drive} okunan={dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)} simdi={simdi} />
      {sira.length || bosMetin ? (
      <section className="card next-card dy-sira-kart" aria-label="Sıradaki">
        <div className="card-h">
          <h3 className="card-t">Sıradaki</h3>
          <span className="grow" />
          <button type="button" className="btn ghost sm" onClick={onGorev}>Görev</button>
        </div>
        <div className="card-b">
          {sira.length ? (
            <ul className="rows nx-list">
              {sira.map((r) => (
                <li key={r.anahtar} className="row tall nx">
                  <span className={`when num dl2-s-${r.ton}`}>{r.zaman}</span>
                  <span className="main"><span className="t">{r.ne}</span>{r.alt ? <span className="s num">{r.alt}</span> : null}</span>
                  {r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} kayitNo={r.kayit} baslik={r.ad ?? r.ne} dosya={kayit} simdi={simdi} /> : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty compact"><p>{bosMetin}</p></div>
          )}
        </div>
      </section>
      ) : null}
      <SureBlok dosyaNo={kayit} sureli={sureli} sureler={sureler} simdi={simdi} tur={tur} kapaliBasla />
    </div>
  );
}

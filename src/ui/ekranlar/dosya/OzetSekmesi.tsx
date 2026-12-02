import type { ReactNode } from "react";
import type { DosyaTur, OfisIzgara } from "../../../alan/dosya/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { Bolum, BolumBos, Kapsul, ListeSatiri, type ListeTon } from "../../ds";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { OzetKart } from "./OzetKart";
import type { SiraSatiri } from "./siradaki";
import { SureBlok } from "./SureBlok";

const TON: Record<SiraSatiri["tur"], ListeTon> = { durusma: "durusma", sure: "sure", sonraki: "gok" };

/**
 * The first tab of a dosya: what the case is (Dava özeti), what comes next (Sıradaki) and the deadlines (Süre). Three
 * sections of one kind (a white card, its title and buttons in the card's header), 16 px apart, directly under the tabs.
 */
export function OzetSekmesi({ kayit, drive, okuma, simdi, tur, sureli, sureler, sira, bosMetin, onGorev, asama }: {
  /** The full stage rail (the first card). */
  asama?: ReactNode;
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
    <div className="dy-yigin">
      {asama}
      <OzetKart dosyaNo={kayit} klasor={drive} okunan={dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)} simdi={simdi} tur={tur} />
      {sira.length || bosMetin ? (
        <Bolum baslik="Sıradaki" etiket="Sıradaki" eylemler={<button type="button" className="btn sm" onClick={onGorev}>Görev</button>}>
          {sira.length ? (
            <ul className="lk-l">
              {sira.map((r) => (
                <ListeSatiri
                  key={r.anahtar}
                  ton={TON[r.tur]}
                  baslik={r.ne}
                  alt={r.alt}
                  sag={<Kapsul ton={TON[r.tur]}>{r.zaman}</Kapsul>}
                  eylemler={r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} akilliEylemiGizle kayitNo={r.kayit} baslik={r.ad ?? r.ne} dosya={kayit} simdi={simdi} /> : null}
                />
              ))}
            </ul>
          ) : (
            <BolumBos>{bosMetin}</BolumBos>
          )}
        </Bolum>
      ) : null}
      <SureBlok akilliGizle dosyaNo={kayit} sureli={sureli} sureler={sureler} geriAlinan={okuma?.geriAlinanSureler} simdi={simdi} tur={tur} kapaliBasla />
    </div>
  );
}

import type { ReactNode } from "react";
import type { DosyaTur, OfisIzgara } from "../../../alan/dosya/sorgular";
import type { DosyaGorev } from "../../../alan/kayit/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { Bolum, BolumBos, Kutucuk, MetaSatiri, Rozet, tarihMetni, type TintAilesi } from "../../ds";
import type { IkonAd } from "../../app/Ikon";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { OzetKart } from "./OzetKart";
import type { SiraSatiri } from "./siradaki";
import { SureBlok } from "./SureBlok";

/** The kind of a next thing: its tile, its colour and the word of its pill. */
const SIRA_GORUNUM: Record<SiraSatiri["tur"], { ikon: IkonAd; ton: TintAilesi; ad: string }> = {
  durusma: { ikon: "calendar", ton: "blue", ad: "Duruşma" },
  sure: { ikon: "saat", ton: "red", ad: "Süre" },
  sonraki: { ikon: "calendar", ton: "grey", ad: "Sıradaki" },
};

/**
 * The first tab of a dosya (release 2.22): the stage as one slim line, then two cards that start on one line: "Dava özeti" on the
 * left, wider, and "Sıradaki duruşma, süre ve görevler" as its own card on the right (on a phone the upcoming items come first).
 * "Son işlemler" is gone: the history is in the Geçmiş tab. The deadline block (calculator, new deadline) stays below, full width.
 */
export function OzetSekmesi({ kayit, drive, okuma, simdi, tur, sureli, sureler, sira, gorevler, bosMetin, asama }: {
  /** The stage line (the first card). */
  asama?: ReactNode;
  kayit: string;
  drive: string;
  okuma: OfisIzgara | null;
  simdi: Date;
  tur: DosyaTur;
  sureli: string;
  sureler: string[][] | undefined;
  /** What waits on the file: the hearing awaiting its result, the next ones, the open deadlines (nearest first). */
  sira: readonly SiraSatiri[];
  /** The open tasks of the file. */
  gorevler: readonly DosyaGorev[];
  bosMetin: string;
}) {
  const bos = sira.length === 0 && gorevler.length === 0;
  const siradaki = (
    <Bolum baslik="Sıradaki duruşma, süre ve görevler" etiket="Sıradaki duruşma, süre ve görevler">
      {bos ? (
        <BolumBos>{bosMetin || "Yaklaşan duruşma, süre ya da görev yok."}</BolumBos>
      ) : (
        <ul className="dy-sira">
          {sira.map((r) => {
            const g = SIRA_GORUNUM[r.tur];
            const bugun = r.tur === "durusma" && !r.bekliyor && r.gun === 0;
            return (
              <li key={r.anahtar} className={`dy-sira-satir${bugun ? " dy-sira-bugun" : ""}`}>
                <Kutucuk ikon={g.ikon} ton={r.bekliyor ? "orange" : g.ton} />
                <span className="dy-sira-metin">
                  <span className="dy-sira-baslik">{r.ne}</span>
                  <span className="dy-sira-alt"><MetaSatiri metin={[r.zaman ? r.zaman.charAt(0).toLocaleUpperCase("tr") + r.zaman.slice(1) : "", r.alt].filter(Boolean).join(" · ")} /></span>
                </span>
                <Rozet ton={r.bekliyor ? "orange" : g.ton}>{r.bekliyor ? "Sonuç bekliyor" : g.ad}</Rozet>
                {r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} akilliEylemiGizle kayitNo={r.kayit} baslik={r.ad ?? r.ne} dosya={kayit} simdi={simdi} /> : null}
              </li>
            );
          })}
          {gorevler.map((g) => (
            <li key={g.kayit} className="dy-sira-satir">
              <Kutucuk ikon="gorev" ton="green" />
              <span className="dy-sira-metin">
                <span className="dy-sira-baslik">{g.gorev}</span>
                <span className="dy-sira-alt"><MetaSatiri metin={["Görev", g.son ? tarihMetni(g.son) : "", g.sorumlu].filter(Boolean).join(" · ")} /></span>
              </span>
              <KayitEylemleri sade tur={g.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={g.kayit} baslik={g.gorev} dosya={kayit} simdi={simdi} />
            </li>
          ))}
        </ul>
      )}
    </Bolum>
  );
  return (
    <div className="dy-yigin">
      {asama}
      <div className="dy-ozet-kap">
        <div className="dy-ozet-izgara">
          <OzetKart dosyaNo={kayit} klasor={drive} okunan={dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)} simdi={simdi} tur={tur} />
          {siradaki}
        </div>
      </div>
      <SureBlok akilliGizle dosyaNo={kayit} sureli={sureli} sureler={sureler} geriAlinan={okuma?.geriAlinanSureler} simdi={simdi} tur={tur} kapaliBasla />
    </div>
  );
}

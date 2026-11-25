import { useState } from "react";
import type { Taslak } from "../../../alan/belge/sorgular";
import type { Ton } from "../../../alan/dosya/sorguListe";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { Ayrik, Kutu, Rozet } from "../dosya/DosyaSatiri";
import { dosyaAdresi } from "../dosya/DriveListesi";
import { belgeIkonu, EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { BelgeDurum, type BelgeDurumu } from "./BelgeDurum";
import { belgeBasligi, belgeMeta } from "./belgeBaslik";
import { BelgeKayitPenceresi, type BelgeEylem } from "./BelgeKayitFormlari";

const TON: Record<BelgeSatiri["durum"], Ton> = { Kaydedilmedi: "kum", Taslak: "deniz", Gönderildi: "yaprak" };

/** The session's draft a row stands for: an unsaved row is its draft; a saved row is the draft last saved under that file name. */
function satirinTaslagi(s: BelgeSatiri, taslaklar: readonly Taslak[]): Taslak | undefined {
  return s.taslakId ? taslaklar.find((t) => t.id === s.taslakId) : taslaklar.find((t) => t.drive?.ad === s.ad);
}

export function satirDurumu(s: BelgeSatiri, t: Taslak | undefined): BelgeDurumu {
  if (s.durum === "Gönderildi") return { tur: "sunuldu", kanal: s.kanal ?? "", tarih: s.gonderim ?? "" };
  if (s.durum === "Taslak") return { tur: "drive", no: s.surum };
  return t?.degisti ? { tur: "kaydedilmedi", degisti: t.degisti } : { tur: "kaydedilmedi" };
}

/** The day of a "24.11.2026 14:05" cell. */
const gun = (neZaman: string): string => neZaman.trim().split(/\s+/)[0] ?? "";

/**
 * Two-line rows of documents, the one look of a paper wherever it is listed: the title, then the muted "dosya · müvekkil · tür";
 * at the right the status chip the Belge window shows, who and when, and a menu of what can be done. A row opens the Belge
 * window when the session holds its draft, else the file in Drive. Removing a record never touches the Drive file.
 */
export function BelgeSatirlari({ satirlar, bugun, taslaklar, secili: acikSatir, onSec }: { satirlar: readonly BelgeSatiri[]; bugun: string; taslaklar: readonly Taslak[]; secili?: string | null; onSec?: (s: BelgeSatiri) => void }) {
  const [acik, setAcik] = useState<{ eylem: BelgeEylem; no: string } | null>(null);
  const secili = satirlar.find((s) => acik && s.kayitNo === acik.no);
  return (
    <>
      <div className="dl2-satirlar">
        {satirlar.map((s) => {
          const t = satirinTaslagi(s, taslaklar);
          const drive = s.driveId ? dosyaAdresi(s.driveId) : "";
          const pencere = t ? `#belgeler?b=${encodeURIComponent(t.id)}` : "";
          const kayitli = s.kayitNo !== null;
          const ac = (
            <>
              <span className="dl2-l1">{kayitli ? belgeBasligi(s.ad, s.muvekkil) : s.ad}</span>
              <span className="dl2-l2"><Ayrik parcalar={kayitli ? belgeMeta(s) : [s.dosyaEtiketi, s.muvekkil, s.tur]} /></span>
            </>
          );
          // a saved paper opens the preview pane inside the program; the Drive file is one button away
          const onizleme = !pencere && drive && onSec;
          return (
            <div key={s.kayitNo ?? s.taslakId} className={s.kayitNo && s.kayitNo === acikSatir ? "dl2-satir bl-satir bl-secili" : "dl2-satir bl-satir"}>
              <Kutu ton={TON[s.durum]} ikon={belgeIkonu(s.tur)} />
              {pencere ? (
                <a className="dl2-orta bl-ac" href={pencere}>{ac}</a>
              ) : onizleme ? (
                <button type="button" className="dl2-orta bl-ac" aria-pressed={s.kayitNo === acikSatir} onClick={() => onSec(s)}>{ac}</button>
              ) : drive ? (
                <a className="dl2-orta bl-ac" href={drive} target="_blank" rel="noopener">{ac}</a>
              ) : (
                <span className="dl2-orta bl-ac">{ac}</span>
              )}
              <span className="dl2-sag">
                <BelgeDurum d={satirDurumu(s, t)} />
                <Rozet ad={s.kim} />
                {s.neZaman ? <span className="dl2-ts">{gun(s.neZaman)}</span> : null}
                <AcilirMenu etiket="⋯" ad={`${s.ad} işlemleri`} sinif="btn ghost icon">
                  {(kapat) => (
                    <>
                      {pencere ? <MenuOgesi ikon={belgeIkonu(s.tur)} href={pencere} onClick={kapat}>Aç</MenuOgesi> : null}
                      {drive ? <MenuOgesi ikon={KAYIT_IKONU.drive} href={drive} yeniSekme onClick={kapat}>Drive’da aç</MenuOgesi> : null}
                      {s.kayitNo && s.durum === "Taslak" ? (
                        <MenuOgesi ikon={EYLEM_IKONU.tamamla} onClick={() => { kapat(); setAcik({ eylem: "sunuldu", no: s.kayitNo ?? "" }); }}>Sunuldu olarak işaretle</MenuOgesi>
                      ) : null}
                      {s.kayitNo ? <MenuOgesi ikon={EYLEM_IKONU.duzenle} onClick={() => { kapat(); setAcik({ eylem: "duzelt", no: s.kayitNo ?? "" }); }}>Bilgisini düzelt</MenuOgesi> : null}
                      {s.kayitNo && s.taslakVar ? (
                        <>
                          <MenuAyirac />
                          <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setAcik({ eylem: "kaldir", no: s.kayitNo ?? "" }); }}>Kaydı kaldır</MenuOgesi>
                        </>
                      ) : null}
                      {!pencere && !drive && !s.kayitNo ? <span className="mi muted">Yapılacak bir şey yok</span> : null}
                    </>
                  )}
                </AcilirMenu>
              </span>
            </div>
          );
        })}
      </div>
      {acik && secili ? <BelgeKayitPenceresi eylem={acik.eylem} satir={secili} bugun={bugun} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}

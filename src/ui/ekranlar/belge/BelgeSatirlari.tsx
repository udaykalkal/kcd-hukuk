import { KisiAvatar } from "../../app/KisiAvatar";
import { useState, type ReactNode } from "react";
import type { Taslak } from "../../../alan/belge/sorgular";
import type { Ton } from "../../../alan/dosya/sorguListe";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { ayrik } from "../dosya/DosyaSatiri";
import { ListeKarti, ListeSatiri } from "../../ds";
import { dosyaAdresi } from "../dosya/DriveListesi";
import { belgeIkonu, EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { BelgeDurum, type BelgeDurumu } from "./BelgeDurum";
import { belgeBasligi, belgeMeta } from "./belgeBaslik";
import { BelgeKayitPenceresi, type BelgeEylem } from "./BelgeKayitFormlari";

const TON: Record<BelgeSatiri["durum"], Ton> = { Kaydedilmedi: "kum", Taslak: "deniz", Gönderildi: "yaprak" };

/** The session's draft a row stands for: an unsaved row is its draft; a saved row is the draft last saved under that file name. */
function satirinTaslagi(s: BelgeSatiri, taslaklar: readonly Taslak[]): Taslak | undefined {
  return s.taslakId ? taslaklar.find((t) => t.id === s.taslakId) : taslaklar.find((t) => t.drive && (t.drive.id ? t.drive.id === s.driveId : t.drive.ad === s.ad && t.dosyaNo === (s.dosya ?? "")));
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
export function BelgeSatirlari({ satirlar, bugun, taslaklar, secili: acikSatir, onSec, baslik }: { satirlar: readonly BelgeSatiri[]; bugun: string; taslaklar: readonly Taslak[]; secili?: string | null; onSec?: (s: BelgeSatiri) => void; /** A title in the card's header (a record page's section). */ baslik?: ReactNode }) {
  const [acik, setAcik] = useState<{ eylem: BelgeEylem; no: string } | null>(null);
  const secili = satirlar.find((s) => acik && s.kayitNo === acik.no);
  return (
    <>
      <ListeKarti etiket="Belgeler" baslik={baslik}>
        {satirlar.map((s) => {
          const t = satirinTaslagi(s, taslaklar);
          const drive = s.driveId ? dosyaAdresi(s.driveId) : "";
          const pencere = t ? `#belgeler?b=${encodeURIComponent(t.id)}` : "";
          const kayitli = s.kayitNo !== null;
          // a saved paper opens the preview pane inside the program; the Drive file is one button away
          const onizleme = !pencere && drive && onSec ? () => onSec(s) : undefined;
          return (
            <ListeSatiri
              key={s.kayitNo ?? s.taslakId}
              ton={TON[s.durum]}
              baslik={kayitli ? belgeBasligi(s.ad, s.muvekkil) : s.ad}
              alt={ayrik([...(kayitli ? belgeMeta(s) : [s.dosyaEtiketi, s.muvekkil, s.tur]), s.neZaman ? gun(s.neZaman) : ""])}
              sag={<>{s.kim ? <KisiAvatar kisi={s.kim} boyut="sm" /> : null}<BelgeDurum d={satirDurumu(s, t)} /></>}
              href={pencere || (onizleme ? undefined : drive) || undefined}
              yeniSekme={!pencere && !onizleme && Boolean(drive)}
              onClick={pencere ? undefined : onizleme}
              secili={onizleme ? s.kayitNo === acikSatir : undefined}
              eylemler={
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
              }
            />
          );
        })}
      </ListeKarti>
      {acik && secili ? <BelgeKayitPenceresi eylem={acik.eylem} satir={secili} bugun={bugun} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}

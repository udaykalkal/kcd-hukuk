import { KisiAvatar, KisiEtiketi } from "../../app/KisiAvatar";
import { useState, type ReactNode } from "react";
import type { Taslak } from "../../../alan/belge/sorgular";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { ayrik } from "../dosya/DosyaSatiri";
import { SatirBuroIsareti } from "../ortak/Buro";
import { BasHarfler, IkiSatir, ListeKarti, ListeSatiri, Tablo, tintOf, type TabloSutun } from "../../ds";
import { dosyaAdresi } from "../dosya/DriveListesi";
import { belgeIkonu, EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { BelgeDurum, BelgeDurumRozeti, type BelgeDurumu } from "./BelgeDurum";
import { belgeBasligi, belgeMeta } from "./belgeBaslik";
import { BelgeKayitPenceresi, type BelgeEylem } from "./BelgeKayitFormlari";


/** The session's draft a row stands for: an unsaved row is its draft; a saved row is the draft last saved under that file name. */
function satirinTaslagi(s: BelgeSatiri, taslaklar: readonly Taslak[]): Taslak | undefined {
  return s.taslakId ? taslaklar.find((t) => t.id === s.taslakId) : taslaklar.find((t) => t.drive && (t.drive.id ? t.drive.id === s.driveId : t.drive.ad === s.ad && t.dosyaNo === (s.dosya ?? "")));
}

export function satirDurumu(s: BelgeSatiri, t: Taslak | undefined): BelgeDurumu {
  if (s.durum === "Gönderildi") return { tur: "sunuldu", kanal: s.kanal ?? "", tarih: s.gonderim ?? "" };
  if (s.durum === "Taslak") return { tur: "drive", no: s.surum };
  return t?.degisti ? { tur: "kaydedilmedi", degisti: t.degisti } : { tur: "kaydedilmedi" };
}


/** The ⋯ menu of a paper's row: what can be done with it. Removing a record never touches the Drive file. */
export function BelgeSatirMenusu({ s, pencere, drive, onAc }: { s: BelgeSatiri; pencere: string; drive: string; onAc: (a: { eylem: BelgeEylem; no: string }) => void }) {
  const setAcik = onAc;
  return (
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
                          <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setAcik({ eylem: "kaldir", no: s.kayitNo ?? "" }); }}>Sil</MenuOgesi>
                        </>
                      ) : null}
                      {!s.kayitNo && s.taslakId ? (
                        <>
                          <MenuAyirac />
                          <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setAcik({ eylem: "taslak", no: s.taslakId ?? "" }); }}>Taslağı sil</MenuOgesi>
                        </>
                      ) : null}
                      {!pencere && !drive && !s.kayitNo && !s.taslakId ? <span className="mi muted">Yapılacak bir şey yok</span> : null}
                    </>
                  )}
                </AcilirMenu>
  );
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
  const secili = satirlar.find((s) => acik && (s.kayitNo ?? s.taslakId) === acik.no);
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
              ton="tas"
              sinif="ls-serit-yok"
              baslik={kayitli ? belgeBasligi(s.ad, s.muvekkil) : s.ad}
              alt={ayrik([...(kayitli ? belgeMeta(s) : [s.dosyaEtiketi, s.muvekkil, s.tur]), s.neZaman ? gun(s.neZaman) : ""])}
              sag={<><SatirBuroIsareti dosya={s.dosya} />{s.kim ? <KisiAvatar kisi={s.kim} boyut="sm" /> : null}{s.durum === "Taslak" ? null : <BelgeDurum d={satirDurumu(s, t)} />}</>}
              href={pencere || (onizleme ? undefined : drive) || undefined}
              yeniSekme={!pencere && !onizleme && Boolean(drive)}
              onClick={pencere ? undefined : onizleme}
              secili={onizleme ? s.kayitNo === acikSatir : undefined}
              eylemler={
                <BelgeSatirMenusu s={s} pencere={pencere} drive={drive} onAc={setAcik} />
              }
            />
          );
        })}
      </ListeKarti>
      {acik && secili ? <BelgeKayitPenceresi eylem={acik.eylem} satir={secili} bugun={bugun} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}

/**
 * The papers of the office as one table (`belgeler.png`): the paper with its kind tile and "UDF · 2. sürüm", the file with the
 * client's initials, a state pill, the day it changed and who is responsible. A row opens as the list rows did: the draft's
 * window, the preview, or the Drive file in a new tab; the ⋯ column is the same menu.
 */
export function BelgeTablosu({ satirlar, bugun, taslaklar, onSec }: { satirlar: readonly BelgeSatiri[]; bugun: string; taslaklar: readonly Taslak[]; onSec?: (s: BelgeSatiri) => void }) {
  const [acik, setAcik] = useState<{ eylem: BelgeEylem; no: string } | null>(null);
  const secili = satirlar.find((s) => acik && (s.kayitNo ?? s.taslakId) === acik.no);
  const bilgi = (s: BelgeSatiri) => {
    const t = satirinTaslagi(s, taslaklar);
    const drive = s.driveId ? dosyaAdresi(s.driveId) : "";
    const pencere = t ? `#belgeler?b=${encodeURIComponent(t.id)}` : "";
    return { t, drive, pencere, onizleme: !pencere && drive && onSec ? () => onSec(s) : undefined };
  };
  const ac = (s: BelgeSatiri) => {
    const b = bilgi(s);
    if (b.pencere) location.hash = b.pencere;
    else if (b.onizleme) b.onizleme();
    else if (b.drive) window.open(b.drive, "_blank", "noopener,noreferrer");
  };
  const sutunlar: readonly TabloSutun<BelgeSatiri>[] = [
    {
      id: "belge",
      baslik: "Belge",
      satirBasi: true,
      hucre: (s) => {
        const b = bilgi(s);
        const kayitli = s.kayitNo !== null;
        const baslik = kayitli ? belgeBasligi(s.ad, s.muvekkil) : s.ad;
        const ad = b.pencere ? <a className="bl-tablo-ad" href={b.pencere}>{baslik}</a> : b.onizleme ? <button type="button" className="bl-tablo-ad" onClick={b.onizleme}>{baslik}</button> : b.drive ? <a className="bl-tablo-ad" href={b.drive} target="_blank" rel="noopener noreferrer">{baslik}</a> : <span className="bl-tablo-ad">{baslik}</span>;
        const alt = ayrik([s.tur, s.surum ? `${s.surum}. sürüm` : ""]);
        return <IkiSatir baslik={ad} {...(alt ? { alt } : {})} ikon={belgeIkonu(s.tur)} ton={tintOf(s.tur || s.ad)} />;
      },
    },
    { id: "dosya", baslik: "Dosya", alta: true, hucre: (s) => (s.muvekkil || s.dosyaEtiketi ? <span className="bl-tablo-dosya"><BasHarfler ad={s.muvekkil || s.dosyaEtiketi} ton={tintOf(s.muvekkil || s.dosyaEtiketi)} boyut="sm" />{ayrik([s.muvekkil, s.dosyaEtiketi])} <SatirBuroIsareti dosya={s.dosya} /></span> : null) },
    { id: "durum", baslik: "Durum", alta: true, hucre: (s) => (s.durum === "Taslak" ? null : <BelgeDurumRozeti d={satirDurumu(s, bilgi(s).t)} />) },
    { id: "degisti", baslik: "Değişti", alta: true, hucre: (s) => <span className="num">{s.neZaman ? gun(s.neZaman) : ""}</span> },
    { id: "sorumlu", baslik: "Sorumlu", alta: true, hucre: (s) => (s.kim ? <KisiEtiketi kisi={s.kim} /> : null) },
    { id: "islem", baslik: "", hucre: (s) => { const b = bilgi(s); return <BelgeSatirMenusu s={s} pencere={b.pencere} drive={b.drive} onAc={setAcik} />; } },
  ];
  return (
    <>
      <Tablo ad="belgeler" etiket="Belgeler" sutunlar={sutunlar} satirlar={satirlar} anahtar={(s) => s.kayitNo ?? s.taslakId ?? s.ad} satirAc={ac} satirEylemi="Belgeyi aç" sinif="bl-tablo" />
      {acik && secili ? <BelgeKayitPenceresi eylem={acik.eylem} satir={secili} bugun={bugun} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}

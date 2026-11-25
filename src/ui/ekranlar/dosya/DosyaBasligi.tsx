import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { durumTonu } from "../../../alan/dosya/sorguListe";
import { gorunenEsas, gorunenMahkeme, tarafKisa } from "../../../alan/yazim/sorgular";
import { useYeni } from "../../app/yeniBaglam";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { AsamaCubugu } from "./AsamaCubugu";
import { klasorAdresi } from "./DriveListesi";
import { ASAMA_ADIMLARI } from "../../../alan/dosya/sorguAsama";
import { LISTE_SEKME, TUR_AD } from "./dosyaTur";
import { useKlasoruAc } from "./KlasoruSimdiAc";
import type { SiraSatiri } from "./siradaki";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

/** What "+ Ekle" offers on a dosya: the kinds of the Yeni window that can be tied to a dosya, with this dosya already chosen. */
const EKLENEBILIR = ["Duruşma", "Süre", "Görev", "Toplantı", "Not", "Tahsilat", "Masraf"] as const;

const EKLE_IKONU = { Duruşma: KAYIT_IKONU.durusma, Süre: KAYIT_IKONU.sure, Görev: KAYIT_IKONU.gorev, Toplantı: KAYIT_IKONU.toplanti, Not: KAYIT_IKONU.not, Tahsilat: KAYIT_IKONU.tahsilat, Masraf: KAYIT_IKONU.masraf } as const;

export interface DosyaBasligiGirdi {
  tur: DosyaTur;
  satir: Record<string, string>;
  kayit: string;
  /** The müvekkil's own page, when the record is found. */
  muvekkilNo: string;
  /** A hearing of today whose hour has passed with no result. */
  bekleyen: SiraSatiri | undefined;
  /** The next thing still ahead. */
  ilk: SiraSatiri | undefined;
  asama: { gecerli: string; girilmis: boolean };
  kapali: boolean;
  yazabilir: boolean;
  simdi: Date;
  onKapatAc: () => void;
  onMuvekkilDegistir: () => void;
  onBirlestir: () => void;
  onGecmis: () => void;
  onYeniBelge: () => void;
}

/**
 * The compact header of a dosya page, kept in view while the page scrolls: the parties as the title, the court and subject
 * under it, the chips, the stepper, the next date and the actions. The tabs sit directly under it (the page draws them).
 */
export function DosyaBasligi({ g }: { g: DosyaBasligiGirdi }) {
  const yeni = useYeni();
  const klasor = useKlasoruAc({ dosya: g.kayit });
  const h = (alan: string): string => g.satir[alan] ?? "";
  const drive = h("drive");
  const durum = h("durum");
  const muvekkil = tarafKisa(h("muvekkil"));
  const karsi = tarafKisa(h("karsi"));
  const taraflar = [muvekkil, karsi].filter(Boolean);
  // the subject is not a title: only a dosya with no parties falls back to it
  const konu = h("konu");
  const baslik = taraflar.length ? taraflar.join(" – ") : konu || g.kayit;
  const mahkeme = gorunenMahkeme(h("merci"));
  const esas = gorunenEsas(h("esas"));
  const altKonu = taraflar.length ? konu : "";
  const sekmeAdi = LISTE_SEKME[g.tur];
  const yaz = g.yazabilir ? undefined : YAZMA_KAPALI;
  return (
    <div className="dyh">
      <div className="dyh-ust">
        <div className="dyh-ad">
          <div className="dyh-crumb small muted">
            <a href="#dosyalar">Dosyalar</a>
            <span aria-hidden="true"> › </span>
            <a href={sekmeAdi === "Davalar" ? "#dosyalar" : `#dosyalar?sekme=${encodeURIComponent(sekmeAdi)}`}>{sekmeAdi}</a>
            <span className="num dyh-no"> · {g.kayit}</span>
          </div>
          <h2 className="dyh-baslik serif">
            {taraflar.length === 0 ? (
              baslik
            ) : (
              <>
                {g.muvekkilNo && muvekkil ? <a href={`#dosyalar?m=${encodeURIComponent(g.muvekkilNo)}`}>{muvekkil}</a> : muvekkil}
                {muvekkil && karsi ? " – " : ""}
                {karsi}
              </>
            )}
          </h2>
          {mahkeme || esas || altKonu ? (
            <p className="dyh-alt">
              {mahkeme}
              {mahkeme && esas ? " · " : ""}
              {esas ? <span className="num">{esas}</span> : null}
              {(mahkeme || esas) && altKonu ? " · " : ""}
              {altKonu}
            </p>
          ) : null}
        </div>
        <div className="dyh-araclar">
          {drive ? <a className="btn" href={klasorAdresi(drive)} target="_blank" rel="noopener">Drive klasörü</a> : null}
          <AcilirMenu etiket="İşlemler" sinif="btn bw-caret">
            {(kapat) => (
              <>
                <MenuOgesi ikon={EYLEM_IKONU.bagla} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onMuvekkilDegistir(); }}>Müvekkili değiştir</MenuOgesi>
                {drive ? (
                  <MenuOgesi ikon={KAYIT_IKONU.drive} href={klasorAdresi(drive)} yeniSekme onClick={() => kapat()}>Klasörü aç</MenuOgesi>
                ) : klasor.uygun ? (
                  <MenuOgesi ikon={KAYIT_IKONU.drive} devre={klasor.calisiyor} onClick={() => { kapat(); void klasor.ac(); }}>Klasörü aç</MenuOgesi>
                ) : null}
                <MenuOgesi ikon={EYLEM_IKONU.birlestir} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onBirlestir(); }}>Dosyayı birleştir</MenuOgesi>
                <MenuOgesi ikon="saat" onClick={() => { kapat(); g.onGecmis(); }}>Geçmişi gör</MenuOgesi>
                <MenuAyirac />
                {g.kapali ? (
                  <MenuOgesi ikon={EYLEM_IKONU.yenile} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onKapatAc(); }}>Yeniden aç</MenuOgesi>
                ) : (
                  <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onKapatAc(); }}>Kapat</MenuOgesi>
                )}
              </>
            )}
          </AcilirMenu>
          <AcilirMenu etiket="+ Ekle" sinif="btn primary bw-caret" devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})}>
            {(kapat) => (
              <>
                {EKLENEBILIR.map((k) => (
                  <MenuOgesi key={k} ikon={EKLE_IKONU[k]} onClick={() => { kapat(); yeni.ac(k, { dosya: g.kayit }); }}>{k}</MenuOgesi>
                ))}
                <MenuOgesi ikon={KAYIT_IKONU.belge} onClick={() => { kapat(); g.onYeniBelge(); }}>Belge</MenuOgesi>
              </>
            )}
          </AcilirMenu>
        </div>
      </div>
      <div className="dyh-satir">
        <div className="dyh-chips">
          <span className="chip">{TUR_AD[g.tur]}</span>
          {h("buro") ? <span className="chip">{h("buro")}</span> : null}
          {durum ? <span className={`dl2-pill dl2-t-${durumTonu(durum)}`}>{durum}</span> : null}
          {h("sorumlu") ? <span className="chip">Sorumlu {h("sorumlu")}</span> : null}
        </div>
        <div className="dyh-sira">
          {g.bekleyen ? (
            <span className="dyh-sira-oge">
              <span className="dy-siradaki dl2-s-bekliyor">{g.bekleyen.ne} · {g.bekleyen.zaman}</span>
              {g.bekleyen.kayit ? <KayitEylemleri tur="durusma" kayitNo={g.bekleyen.kayit} baslik={g.bekleyen.ad ?? g.bekleyen.ne} dosya={g.kayit} simdi={g.simdi} /> : null}
            </span>
          ) : null}
          {g.ilk ? <span className={`dy-siradaki dl2-s-${g.ilk.ton}`}>Sıradaki: {g.ilk.zaman} {g.ilk.ne}</span> : null}
        </div>
      </div>
      {klasor.calisiyor ? <p role="status" className="small muted dyh-not">Drive klasörü açılıyor…</p> : null}
      {klasor.hata ? <p role="alert" className="small dyh-not">{klasor.hata}</p> : null}
      <AsamaCubugu adimlar={ASAMA_ADIMLARI[g.tur]} gecerli={g.asama.gecerli} girilmis={g.asama.girilmis} />
    </div>
  );
}

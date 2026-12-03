import { useEffect, useState } from "react";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { derdestMi } from "../../../alan/dosya/sorguListe";
import { gorunenEsas, gorunenMahkeme, tarafKisa } from "../../../alan/yazim/sorgular";
import { Ikon } from "../../app/Ikon";
import { useYeni } from "../../app/yeniBaglam";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { asamaNotu } from "./asamaNotu";
import { klasorAdresi } from "./DriveListesi";
import { ASAMA_ADIMLARI } from "../../../alan/dosya/sorguAsama";
import { LISTE_SEKME, TUR_AD } from "./dosyaTur";
import { useKlasoruAc } from "./KlasoruSimdiAc";
import type { SiraSatiri } from "./siradaki";
import type { AkilliEylem } from "./akilliEylem";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { AsamaHaplari, Dugme, Kapsul, Kutucuk, Rozet, YanDugme, type ListeTon, type YanKontrol } from "../../ds";
import type { IkonAd } from "../../app/Ikon";
import type { TintAilesi } from "../../ds";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

/** The kind colour of the next thing: a hearing blue, a deadline red, the "sonraki" cell of the sheet neutral. */
const SIRA_TONU: Record<SiraSatiri["tur"], ListeTon> = { durusma: "durusma", sure: "sure", sonraki: "gok" };

/** What the split button's menu ("+ Yeni") offers on a dosya: the kinds of the Yeni window that can be tied to a dosya, with this dosya already chosen. */
const EKLENEBILIR = ["Duruşma", "Süre", "Görev", "Toplantı", "Not", "Tahsilat", "Masraf"] as const;

const EKLE_IKONU = { Duruşma: KAYIT_IKONU.durusma, Süre: KAYIT_IKONU.sure, Görev: KAYIT_IKONU.gorev, Toplantı: KAYIT_IKONU.toplanti, Not: KAYIT_IKONU.not, Tahsilat: KAYIT_IKONU.tahsilat, Masraf: KAYIT_IKONU.masraf } as const;

const TUR_KUTU: Record<DosyaTur, { ikon: IkonAd; ton: TintAilesi }> = {
  dava: { ikon: "mahkeme", ton: "blue" },
  icra: { ikon: "icra", ton: "orange" },
  sorusturma: { ikon: "sorusturma", ton: "teal" },
  arabuluculuk: { ikon: "arabuluculuk", ton: "purple" },
};
const kapandiGoster = (d: string): boolean => /kapan|kesin/i.test(d);

const buyuk = (m: string): string => m.charAt(0).toLocaleUpperCase("tr") + m.slice(1);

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
  /** "Dosyayı düzenle…": müvekkil, sorumlu, büro, durum and tür in one sheet (19-UA-01). */
  onDuzenle: () => void;
  /** "Bilgileri düzenle…": the dosya's own fields (side, dates, notes); it lived as a button in the Bilgiler tab. */
  onBilgiDuzenle: () => void;
  onBirlestir: () => void;
  onKaldir: () => void;
  onAsama: (adim: string) => void;
  onYazdir?: () => void;
  /** The paths the file can go on by (one line each in İşlemler); `onDevam(i)` opens the new file's form for path `i`. */
  devamYollari?: readonly string[];
  onDevam?: (yol: number) => void;
  /** "Hesapla": the calculators that fit this file (at most eight); each opens with the file's own values. */
  hesaplar?: readonly { id: string; ad: string; adres: string }[];
  onRapor?: () => void;
  onYeniBelge: () => void;
  /** An icra file only: opens the form of a debtor's payment. */
  onBorcluOdemesi?: () => void;
  /** The one primary action the fixed rules chose for this file (`akilliEylem`), and what pressing it does. */
  akilli: AkilliEylem;
  onAkilli: (e: AkilliEylem) => void;
  /** On the Özet tab the cards below say the stage and what is next: the line above the tabs keeps only a hearing that waits for its result. */
  ozette?: boolean;
  /** The right panel's show/hide control; absent when the page has no panel. */
  yan: YanKontrol | undefined;
}

/**
 * The compact header of a dosya page, kept in view while the page scrolls: the parties as the title, the court and subject
 * under it, the chips, the stepper, the next date and the actions. The tabs sit directly under it (the page draws them).
 */
export function DosyaBasligi({ g }: { g: DosyaBasligiGirdi }) {
  const [altListe, setAltListe] = useState<null | "yazdir" | "hesap" | "devam">(null);
  // after the list opens, the first line has the focus (the menu only focuses its first line when it opens)
  useEffect(() => {
    if (altListe) document.querySelector<HTMLElement>(".bw-pop [role=\"menuitem\"]")?.focus();
  }, [altListe]);
  const klasor = useKlasoruAc({ dosya: g.kayit });
  const h = (alan: string): string => g.satir[alan] ?? "";
  const drive = h("drive");
  const durum = h("durum");
  const muvekkil = tarafKisa(h("muvekkil"));
  const karsi = tarafKisa(h("karsi"));
  // the client's side, when the file says it (dava, icra, soruşturma)
  const sifat = g.tur === "arabuluculuk" ? "" : h("sifat").trim();
  const taraflar = [muvekkil, karsi].filter(Boolean);
  // the subject is not a title: only a dosya with no parties falls back to it
  const konu = h("konu");
  const baslik = taraflar.length ? taraflar.join(" – ") : konu || g.kayit;
  const mahkeme = gorunenMahkeme(h("merci"));
  const esas = gorunenEsas(h("esas"));
  // icra and arabuluculuk: the kind of takip or dispute, then the subject text
  const konuMetni = h("konuMetni").trim();
  const altKonu = taraflar.length ? [konu, konuMetni && konuMetni !== konu ? konuMetni : ""].filter(Boolean).join(" · ") : "";
  const sekmeAdi = LISTE_SEKME[g.tur];
  const yaz = g.yazabilir ? undefined : YAZMA_KAPALI;
  // the full stage rail lives in the Özet tab (AsamaYeri); above the tabs one short phrase is enough
  const asamaSozu = ASAMA_ADIMLARI[g.tur].includes(g.asama.gecerli) ? `Aşama: ${g.asama.gecerli}` : g.kapali ? asamaNotu({ kapali: true, alanVar: true, neden: h("kapanisNedeni") }) : undefined;
  return (
    <div className="dyh">
      <div className="dyh-kafa">
      <div className="dyh-ust">
        <div className="dyh-ad">
          <a className="dyh-geri" href={sekmeAdi === "Davalar" ? "#dosyalar" : `#dosyalar?sekme=${encodeURIComponent(sekmeAdi)}`}>
            <Ikon ad="chevL" sm />
            Dosyalar
          </a>
          <p className="dyh-numara">
            <Kutucuk ikon={TUR_KUTU[g.tur].ikon} ton={TUR_KUTU[g.tur].ton} boyut="sm" />
            <span className="num">{[g.kayit, TUR_AD[g.tur], esas].filter(Boolean).join(" · ")}</span>
            {durum && !derdestMi(durum) ? <Rozet ton={kapandiGoster(durum) ? "grey" : "blue"}>{durum}</Rozet> : null}
          </p>
          <h2 className="dyh-baslik">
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
          {mahkeme || altKonu || sifat ? (
            <p className="dyh-alt">
              {mahkeme}
              {mahkeme && altKonu ? " · " : ""}
              {altKonu}
              {sifat ? <> <Rozet ton="blue">{sifat}</Rozet></> : null}
            </p>
          ) : null}
        </div>
        <div className="dyh-araclar">
          {/* the Asistan button is hidden while its panel is open (the panel has its own handle to fold it) */}
          {g.yan && !(g.yan.yanYana && g.yan.acik) ? <YanDugme kontrol={g.yan} ad="Asistan" etiketli /> : null}
          {g.onRapor ? <Dugme tur="cerceveli" onClick={g.onRapor}>Müvekkil raporu</Dugme> : null}
          <AcilirMenu etiket="İşlemler" ikon="more" kisaAd="İşlemler" sinif="btn icon dyh-daha" baslik="İşlemler" onKapandi={() => setAltListe(null)}>
            {(kapat) => altListe ? (
              // a second small list (Yazdır, Hesapla, Devam dosyası aç); the first line goes back
              <>
                <MenuOgesi ikon="chevL" onClick={() => setAltListe(null)}>{{ yazdir: "Yazdır", hesap: "Hesapla", devam: "Devam dosyası aç" }[altListe]}</MenuOgesi>
                <MenuAyirac />
                {altListe === "hesap" ? g.hesaplar?.map((h) => <MenuOgesi key={h.id} ikon="hesap" href={h.adres} onClick={() => kapat()}>{h.ad}</MenuOgesi>) : null}
                {altListe === "yazdir" ? (
                  <>
                    {g.onRapor ? <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); g.onRapor?.(); }}>Müvekkil raporu</MenuOgesi> : null}
                    {g.onYazdir ? <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); g.onYazdir?.(); }}>Özeti yazdır</MenuOgesi> : null}
                  </>
                ) : null}
                {altListe === "devam" ? g.devamYollari?.map((etiket, i) => <MenuOgesi key={etiket} ikon="folder" onClick={() => { kapat(); g.onDevam?.(i); }}>{etiket}</MenuOgesi>) : null}
              </>
            ) : (
              <>
                <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onDuzenle(); }}>Dosyayı düzenle…</MenuOgesi>
                <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onBilgiDuzenle(); }}>Bilgileri düzenle…</MenuOgesi>
                {g.onYazdir ? <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); g.onYazdir?.(); }}>Özeti yazdır</MenuOgesi> : null}
                {g.hesaplar?.length ? <MenuOgesi ikon="hesap" onClick={() => setAltListe("hesap")}>Hesapla</MenuOgesi> : null}
                {g.onDevam ? ((g.devamYollari?.length ?? 0) > 1 ? <MenuOgesi ikon="folder" devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => setAltListe("devam")}>Devam dosyası aç</MenuOgesi> : <MenuOgesi ikon="folder" devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onDevam?.(0); }}>Devam dosyası aç</MenuOgesi>) : null}
                {/* with a linked folder the "Drive klasörü" button is on the page; on a phone that button is hidden, so the menu keeps the place (19-UA-01) */}
                {drive ? <MenuOgesi ikon={KAYIT_IKONU.drive} href={klasorAdresi(drive)} yeniSekme onClick={() => kapat()}>Drive klasörü</MenuOgesi> : klasor.uygun ? (
                  <MenuOgesi ikon={KAYIT_IKONU.drive} devre={klasor.calisiyor} onClick={() => { kapat(); void klasor.ac(); }}>Klasörü aç</MenuOgesi>
                ) : null}
                <MenuOgesi ikon={EYLEM_IKONU.birlestir} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onBirlestir(); }}>Dosyayı birleştir</MenuOgesi>
                <MenuAyirac />
                {g.kapali ? (
                  <MenuOgesi ikon={EYLEM_IKONU.yenile} devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onKapatAc(); }}>Yeniden aç</MenuOgesi>
                ) : (
                  <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onKapatAc(); }}>Dosyayı kapat</MenuOgesi>
                )}
                <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})} onClick={() => { kapat(); g.onKaldir(); }}>Yanlış açılan dosyayı kaldır</MenuOgesi>
              </>
            )}
          </AcilirMenu>
          {/* the file's one filled button (the smart action) and the add menu: on every tab, at the right of the header */}
          <DosyaYeniEylemleri g={g} />
        </div>
      </div>
      </div>
      {(g.bekleyen && !g.ozette) || (!g.ozette && (g.ilk || asamaSozu)) ? (
        <div className="dyh-satir">
          {asamaSozu && !g.ozette ? <span className="dyh-asama">{asamaSozu}</span> : null}
          {g.bekleyen ? (
            <span className="dyh-siradaki dyh-bekliyor">
              <span className="dyh-ne">{g.bekleyen.ne}</span>
              <span className="muted">{[buyuk(g.bekleyen.zaman), g.bekleyen.alt].filter(Boolean).join(" · ")}</span>
              {g.bekleyen.kayit ? <KayitEylemleri tur="durusma" kayitNo={g.bekleyen.kayit} baslik={g.bekleyen.ad ?? g.bekleyen.ne} dosya={g.kayit} simdi={g.simdi} /> : null}
            </span>
          ) : g.ilk && !g.ozette ? (
            <span className="dyh-siradaki">
              <span className="dyh-ne">{`Sıradaki: ${g.ilk.ne}`}</span>
              <Kapsul ton={SIRA_TONU[g.ilk.tur]}>{buyuk(g.ilk.zaman)}</Kapsul>
            </span>
          ) : null}
        </div>
      ) : null}
      {klasor.calisiyor ? <p role="status" className="small muted dyh-not">Drive klasörü açılıyor…</p> : null}
      {klasor.hata ? <p role="alert" className="small dyh-not">{klasor.hata}</p> : null}
    </div>
  );
}

/**
 * The file's one filled button (what the fixed rules chose: "Sonucu gir", "Belge hazırla"…) and the add menu (the kinds that can be
 * tied to this file). They sit at the right end of the page header, so every tab reaches them.
 */
export function DosyaYeniEylemleri({ g }: { g: DosyaBasligiGirdi }) {
  const yeni = useYeni();
  const yaz = g.yazabilir ? undefined : YAZMA_KAPALI;
  return (
        <span className="dyh-bolunmus">
            {g.akilli.tur === "devam" && (g.devamYollari?.length ?? 0) > 1 ? (
              // a decided file can go on in more than one way: the primary button asks which
              <AcilirMenu etiket={g.akilli.etiket} sinif="btn primary dyh-ana" devre={!g.yazabilir} {...(yaz ? { baslik: yaz } : {})}>
                {(kapat) => g.devamYollari?.map((etiket, i) => <MenuOgesi key={etiket} ikon="folder" onClick={() => { kapat(); g.onDevam?.(i); }}>{etiket}</MenuOgesi>)}
              </AcilirMenu>
            ) : g.akilli.tur !== "yeni" ? (
              <button type="button" className="btn primary dyh-ana" disabled={!g.yazabilir} {...(yaz ? { title: yaz } : {})} onClick={() => g.onAkilli(g.akilli)}>{g.akilli.etiket}</button>
            ) : null}
            <AcilirMenu etiket={g.akilli.tur === "yeni" ? "+ Yeni" : "Başka ekle"} {...(g.akilli.tur === "yeni" ? {} : { ikon: "chevD" as const })} sinif={g.akilli.tur === "yeni" ? "btn primary bw-caret dyh-ana" : "btn primary icon dyh-ek"} devre={!g.yazabilir} baslik={yaz ?? (g.akilli.tur === "yeni" ? "+ Yeni" : "Başka ekle")}>
              {(kapat) => (
                <>
                  {EKLENEBILIR.map((k) => (
                    <MenuOgesi key={k} ikon={EKLE_IKONU[k]} onClick={() => { kapat(); yeni.ac(k, { dosya: g.kayit }); }}>{k}</MenuOgesi>
                  ))}
                  <MenuOgesi ikon={KAYIT_IKONU.belge} onClick={() => { kapat(); g.onYeniBelge(); }}>Belge</MenuOgesi>
                  {g.onBorcluOdemesi ? <MenuOgesi ikon="tahsilat" onClick={() => { kapat(); g.onBorcluOdemesi?.(); }}>Borçlu ödemesi</MenuOgesi> : null}
                </>
              )}
            </AcilirMenu>
          </span>
  );
}

/**
 * The stage of a dosya as ONE slim line (release 2.21): "Aşama", the stage pills (finished green with a tick, current blue,
 * not started grey) and "Değiştir". It is the first card of the Özet tab; the header above the tabs keeps no stage phrase.
 */
export function AsamaYeri({ g }: { g: Pick<DosyaBasligiGirdi, "tur" | "satir" | "asama" | "kapali" | "yazabilir" | "onAsama"> & { onDegistir: () => void } }) {
  const neden = g.satir["kapanisNedeni"] ?? "";
  const not = asamaNotu({ kapali: g.kapali, alanVar: "asama" in g.satir, neden });
  const adimlar = ASAMA_ADIMLARI[g.tur];
  const sira = adimlar.indexOf(g.asama.gecerli);
  // a closed file with no known step reads as all finished; an unknown stage of an open file as none started
  const simdiki = sira >= 0 ? g.asama.gecerli : g.kapali ? "__kapali" : null;
  const asamalar = adimlar.map((ad, i) => ({ id: ad, ad: sira < 0 || i < sira ? ad : `${i + 1} · ${ad}` }));
  const degisebilir = g.yazabilir && !g.kapali && "asama" in g.satir;
  return (
    <section className="dy-asama-yer" aria-label="Aşama">
      <span className="dy-asama-ad">Aşama</span>
      <AsamaHaplari asamalar={asamalar} simdiki={simdiki} />
      {sira < 0 && !g.kapali ? <span className="dy-asama-not small">{g.asama.girilmis ? "Aşama belli değil" : "Aşama girilmemiş"}</span> : null}
      {not ? <span className="dy-asama-not small">{not}</span> : null}
      {degisebilir ? <button type="button" className="btn link dy-asama-degistir" onClick={g.onDegistir}>Değiştir</button> : null}
    </section>
  );
}

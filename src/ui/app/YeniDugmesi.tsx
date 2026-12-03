import { AcilirMenu } from "../ekranlar/ortak/AcilirMenu";
import { MenuAyirici, MenuBasligi, MenuSatiri } from "../ds";
import { KALEMLER, KALEM_TONU, YENI_GRUPLARI } from "./YeniMenu";
import type { Yer } from "./rota";

/** The kind a page is about: the menu offers it first when the lawyer is on that page (Dosyalar → Dosya, Mali → Tahsilat …). */
export const SAYFANIN_KALEMI: Partial<Record<Yer, string>> = {
  dosyalar: "Dosya",
  muvekkiller: "Müvekkil",
  mali: "Tahsilat",
  takvim: "Duruşma",
  belgeler: "Belge",
};

/** The attribute the shell finds the visible "Yeni" button by (`n`, ⌘K): the side menu's on a computer, the tab bar's ＋ on a phone. */
export const YENI_ISARETI = "data-yeni";

/**
 * The one filled "Yeni": a button in the side menu under "Ara veya komut" (a round ＋ when the menu shows icons only), and the ＋ of the
 * phone's tab bar. It opens a menu of the thirteen kinds under three small headings with tinted tiles (`pencereler/menuler.png`),
 * the page's own kind first. A kind then opens its own form window (`YeniMenu` with the kind given), so the lawyer never meets a
 * second grid. `onSec` gets the kind's name. `yer` is the page the lawyer is on.
 */
export function YeniDugmesi({ onSec, yer, tur = "yan", muvekkilIcin = false }: {
  /** The kind chosen; `buMuvekkil` true when it is the client page's "Dosya · bu müvekkil için". */
  onSec: (kalem: string, buMuvekkil?: boolean) => void;
  yer?: Yer | undefined;
  /** "yan" the side menu's button, "fab" the ＋ of the phone's tab bar. */
  tur?: "yan" | "fab";
  /** On a client's page: the first line is a file for that client (2.21.1: the page has no create button of its own). */
  muvekkilIcin?: boolean;
}) {
  const ilk = muvekkilIcin ? "Dosya" : yer ? SAYFANIN_KALEMI[yer] : undefined;
  const ilkAd = muvekkilIcin ? "Dosya · bu müvekkil için" : ilk;
  const ilkKalem = ilk ? KALEMLER.find((k) => k.ad === ilk) : undefined;
  const sinif = tur === "fab" ? "fab" : "btn primary yeni-dugme";
  return (
    <AcilirMenu etiket="Yeni" baslik="Yeni" ad="Yeni" ikon="plus" {...(tur === "fab" ? {} : { kisaAd: "Yeni" })} sinif={sinif} hiza="sol" yanAttr={{ [YENI_ISARETI]: tur }}>
      {(kapat) => (
        <div className="yeni-menu">
          {ilkKalem ? (
            <>
              <MenuSatiri key={ilkKalem.ad} ad={ilkAd ?? ilkKalem.ad} ikon={ilkKalem.ikon} ton={KALEM_TONU[ilkKalem.ad] ?? "blue"} onClick={() => { kapat(); if (muvekkilIcin) onSec(ilkKalem.ad, true); else onSec(ilkKalem.ad); }} />
              <MenuAyirici />
            </>
          ) : null}
          {YENI_GRUPLARI.filter((g) => KALEMLER.some((k) => k.grup === g && k.ad !== ilkKalem?.ad)).map((g) => (
            <div key={g} role="group" aria-label={g}>
              <MenuBasligi>{g}</MenuBasligi>
              {KALEMLER.filter((k) => k.grup === g && k.ad !== ilkKalem?.ad).map((k) => (
                <MenuSatiri key={k.ad} ad={k.ad} ikon={k.ikon} ton={KALEM_TONU[k.ad] ?? "blue"} onClick={() => { kapat(); onSec(k.ad); }} />
              ))}
            </div>
          ))}
        </div>
      )}
    </AcilirMenu>
  );
}

import type { ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";
import { EYLEM_IKONU } from "../ikonHaritasi";
import { altCubuk } from "./olcu";

/**
 * The kinds of button (release 2.21, the sheet `dugmeler.png`). One filled button per window or screen is a rule: a `Pencere`
 * warns in development when it holds two (`dolu` and `tehlikeDolu` count).
 * - `dolu` the one main step · `acik` tinted, the second step · `cerceveli` the everyday button (Vazgeç, Kopyala, Yazdır; the default)
 * - `yazi` a small action inside a sentence or at a line's end (Geri al) · `tehlike` tinted red · `tehlikeDolu` filled red, only the one
 *   button of a confirmation, named for what it does ("Dosyayı kapat") · `simge` icon only (needs `etiket`) · `menu` opens a menu.
 * Heights 32 (28 with `kucuk`) on a computer, 44 on a phone.
 */
export type DugmeTuru = "dolu" | "acik" | "cerceveli" | "yazi" | "tehlike" | "tehlikeDolu" | "simge" | "menu";
const DUGME_SINIFI: Record<DugmeTuru, string> = {
  dolu: "btn primary",
  acik: "btn tint",
  cerceveli: "btn",
  yazi: "btn link",
  tehlike: "btn danger",
  tehlikeDolu: "btn danger dolu",
  simge: "btn ghost icon",
  menu: "btn acilir",
};

/** A control that cannot submit a form. Uses the shared button classes. */
export function Dugme({ children, disabled, onClick, ikon, tur = "cerceveli", kucuk = false, calisiyor = false, etiket, sinif }: { children?: ReactNode; disabled?: boolean; onClick: () => void; /** An icon before the words (from `ikonHaritasi`); the only content of a `simge` button. */ ikon?: IkonAd; tur?: DugmeTuru; kucuk?: boolean; /** Busy: a small spinner, the words say what is happening ("Kaydediliyor"); the button cannot be pressed again. */ calisiyor?: boolean; /** The spoken name and the tip of a button with no words (`simge`). */ etiket?: string; sinif?: string }) {
  return (
    <button type="button" className={`${DUGME_SINIFI[tur]}${kucuk ? " sm" : ""}${sinif ? ` ${sinif}` : ""}`} disabled={disabled || calisiyor} aria-busy={calisiyor || undefined} {...(etiket ? { "aria-label": etiket, title: etiket } : {})} onClick={onClick}>
      {ikon ? <Ikon ad={ikon} /> : null}
      {children}
    </button>
  );
}

/** Why a button is dimmed, in words next to it (a hover tip does not exist on a phone). Drawn only while the reason holds. */
export function NedenSatiri({ neden }: { neden?: string | undefined }) {
  return neden ? <span className="small muted neden-satiri">{neden}</span> : null;
}

/** Empty and filtered-empty are different sentences. */
export function BosDurum({ tur, eylem }: { tur: "bos" | "suzulmus"; eylem?: string }) {
  if (tur === "suzulmus") return <p role="status">Bu filtreyle kayıt yok</p>;
  return <p role="status">Kayıt yok. {eylem}</p>;
}

/**
 * The one empty state: one plain line that says what is not there yet and, if the lawyer can do something about it, one
 * action (a button, or a link when `adres` is given). No heading, no picture, never a row that only says "boş". `boyut="satir"`
 * is the quiet version inside a card or a list; the default fills a page's content area.
 */
export function BosAlan({ metin, eylem, boyut = "sayfa" }: { metin: string; eylem?: { ad: string; onClick: () => void } | { ad: string; adres: string }; boyut?: "sayfa" | "satir" }) {
  return (
    <div className={`bos-alan${boyut === "satir" ? " satir" : ""}`} role="status">
      <p>{metin}</p>
      {eylem ? ("adres" in eylem ? <a className="btn sm" href={eylem.adres}>{eylem.ad}</a> : <button type="button" className="btn sm" onClick={eylem.onClick}>{eylem.ad}</button>) : null}
    </div>
  );
}

/** One inline reason and one retry. This is not a browser dialog. */
export function HataKutu({ neden, onRetry }: { neden: string; onRetry: () => void }) {
  return (
    <div className="banner" role="alert">
      <span>{neden}</span>
      <Dugme ikon={EYLEM_IKONU.yenile} onClick={onRetry}>Yeniden dene</Dugme>
    </div>
  );
}

/** A counter is an em dash until the table is connected. */
export function Sayac({ bagli, n }: { bagli: boolean; n: number }) {
  return <p role="status">{bagli ? String(n) : "—"}</p>;
}

/** The gallery shows the parts. It holds no office rows. */
export function Galeri() {
  return (
    <div>
      <p role="status">{altCubuk(599) ? "Alt çubuk" : "Ray"}</p>
      <Dugme onClick={() => undefined}>Kaydet</Dugme>
      <BosDurum tur="suzulmus" />
      <HataKutu neden="Büro kayıtlarına ulaşılamadı" onRetry={() => undefined} />
      <Sayac bagli={false} n={0} />
    </div>
  );
}

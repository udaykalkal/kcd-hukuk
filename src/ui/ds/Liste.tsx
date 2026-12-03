import { MetaSatiri } from "./MetaSatiri";
import { Children, useRef, type DragEvent, type ReactNode } from "react";
import { useSanal } from "./sanal";

/**
 * The one list of the app: every row of a list lives in ONE white card, rows are split by
 * hairlines, each row has a 4 px rounded bar on the left in its kind's colour, a title, a grey second line and, at the right,
 * a tinted capsule with the kind or the next thing. Bugün, Dosyalar, Müvekkiller, Belgeler, the Takvim list, Mali rows on a
 * phone and the Eşleşmemiş groups all draw through these parts.
 */

/** A kind of the calendar (one colour map with Google Calendar), a named tone, or the look's accent. */
export type ListeTon = "durusma" | "sure" | "gorev" | "toplanti" | "arabuluculuk" | "deniz" | "kiremit" | "kum" | "gok" | "gul" | "yaprak" | "tas" | "accent";

/** A tinted capsule: the colour at 10 % behind the words in the same colour (liste.css). */
export function Kapsul({ ton, children, baslik }: { ton: ListeTon; children: ReactNode; baslik?: string | undefined }) {
  return (
    <span className={`kapsul t-${ton}`} title={baslik}>
      {children}
    </span>
  );
}

/** The mark of a card only a yönetici sees. */
export function YoneticiIsareti() {
  return <span className="yonetici-isareti">Yönetici</span>;
}

/** The card that holds the rows. `baslik` (17 semibold) and `bilgi` (grey, right) make the optional header ("Bugün" · "25 Kasım"). */
export function ListeKarti({ baslik, bilgi, etiket, children, sinif, yalnizYonetici, son }: { /** The card's quiet last line, inside the card under its rows. */ son?: ReactNode; yalnizYonetici?: boolean; baslik?: ReactNode; bilgi?: ReactNode; /** The list's spoken name when there is no visible title. */ etiket?: string | undefined; children: ReactNode; sinif?: string | undefined }) {
  const satirlar = Children.toArray(children);
  const ul = useRef<HTMLUListElement>(null);
  // a long list draws only the rows on screen (5.13)
  const s = useSanal(satirlar.length, ul);
  return (
    <section className={sinif ? `lk ${sinif}` : "lk"} aria-label={etiket}>
      {baslik || bilgi ? (
        <header className="lk-h">
          {baslik ? <h3 className="lk-t">{baslik}</h3> : null}
          {yalnizYonetici ? <YoneticiIsareti /> : null}
          {bilgi ? <span className="lk-b">{bilgi}</span> : null}
        </header>
      ) : null}
      <ul className="lk-l" ref={ul} onKeyDown={s.etkin ? s.tus : undefined}>
        {s.etkin ? (
          <>
            <li aria-hidden="true" data-bosluk="" className="lk-bosluk" style={{ height: s.ust }} />
            {satirlar.slice(s.bas, s.son)}
            <li aria-hidden="true" data-bosluk="" className="lk-bosluk" style={{ height: s.alt }} />
          </>
        ) : (
          children
        )}
      </ul>
      {son ? <p className="lk-son">{son}</p> : null}
    </section>
  );
}

/**
 * One row. `href` makes the row a link, `onClick` a button, neither a plain row. `sag` is the capsule (or any short text at
 * the right); `eylemler` are the row's own controls (a ⋯ menu, a tick), drawn after the capsule and outside the link.
 */
export function ListeSatiri({ ton, baslik, alt, sag, href, yeniSekme = false, izsiz = false, onClick, eylemler, ek, surukle, secili, sinif, etiket, ipucu }: { ton: ListeTon; baslik: ReactNode; alt?: ReactNode; sag?: ReactNode; href?: string | undefined; /** The link opens in a new tab (a Drive file). */ yeniSekme?: boolean; /** With a new tab: no referrer is sent either (a link out to a public site). */ izsiz?: boolean; onClick?: (() => void) | undefined; eylemler?: ReactNode; /** A line of the row's own buttons under the row. */ ek?: ReactNode; /** The row can be dragged onto another place (a decision onto the paper). */ surukle?: ((e: DragEvent<HTMLLIElement>) => void) | undefined; secili?: boolean | undefined; sinif?: string | undefined; /** The row's spoken name when the title alone is not enough. */ etiket?: string | undefined; /** Hover text of the whole row (the record number of a task). */ ipucu?: string | undefined }) {
  const ic = (
    <>
      <span className={`ls-cubuk t-${ton}`} aria-hidden="true" />
      <span className="ls-orta">
        <span className="ls-t">{baslik}</span>
        {alt ? <span className="ls-a">{typeof alt === "string" ? <MetaSatiri metin={alt} /> : alt}</span> : null}
      </span>
      {sag ? <span className="ls-sag">{sag}</span> : null}
    </>
  );
  const ana = href ? (
    <a className="ls-ana" href={href} aria-label={etiket} aria-current={secili ? "true" : undefined} {...(yeniSekme ? { target: "_blank", rel: izsiz ? "noopener noreferrer" : "noopener" } : {})}>
      {ic}
    </a>
  ) : onClick ? (
    <button type="button" className="ls-ana" onClick={onClick} aria-label={etiket} aria-pressed={secili === undefined ? undefined : secili}>
      {ic}
    </button>
  ) : (
    <div className="ls-ana">{ic}</div>
  );
  return (
    <li className={sinif ? `ls ${sinif}` : "ls"} title={ipucu} {...(surukle ? { draggable: true, onDragStart: surukle } : {})}>
      {ana}
      {eylemler ? <span className="ls-e">{eylemler}</span> : null}
      {ek ? <div className="ls-ek">{ek}</div> : null}
    </li>
  );
}

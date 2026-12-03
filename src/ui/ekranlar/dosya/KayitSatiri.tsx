import type { ReactNode } from "react";
import type { IkonAd } from "../../app/Ikon";
import { Kutucuk, MetaSatiri, Rozet, type ListeTon, type TintAilesi } from "../../ds";

/** The tile of each kind of record: its icon and its tint (blue hearing, red deadline, green task, grey note…). One map for every tab. */
const KUTU: Record<ListeTon, { ikon: IkonAd; ton: TintAilesi }> = {
  durusma: { ikon: "calendar", ton: "blue" },
  arabuluculuk: { ikon: "arabuluculuk", ton: "purple" },
  toplanti: { ikon: "users", ton: "teal" },
  sure: { ikon: "saat", ton: "red" },
  gorev: { ikon: "gorev", ton: "green" },
  kum: { ikon: "note", ton: "grey" },
  tas: { ikon: "file", ton: "grey" },
  deniz: { ikon: "file", ton: "blue" },
  gok: { ikon: "calendar", ton: "blue" },
  gul: { ikon: "users", ton: "teal" },
  yaprak: { ikon: "onay", ton: "green" },
  kiremit: { ikon: "tahsilat", ton: "orange" },
  accent: { ikon: "file", ton: "blue" },
};

/**
 * The one row of every record list of a dosya or a client page (release 2.21): a tinted tile for the kind, the title (14 semibold),
 * a grey line under it, the state as a soft pill (`Rozet`) or small avatar at the right, then the record's own controls.
 * It is the old `ListeSatiri` row with the tile in place of the coloured rail, so the lists keep their keys and their menus.
 */
export function KayitSatiri({ ton, ikon, kutuTon, baslik, alt, sag, href, yeniSekme = false, onClick, eylemler, ek, sinif, ipucu }: {
  ton: ListeTon;
  ikon?: IkonAd;
  kutuTon?: TintAilesi;
  baslik: ReactNode;
  alt?: ReactNode;
  sag?: ReactNode;
  href?: string | undefined;
  yeniSekme?: boolean;
  onClick?: (() => void) | undefined;
  eylemler?: ReactNode;
  ek?: ReactNode;
  sinif?: string | undefined;
  ipucu?: string | undefined;
}) {
  const k = KUTU[ton];
  const ic = (
    <>
      <Kutucuk ikon={ikon ?? k.ikon} ton={kutuTon ?? k.ton} />
      <span className="ls-orta">
        <span className="ls-t">{baslik}</span>
        {alt ? <span className="ls-a">{typeof alt === "string" ? <MetaSatiri metin={alt} /> : alt}</span> : null}
      </span>
      {sag ? <span className="ls-sag">{sag}</span> : null}
    </>
  );
  const ana = href ? (
    <a className="ls-ana kr-ana" href={href} {...(yeniSekme ? { target: "_blank", rel: "noopener" } : {})}>{ic}</a>
  ) : onClick ? (
    <button type="button" className="ls-ana kr-ana" onClick={onClick}>{ic}</button>
  ) : (
    <div className="ls-ana kr-ana">{ic}</div>
  );
  return (
    <li className={`ls kr ls-serit-yok${sinif ? ` ${sinif}` : ""}`} title={ipucu}>
      {ana}
      {eylemler ? <span className="ls-e">{eylemler}</span> : null}
      {ek ? <div className="ls-ek">{ek}</div> : null}
    </li>
  );
}

export { Rozet };

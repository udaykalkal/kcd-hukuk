import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Kutucuk } from "./Kutucuk";
import { BasHarfler } from "./Kutucuk";
import type { IkonAd } from "../app/Ikon";
import type { TintAilesi } from "./tint";

/**
 * The cells every table and list of the program is made of (release 2.21). Put them in a `Tablo` column's `hucre` or in a
 * list row: the same pieces, so Bugün, Dosyalar, Müvekkiller and every tab look alike.
 */

/** The first cell of a row: a tile or initials, a two-line name (title 14 semibold, a grey line under it). */
export function IkiSatir({ baslik, alt, kutu, ikon, ton = "blue", harfler }: { baslik: ReactNode; alt?: ReactNode; /** Your own mark; or give `ikon` for a tinted tile or `harfler` (a name) for an initials mark. */ kutu?: ReactNode; ikon?: IkonAd; ton?: TintAilesi; harfler?: string }) {
  return (
    <span className="iki-satir">
      {kutu ?? (ikon ? <Kutucuk ikon={ikon} ton={ton} /> : harfler ? <BasHarfler ad={harfler} ton={ton} /> : null)}
      <span className="iki-satir-metin">
        <span className="iki-satir-baslik">{baslik}</span>
        {alt ? <span className="iki-satir-alt">{alt}</span> : null}
      </span>
    </span>
  );
}

/** A person's small avatar and name on one line (the responsible lawyer). */
export function KisiAdi({ ad, foto }: { ad: string; foto?: string | null | undefined }) {
  return (
    <span className="kisi-adi">
      <Avatar ad={ad} foto={foto} boyut="sm" />
      <span className="kisi-adi-ad">{ad}</span>
    </span>
  );
}

/** A money figure: right-aligned, tabular, with the unit after it. `ton="bad"` for an overdue amount. */
export function Para({ metin, ton }: { metin: string; ton?: "bad" | "good" | undefined }) {
  return <span className={`para-hucre num${ton ? ` para-${ton}` : ""}`}>{metin}</span>;
}

/** A date or a time in tabular figures; `ton="accent"` for today, `"warn"` for a result waiting. Optional second grey line. */
export function TarihHucresi({ metin, alt, ton }: { metin: string; alt?: string | undefined; ton?: "accent" | "warn" | "bad" | undefined }) {
  return (
    <span className="tarih-hucre">
      <span className={`tarih-hucre-ust num${ton ? ` tarih-${ton}` : ""}`}>{metin}</span>
      {alt ? <span className="tarih-hucre-alt">{alt}</span> : null}
    </span>
  );
}

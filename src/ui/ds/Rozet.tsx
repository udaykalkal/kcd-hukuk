import type { ReactNode } from "react";
import type { TintAilesi } from "./tint";

/**
 * A soft pill with a dot: the kind, the stage or the state of a thing ("Dava", "Karar", "Sonuç bekliyor"). The family sets
 * the tint, the words' colour and the dot (tokens.css `--t-*`); orange and red are only for real states. `nokta={false}` draws
 * the pill without its dot (a kind that needs no mark).
 */
export function Rozet({ ton = "grey", nokta = true, children, baslik }: { ton?: TintAilesi; nokta?: boolean; children: ReactNode; baslik?: string | undefined }) {
  return (
    <span className={`rozet tn tn-${ton}`} title={baslik}>
      {nokta ? <i className="rozet-nokta" aria-hidden="true" /> : null}
      <span className="rozet-metin">{children}</span>
    </span>
  );
}

/** A small tinted count ("5" beside a tab or a group name). Zero is drawn in grey; a count that waits for the lawyer takes the tint. */
export function SayiRozeti({ n, ton }: { n: number; ton?: TintAilesi }) {
  return <span className={`sayi-rozeti tn tn-${ton ?? (n === 0 ? "grey" : "blue")}`}>{n.toLocaleString("tr-TR")}</span>;
}

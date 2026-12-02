import type { ReactNode } from "react";
import { ISARET_DESENI, isaretKimligi } from "./kaynakIsareti";

/** What makes the source marks of an answer pressable: the marks that name a read source, the one open now, and the press. */
export interface IsaretBagi {
  bilinen: ReadonlySet<string>;
  acik: string | null;
  sec: (kimlik: string) => void;
}

/** Plain text with its source marks: a known mark is a button, an unknown one stays as written. */
function isaretli(metin: string, anahtar: string, bag: IsaretBagi | undefined): ReactNode[] {
  if (!bag || bag.bilinen.size === 0) return [metin];
  const cikti: ReactNode[] = [];
  let son = 0;
  let n = 0;
  for (const m of metin.matchAll(new RegExp(ISARET_DESENI.source, "g"))) {
    const kimlikler = (m[1] ?? "").split(/[,;]/).map(isaretKimligi);
    if (!kimlikler.some((k) => bag.bilinen.has(k))) continue;
    const yer = m.index ?? 0;
    if (yer > son) cikti.push(metin.slice(son, yer));
    const parcalar: ReactNode[] = ["["];
    kimlikler.forEach((k, j) => {
      if (j) parcalar.push(", ");
      parcalar.push(bag.bilinen.has(k)
        ? <button key={`${anahtar}-${n++}`} type="button" className="btn link ym-isaret" aria-expanded={bag.acik === k} aria-label={`Kaynak ${k}`} onClick={() => bag.sec(k)}>{k}</button>
        : k);
    });
    parcalar.push("]");
    // the brackets and the mark stay together on one line
    cikti.push(<span key={`${anahtar}-g${n++}`} className="ym-isaret-kab">{parcalar}</span>);
    son = yer + m[0].length;
  }
  if (son < metin.length) cikti.push(metin.slice(son));
  return cikti;
}

/** Inline marks of a model answer: **kalın**, *italik* / _italik_, `kod`. Anything else stays as written. */
function satirIci(metin: string, anahtar: string, bag?: IsaretBagi): ReactNode[] {
  const cikti: ReactNode[] = [];
  const desen = /\*\*([^*\n]+)\*\*|(?<![*\w])\*([^*\n]+)\*(?![*\w])|(?<![_\w])_([^_\n]+)_(?![_\w])|`([^`\n]+)`/g;
  let son = 0;
  let n = 0;
  for (const m of metin.matchAll(desen)) {
    const yer = m.index ?? 0;
    if (yer > son) cikti.push(...isaretli(metin.slice(son, yer), `${anahtar}-t${n}`, bag));
    const k = `${anahtar}-${n++}`;
    if (m[1] !== undefined) cikti.push(<strong key={k}>{isaretli(m[1], k, bag)}</strong>);
    else if (m[2] !== undefined || m[3] !== undefined) cikti.push(<em key={k}>{isaretli(m[2] ?? m[3] ?? "", k, bag)}</em>);
    else cikti.push(<code key={k}>{m[4]}</code>);
    son = yer + m[0].length;
  }
  if (son < metin.length) cikti.push(...isaretli(metin.slice(son), `${anahtar}-t${n}`, bag));
  return cikti;
}

type Blok = { tur: "p" | "h"; satirlar: string[] } | { tur: "ul" | "ol"; ogeler: string[]; ilk?: number } | { tur: "hr" };

/** The answer's lines grouped into paragraphs, headings and lists. Pure; exported for its test. */
export function bloklar(metin: string): Blok[] {
  const cikti: Blok[] = [];
  let acik: Blok | null = null;
  const kapat = () => {
    if (acik) cikti.push(acik);
    acik = null;
  };
  for (const ham of metin.replace(/\r\n?/g, "\n").split("\n")) {
    const satir = ham.trimEnd();
    if (!satir.trim()) {
      kapat();
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(satir)) {
      kapat();
      cikti.push({ tur: "hr" });
      continue;
    }
    const baslik = /^\s{0,3}#{1,6}\s+(.*)$/.exec(satir);
    if (baslik) {
      kapat();
      cikti.push({ tur: "h", satirlar: [(baslik[1] ?? "").replace(/\s+#+\s*$/, "")] });
      continue;
    }
    const madde = /^\s*[-*•]\s+(.*)$/.exec(satir);
    const sirali = /^\s*(\d{1,3})[.)]\s+(.*)$/.exec(satir);
    if (madde || sirali) {
      const tur = madde ? "ul" : "ol";
      const oge = (madde ? madde[1] : sirali?.[2]) ?? "";
      if (acik && acik.tur === tur) (acik as { ogeler: string[] }).ogeler.push(oge);
      else {
        kapat();
        // a numbered line that stands between paragraphs keeps the number the answer gave it ("2. …" is not shown as "1.")
        acik = sirali ? { tur, ogeler: [oge], ilk: Number(sirali[1]) } : { tur, ogeler: [oge] };
      }
      continue;
    }
    if (acik && acik.tur === "p") (acik as { satirlar: string[] }).satirlar.push(satir);
    else {
      kapat();
      acik = { tur: "p", satirlar: [satir] };
    }
  }
  kapat();
  return cikti;
}

/**
 * A model answer on screen: its headings, lists and bold shown as such instead of as asterisks and number signs. Built
 * as elements from the text; nothing the model writes is ever inserted as markup. Copying and "Belge olarak aç" keep
 * using the answer's own text.
 */
export function YanitMetni({ metin, isaret }: { metin: string; isaret?: IsaretBagi }) {
  return (
    <div className="ym">
      {bloklar(metin).map((b, i) => {
        if (b.tur === "hr") return <hr key={i} className="ym-cizgi" />;
        if (b.tur === "h" && "satirlar" in b) return <p key={i} className="ym-baslik">{satirIci(b.satirlar[0] ?? "", `h${i}`, isaret)}</p>;
        if (b.tur === "ul" && "ogeler" in b) return <ul key={i} className="ym-liste">{b.ogeler.map((o, j) => <li key={j}>{satirIci(o, `u${i}-${j}`, isaret)}</li>)}</ul>;
        if (b.tur === "ol" && "ogeler" in b) return <ol key={i} className="ym-liste" start={b.ilk ?? 1}>{b.ogeler.map((o, j) => <li key={j}>{satirIci(o, `o${i}-${j}`, isaret)}</li>)}</ol>;
        const satirlar = "satirlar" in b ? b.satirlar : [];
        return <p key={i} className="ym-p">{satirlar.flatMap((s, j) => [...(j ? [<br key={`b${j}`} />] : []), ...satirIci(s, `p${i}-${j}`, isaret)])}</p>;
      })}
    </div>
  );
}

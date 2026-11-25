import type { ReactNode } from "react";

/** Inline marks of a model answer: **kalın**, *italik* / _italik_, `kod`. Anything else stays as written. */
function satirIci(metin: string, anahtar: string): ReactNode[] {
  const cikti: ReactNode[] = [];
  const desen = /\*\*([^*\n]+)\*\*|(?<![*\w])\*([^*\n]+)\*(?![*\w])|(?<![_\w])_([^_\n]+)_(?![_\w])|`([^`\n]+)`/g;
  let son = 0;
  let n = 0;
  for (const m of metin.matchAll(desen)) {
    const yer = m.index ?? 0;
    if (yer > son) cikti.push(metin.slice(son, yer));
    const k = `${anahtar}-${n++}`;
    if (m[1] !== undefined) cikti.push(<strong key={k}>{m[1]}</strong>);
    else if (m[2] !== undefined || m[3] !== undefined) cikti.push(<em key={k}>{m[2] ?? m[3]}</em>);
    else cikti.push(<code key={k}>{m[4]}</code>);
    son = yer + m[0].length;
  }
  if (son < metin.length) cikti.push(metin.slice(son));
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
export function YanitMetni({ metin }: { metin: string }) {
  return (
    <div className="ym">
      {bloklar(metin).map((b, i) => {
        if (b.tur === "hr") return <hr key={i} className="ym-cizgi" />;
        if (b.tur === "h" && "satirlar" in b) return <p key={i} className="ym-baslik">{satirIci(b.satirlar[0] ?? "", `h${i}`)}</p>;
        if (b.tur === "ul" && "ogeler" in b) return <ul key={i} className="ym-liste">{b.ogeler.map((o, j) => <li key={j}>{satirIci(o, `u${i}-${j}`)}</li>)}</ul>;
        if (b.tur === "ol" && "ogeler" in b) return <ol key={i} className="ym-liste" start={b.ilk ?? 1}>{b.ogeler.map((o, j) => <li key={j}>{satirIci(o, `o${i}-${j}`)}</li>)}</ol>;
        const satirlar = "satirlar" in b ? b.satirlar : [];
        return <p key={i} className="ym-p">{satirlar.flatMap((s, j) => [...(j ? [<br key={`b${j}`} />] : []), ...satirIci(s, `p${i}-${j}`)])}</p>;
      })}
    </div>
  );
}

import type { FarkParcasi } from "../../../alan/belge/sorgular";

/** A proposed wording with what it changes marked in place: removed words struck through, added words underlined. */
export function DegisiklikMetni({ parcalar }: { parcalar: readonly FarkParcasi[] }) {
  return (
    <>
      {parcalar.map((p, i) => (p.tur === "ayni" ? p.metin : p.tur === "cikan" ? <del key={i} className="kf-cikan">{p.metin}</del> : <ins key={i} className="kf-giren">{p.metin}</ins>))}
    </>
  );
}

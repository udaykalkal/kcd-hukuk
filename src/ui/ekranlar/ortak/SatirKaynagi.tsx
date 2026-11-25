import { tutarMetni, yerMetni } from "./eslesmemisMetin";

interface Kaynak {
  tarih?: string;
  tutar: Record<string, number>;
  yer?: { sekme: string; satir: number; baglanti?: string };
  not?: string;
}

/**
 * Where an unmatched row came from, in words: "Mart 2025 · 4.965,70 TL" with a link that opens the table; the sheet's own
 * words and the place in the sheet ("Tahsilatlar tablosu, satır 93") stay in a fold. `tamSatir` is false inside a table that already has the
 * date and the amount in its columns.
 */
export function SatirKaynagi({ s, tamSatir }: { s: Kaynak; tamSatir: boolean }) {
  if (!s.yer && !s.not) return null;
  const parcalar = (tamSatir ? [(s.tarih ?? "").replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3.$2.$1"), tutarMetni(s.tutar)] : []).filter((x) => x !== "");
  return (
    <div className="small muted es-not">
      {parcalar.length > 0 ? <span>{parcalar.join(" · ")}</span> : null}
      {s.yer?.baglanti ? <>{parcalar.length > 0 ? " · " : ""}<a href={s.yer.baglanti} target="_blank" rel="noreferrer">Tabloda aç</a></> : null}
      {s.not || s.yer ? <details className="es-ayrinti"><summary>Tabloda yazan</summary>{s.not ? <p>{s.not}</p> : null}{s.yer ? <p>{yerMetni(s.yer)}</p> : null}</details> : null}
    </div>
  );
}

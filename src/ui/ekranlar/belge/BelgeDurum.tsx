import { Kapsul, Rozet } from "../../ds";
import { tr } from "./belgeYardim";

/** An unsaved draft lives in the page's memory only (docs/MIMARI.md §8); the chip says so instead of promising the device keeps it. */
export const KAYIP_UYARI = "Sayfa yenilenir ya da kapanırsa bu taslak kaybolur. Saklamak için Drive’a kaydedin.";

/** The three states of a paper, in the words the Belge window and the Belgeler list both use. */
export type BelgeDurumu =
  | { tur: "sunuldu"; kanal: string; tarih: string }
  | { tur: "kaydedilmedi"; degisti?: string }
  | { tur: "drive"; no: number | null; url?: string };

/** "Sunuldu · UYAP · 24.11.2026" (good), "Drive'da · v2" (good, a link when the file's address is known), "Taslak · kaydedilmedi" (warn). */
export function BelgeDurum({ d, kisaltilir }: { d: BelgeDurumu; /** The editor header: below 900 px only "Taslak" shows (the rest is kept for the tooltip). */ kisaltilir?: boolean }) {
  if (d.tur === "sunuldu") return <Kapsul ton="yaprak">{["Sunuldu", d.kanal, d.tarih ? tr(d.tarih) : ""].filter(Boolean).join(" · ")}</Kapsul>;
  if (d.tur === "drive") {
    const metin = d.no === null ? "Drive'da" : `Drive'da · v${d.no}`;
    return d.url ? <a className="kapsul-bag" href={d.url} target="_blank" rel="noopener"><Kapsul ton="yaprak">{metin}</Kapsul></a> : <Kapsul ton="yaprak">{metin}</Kapsul>;
  }
  const ek = ` · kaydedilmedi${d.degisti ? ` ${d.degisti}` : ""}`;
  if (!kisaltilir) return <Kapsul ton="kum" baslik={KAYIP_UYARI}>{`Taslak${ek}`}</Kapsul>;
  return (
    <Kapsul ton="kum" baslik={`Taslak${ek}. ${KAYIP_UYARI}`}>
      <span className="durum-kisa">Taslak</span>
      <span className="durum-uzun">{ek}</span>
    </Kapsul>
  );
}

/** The same three states as a soft pill with a dot, for the table of Belgeler (`belgeler.png`): Taslak blue, Drive'da teal, Sunuldu green. */
export function BelgeDurumRozeti({ d }: { d: BelgeDurumu }) {
  if (d.tur === "sunuldu") return <Rozet ton="green">{["Sunuldu", d.kanal, d.tarih ? tr(d.tarih) : ""].filter(Boolean).join(" · ")}</Rozet>;
  if (d.tur === "drive") {
    const metin = d.no === null ? "Drive'da" : `Drive'da · v${d.no}`;
    return d.url ? <a className="kapsul-bag" href={d.url} target="_blank" rel="noopener"><Rozet ton="teal">{metin}</Rozet></a> : <Rozet ton="teal">{metin}</Rozet>;
  }
  const ek = ` · kaydedilmedi${d.degisti ? ` ${d.degisti}` : ""}`;
  return <Rozet ton="blue" baslik={KAYIP_UYARI}>{`Taslak${ek}`}</Rozet>;
}

import { red, tamam } from "../cekirdek/yanit";
import { klasorKimligi, type BelgeKaynagi, type BelgeKoku, type BelgeOgesi } from "../google/aktarici";

/** One node of the made-up Drive: a folder (no `mime`) or a file. */
export { driveSahte } from "../google/drive.sahte";

export interface SahteDugum {
  id: string;
  ad: string;
  /** The folder it lies in; empty for a root. */
  ust: string;
  /** Set for a file. */
  mime?: string;
  boyut?: number;
  degisti?: string;
  /** What `metin` answers for a file. */
  metin?: string;
}

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * A made-up Drive for tests: roots and a tree of folders and files. It behaves like the relay's read side: a folder outside
 * every root is refused (`klasor_izin_yok`), an unknown id is `klasor_yok`, folders come before files. `okunanlar` is the
 * ids whose text was read; `listelenen` the folders listed.
 */
export function belgeAgaciSahte(kokler: readonly BelgeKoku[], dugumler: readonly SahteDugum[]): BelgeKaynagi & { okunanlar: string[]; listelenen: string[]; dugumler: SahteDugum[]; hata: { kod: "baglanti_yok" | null } } {
  const liste = [...dugumler];
  const okunanlar: string[] = [];
  const listelenen: string[] = [];
  const hata: { kod: "baglanti_yok" | null } = { kod: null };
  const bul = (id: string): SahteDugum | undefined => liste.find((d) => d.id === id) ?? kokler.map((k): SahteDugum => ({ id: k.id, ad: k.ad, ust: "" })).find((d) => d.id === id);
  const kokuBul = (id: string): BelgeKoku | null => {
    let n: string = id;
    for (let i = 0; i < 16 && n; i++) {
      const k = kokler.find((x) => x.id === n);
      if (k) return k;
      n = bul(n)?.ust ?? "";
    }
    return null;
  };
  const oge = (d: SahteDugum): BelgeOgesi => ({ id: d.id, ad: d.ad, tur: d.mime ? "dosya" : "klasor", mime: d.mime ?? "", boyut: d.boyut ?? 0, degisti: d.degisti ?? "" });
  return {
    okunanlar,
    listelenen,
    dugumler: liste,
    hata,
    kokler: async () => (hata.kod ? red(hata.kod) : tamam([...kokler])),
    async liste(girdi) {
      if (hata.kod) return red(hata.kod);
      const id = klasorKimligi(girdi);
      if (!id) return red("klasor_yok");
      const k = kokuBul(id);
      if (!k) return red("klasor_izin_yok");
      const d = bul(id);
      if (!d || d.mime) return red("klasor_yok");
      listelenen.push(id);
      const ogeler = liste.filter((x) => x.ust === id).map(oge).sort((a, b) => (a.tur === b.tur ? a.ad.localeCompare(b.ad, "tr") : a.tur === "klasor" ? -1 : 1));
      return tamam({ klasor: { id, ad: d.ad, ust: id === k.id ? null : d.ust || null, kok: k }, ogeler });
    },
    ara: async () => tamam([]),
    // no server in the made-up build: an empty file with the PDF mark stands in for the office's PDF
    pdf: async () => (hata.kod ? red(hata.kod) : tamam(new TextEncoder().encode("%PDF-1.7\n%%EOF\n"))),
    async metin(id) {
      if (hata.kod) return red(hata.kod);
      const d = liste.find((x) => x.id === id);
      if (!d || d.metin === undefined) return red("belge_metinsiz");
      okunanlar.push(id);
      return tamam({ id, ad: d.ad, metin: d.metin, kisaltildi: false });
    },
  };
}

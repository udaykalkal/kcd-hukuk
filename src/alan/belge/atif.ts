import type { Paragraf } from "./kagit";

/** The parts of a decision a citation is written from. `tarih` is ISO (2024-03-12) or already written. */
export interface AtifGirdisi {
  mahkeme: string;
  esas: string;
  karar: string;
  tarih: string;
  /** The search source, used only when the decision has no court line of its own. */
  kaynak?: string | undefined;
}

const m = (x: unknown): string => (typeof x === "string" ? x : "");
const gunMetni = (t: string): string => (/^\d{4}-\d{2}-\d{2}/.test(t) ? `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}` : t.trim());

/** The court as Turkish pleadings write it: "Yargıtay 9. Hukuk Dairesi" is "Yargıtay 9. HD". */
function mahkemeKisa(ad: string): string {
  return ad
    .replace(/\s+/g, " ")
    .trim()
    .replace(/Hukuk Genel Kurulu/g, "HGK")
    .replace(/Ceza Genel Kurulu/g, "CGK")
    .replace(/(\d+)\.\s*Hukuk Dairesi/g, "$1. HD")
    .replace(/(\d+)\.\s*Ceza Dairesi/g, "$1. CD")
    .replace(/Bölge Adliye Mahkemesi/g, "BAM")
    .replace(/Bölge İdare Mahkemesi/g, "BİM");
}

const aymMi = (g: AtifGirdisi): boolean => /anayasa mahkemesi|^aym\b/i.test(g.mahkeme) || (g.mahkeme.trim() === "" && /^aym/i.test(g.kaynak ?? ""));

/**
 * A decision as a citation in the text: "(Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567)"; for the Anayasa
 * Mahkemesi's individual applications "(AYM, B. No: 2019/12345, 12.03.2024)". A missing part is left out, never invented.
 */
export function atifMetni(girdi: AtifGirdisi): string {
  // a part the data file left empty (null) is an empty text, never an error
  const g: AtifGirdisi = { mahkeme: m(girdi.mahkeme), esas: m(girdi.esas), karar: m(girdi.karar), tarih: m(girdi.tarih), kaynak: m(girdi.kaynak) };
  const tarih = gunMetni(g.tarih);
  if (aymMi(g)) {
    const parcalar = ["AYM", g.esas.trim() ? `B. No: ${g.esas.trim()}` : "", tarih].filter(Boolean);
    return `(${parcalar.join(", ")})`;
  }
  // a decision whose court line is only "3. Hukuk Dairesi" is named by its source: "Yargıtay 3. HD"
  const kurum = /^yarg/i.test(g.kaynak ?? "") ? "Yargıtay" : /^dani/i.test(g.kaynak ?? "") ? "Danıştay" : "";
  const kisa = g.mahkeme.trim() ? mahkemeKisa(g.mahkeme) : (g.kaynak ?? "").trim();
  const ad = kurum && kisa !== kurum && !kisa.toLocaleLowerCase("tr").startsWith(kurum.toLocaleLowerCase("tr")) && !kisa.toLocaleLowerCase("tr").includes(kurum.toLocaleLowerCase("tr").slice(0, 4)) ? `${kurum} ${kisa}` : kisa;
  const parcalar = [ad, tarih, g.esas.trim() ? `E. ${g.esas.trim()}` : "", g.karar.trim() ? `K. ${g.karar.trim()}` : ""].filter(Boolean);
  return `(${parcalar.join(", ")})`;
}

/** The citation of the list at the end of the draft: the same words without the brackets. */
export const atifListeMetni = (g: AtifGirdisi): string => atifMetni(g).replace(/^\(|\)$/g, "");

/** The heading of the list at the end of the draft. */
export const KAYNAKCA_BASLIGI = "EMSAL KARARLAR"; // katman: baslik-degil

/**
 * Adds a decision to the "EMSAL KARARLAR" list at the end of the draft; the list is made when there is none. A decision that
 * is already listed (the same words) is not added again. Returns the same array when nothing changes.
 */
export function kaynakcayaEkle(par: readonly Paragraf[], girdi: AtifGirdisi, yeniId: () => string): Paragraf[] {
  const metin = atifListeMetni(girdi);
  const baslik = par.findIndex((p) => p.rol === "bolum" && p.metin.trim() === KAYNAKCA_BASLIGI);
  if (baslik >= 0) {
    // the list is the numbered paragraphs that follow the heading
    let son = baslik;
    while (par[son + 1]?.liste === "numara") son += 1;
    if (par.slice(baslik + 1, son + 1).some((p) => p.metin.trim() === metin)) return par as Paragraf[];
    const yeni: Paragraf = { id: yeniId(), rol: "govde", metin, liste: "numara" };
    return [...par.slice(0, son + 1), yeni, ...par.slice(son + 1)];
  }
  return [...par, { id: yeniId(), rol: "bolum", metin: KAYNAKCA_BASLIGI }, { id: yeniId(), rol: "govde", metin, liste: "numara" }];
}

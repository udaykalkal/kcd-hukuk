import type { KagitDosya, Taslak } from "../../../alan/belge/sorgular";

/**
 * A dava or icra record has no column for the side our client holds, so the program cannot know it. The new-document window asks
 * once, for that draft only (nothing is written to the record). Soruşturma and arabuluculuk rows carry their own column.
 */
export const TARAF_SECENEKLERI: Readonly<Record<"dava" | "icra", readonly [string, string]>> = { dava: ["Davacı", "Davalı"], icra: ["Alacaklı", "Borçlu"] };

/** True when the window must ask: a dava or icra file whose side is unknown. */
export const tarafSorulur = (d: Pick<KagitDosya, "tur" | "sifat"> | null): d is Pick<KagitDosya, "tur" | "sifat"> & { tur: "dava" | "icra" } => d !== null && (d.tur === "dava" || d.tur === "icra") && d.sifat.trim() === "";

const IZ = /Müvekkil: (Davacı|Davalı|Alacaklı|Borçlu)(?![\p{L}])/u;

/** The side is kept with the draft, in the history line of its first version (the oldest) (that record is saved and reopened with the draft). */
export function tarafiIsle(t: Taslak, taraf: string): Taslak {
  // the versions are newest first: the first version is the last one
  const ilk = t.surumler.at(-1);
  return ilk ? { ...t, surumler: [...t.surumler.slice(0, -1), { ...ilk, ne: `${ilk.ne.replace(IZ, "").replace(/ · $/, "")} · Müvekkil: ${taraf}` }] } : t;
}

/** The side a draft was opened with; empty when none was asked (a draft of a file that records its own side). */
export function taslakTarafi(t: Pick<Taslak, "surumler">): string {
  for (const s of t.surumler) {
    const m = IZ.exec(s.ne);
    if (m) return m[1] ?? "";
  }
  return "";
}

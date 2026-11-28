import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN } from "../../sema/listeler";
import type { DosyaTuru } from "./depo";

/** The cell each kind keeps its subject in. */
export const KONU_ALANI: Record<DosyaTuru, string> = { dava: "konu", icra: "konuMetni", sorusturma: "konu", arabuluculuk: "konuMetni" };
const SEMA = { dava: DAVA_ALAN, icra: ICRA_ALAN, sorusturma: SORUSTURMA_ALAN, arabuluculuk: ARABULUCULUK_ALAN };
/** Written by the program or decided by the move itself: never carried into the note. */
const SESSIZ = new Set(["kayit", "guncelleme", "sonraki", "sureli", "kaynak", "catisma", "asama", "durum", "not"]);

export interface TurAktarimi {
  /** The new row's cells, by field. */
  hucreler: Record<string, string>;
  /** What the new kind has no place for, as written into the note: nothing typed is lost. */
  nota: { ad: string; deger: string }[];
}

/**
 * A file's cells as another kind holds them (publish 2.8, "Türünü değiştir"). `satir`: the cells by field, as typed.
 * `durumlar`: the statuses the new kind allows. `eksik`: fields the office's tab of the new kind has no column for.
 */
export function turAktarimi(satir: Readonly<Record<string, string>>, kaynak: DosyaTuru, hedef: DosyaTuru, durumlar: readonly string[], eksik: ReadonlySet<string> = new Set()): TurAktarimi {
  const var_ = new Set<string>(SEMA[hedef].map((a) => a.alan).filter((a) => !eksik.has(a)));
  const ad = (alan: string) => SEMA[kaynak].find((a) => a.alan === alan)?.basliklar[0] ?? alan;
  const hucreler: Record<string, string> = {};
  const nota: TurAktarimi["nota"] = [];
  const konuK = KONU_ALANI[kaynak];
  const konuH = KONU_ALANI[hedef];
  for (const [alan, ham] of Object.entries(satir)) {
    const deger = String(ham ?? "").trim();
    if (!deger || alan === "kayit" || alan === "guncelleme") continue;
    const yer = alan === konuK ? konuH : alan;
    if (!SESSIZ.has(alan) && var_.has(yer) && !(yer in hucreler)) hucreler[yer] = deger;
    else if (!SESSIZ.has(alan)) nota.push({ ad: ad(alan), deger });
  }
  const durum = (satir.durum ?? "").trim();
  if (durum) hucreler.durum = durumlar.includes(durum) ? durum : (durumlar[0] ?? durum);
  // a stage name belongs to its kind
  const asama = (satir.asama ?? "").trim();
  if (asama) nota.push({ ad: ad("asama"), deger: asama });
  if (durum && hucreler.durum !== durum) nota.push({ ad: ad("durum"), deger: durum });
  const eskiNot = (satir.not ?? "").trim();
  const ek = nota.length ? `Tür değişikliğinden aktarılan: ${nota.map((x) => `${x.ad}: ${x.deger}`).join("; ")}` : "";
  const not = [eskiNot, ek].filter(Boolean).join("\n");
  if (eksik.has("not")) return { hucreler, nota: eskiNot ? [...nota, { ad: ad("not"), deger: eskiNot }] : nota };
  if (not) hucreler.not = not;
  return { hucreler, nota };
}

import { BOS_BELGE_SUZGEC, type BelgeGorunum, type BelgeSira, type BelgeSuzgec } from "../../../alan/belge/sorguListe";

/**
 * The state of the Belgeler list as it lives in the address (`#belgeler?gor=drive&tur=Dilekçe`), so Back returns to the same
 * list and a link can be shared. Pure. `b` (an open document) is not the list's own state and is never written here.
 */
export interface BelgeListeDurumu {
  f: BelgeSuzgec;
  sira: BelgeSira;
}

const GORUNUMLER: readonly BelgeGorunum[] = ["hepsi", "taslaklarim", "kaydedilmedi", "drive", "sunuldu", "hafta"];
const SIRALAR: readonly BelgeSira[] = ["son", "ad"];

export const bosBelgeDurumu = (): BelgeListeDurumu => ({ f: { ...BOS_BELGE_SUZGEC }, sira: "son" });

export function belgeAdresiOku(hash: string): BelgeListeDurumu {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  return {
    sira: SIRALAR.find((s) => s === p.get("sira")) ?? "son",
    f: {
      sorgu: p.get("ara") ?? "",
      gorunum: GORUNUMLER.find((g) => g === p.get("gor")) ?? "hepsi",
      tur: p.getAll("tur"),
      dosya: p.getAll("dosya"),
      muvekkil: p.getAll("muvekkil"),
      yazan: p.getAll("yazan"),
      kanal: p.getAll("kanal"),
    },
  };
}

/** The hash for a state; a plain list is `#belgeler`. */
export function belgeAdresiYaz(d: BelgeListeDurumu): string {
  const p = new URLSearchParams();
  if (d.f.sorgu) p.set("ara", d.f.sorgu);
  if (d.f.gorunum !== "hepsi") p.set("gor", d.f.gorunum);
  for (const a of ["tur", "dosya", "muvekkil", "yazan", "kanal"] as const) for (const v of d.f[a]) p.append(a, v);
  if (d.sira !== "son") p.set("sira", d.sira);
  const s = p.toString();
  return s ? `#belgeler?${s}` : "#belgeler";
}

/** An address that opens a document (`b`) or a record: the list leaves it alone. */
export const belgeAcikAdresi = (hash: string): boolean => new URLSearchParams(hash.split("?")[1] ?? "").has("b");

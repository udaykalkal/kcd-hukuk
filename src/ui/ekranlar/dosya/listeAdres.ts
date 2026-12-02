import { BOS_SUZGEC, SONRAKI_SECENEKLERI, type Gorunum, type Sira, type Suzgec } from "../../../alan/dosya/sorguListe";

/**
 * The state of the Dosyalar list as it lives in the address (`#dosyalar?gor=benim&durum=Derdest`) so Back returns to
 * the same list and a link can be shared, plus the last chosen view per device. The Müvekkiller list keeps its own
 * smaller state the same way (`#muvekkiller?ara=…`). Pure apart from localStorage.
 */
export const SEKMELER = ["Tümü", "Davalar", "İcra", "Soruşturma", "Arabuluculuk"] as const;
export type Sekme = (typeof SEKMELER)[number];
/** The word on the tab: the list names of the four kinds are plural, the tabs say the kind. */
export const SEKME_AD: Record<Sekme, string> = { Tümü: "Tümü", Davalar: "Dava", İcra: "İcra", Soruşturma: "Soruşturma", Arabuluculuk: "Arabuluculuk" };

export interface ListeDurumu {
  sekme: Sekme;
  f: Suzgec;
  sira: Sira;
}

export const GORUNUM_ANAHTAR = "kcd2:dosyalar:gorunum";
const GORUNUMLER: readonly Gorunum[] = ["hepsi", "benim", "hafta", "sureli", "bos"];
const SIRALAR: readonly Sira[] = ["sonraki", "muvekkil", "kayit"];

export function gorunumOku(): Gorunum {
  try {
    const v = localStorage.getItem(GORUNUM_ANAHTAR);
    return GORUNUMLER.find((g) => g === v) ?? "hepsi";
  } catch {
    return "hepsi";
  }
}

export function gorunumYaz(g: Gorunum): void {
  try {
    localStorage.setItem(GORUNUM_ANAHTAR, g);
  } catch {
    /* storage may be unavailable; the choice then lasts only for this visit */
  }
}

/** A new, empty list state on a tab: the last chosen view is kept. */
export function bosDurum(sekme: Sekme, sira: Sira): ListeDurumu {
  return { sekme, f: { ...BOS_SUZGEC, gorunum: gorunumOku() }, sira };
}

/** The filter groups and their address names, in the order they are written. */
const GRUPLAR = [
  ["durumlar", "durum"],
  ["sorumlular", "sorumlu"],
  ["burolar", "buro"],
  ["mahkemeler", "mahkeme"],
  ["turler", "tur"],
  ["asamalar", "asama"],
] as const;

function grupOku(p: URLSearchParams): Pick<Suzgec, (typeof GRUPLAR)[number][0] | "sonrakiler"> {
  return {
    durumlar: p.getAll("durum"),
    sorumlular: p.getAll("sorumlu"),
    burolar: p.getAll("buro"),
    mahkemeler: p.getAll("mahkeme"),
    turler: p.getAll("tur"),
    asamalar: p.getAll("asama"),
    sonrakiler: p.getAll("sonraki").filter((v) => (SONRAKI_SECENEKLERI as readonly string[]).includes(v)),
  };
}

function grupYaz(p: URLSearchParams, f: Suzgec): void {
  for (const [alan, ad] of GRUPLAR) for (const v of f[alan]) p.append(ad, v);
  for (const v of f.sonrakiler) p.append("sonraki", v);
}

export function adresOku(hash: string): ListeDurumu {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  const sekme = SEKMELER.find((s) => s === p.get("sekme")) ?? "Tümü";
  const sira = SIRALAR.find((s) => s === p.get("sira")) ?? "sonraki";
  const gor = GORUNUMLER.find((g) => g === p.get("gor"));
  const baz = bosDurum(sekme, sira);
  return { sekme, sira, f: { ...baz.f, sorgu: p.get("ara") ?? "", gorunum: gor ?? baz.f.gorunum, ...grupOku(p) } };
}

/** The hash for a state. Only what differs from the plain list is written, so a plain list is `#dosyalar`. */
export function adresYaz(d: ListeDurumu): string {
  const p = new URLSearchParams();
  if (d.sekme !== "Tümü") p.set("sekme", d.sekme);
  if (d.f.sorgu) p.set("ara", d.f.sorgu);
  // a view other than "hepsi" is always written so a shared link means the same on another device
  if (!(d.f.gorunum === "hepsi" && gorunumOku() === "hepsi")) p.set("gor", d.f.gorunum);
  grupYaz(p, d.f);
  if (d.sira !== "sonraki") p.set("sira", d.sira);
  const s = p.toString();
  return s ? `#dosyalar?${s}` : "#dosyalar";
}

/** The Müvekkiller list: its order, its search and its filters. */
export type MuvekkilSira = "ad" | "sonraki" | "kayit";
export interface MuvekkilDurumu {
  f: Suzgec;
  sira: MuvekkilSira;
}
const MUVEKKIL_SIRALARI: readonly MuvekkilSira[] = ["ad", "sonraki", "kayit"];

export function muvekkilAdresOku(hash: string): MuvekkilDurumu {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  return { sira: MUVEKKIL_SIRALARI.find((s) => s === p.get("sira")) ?? "ad", f: { ...BOS_SUZGEC, sorgu: p.get("ara") ?? "", ...grupOku(p) } };
}

export function muvekkilAdresYaz(d: MuvekkilDurumu): string {
  const p = new URLSearchParams();
  if (d.f.sorgu) p.set("ara", d.f.sorgu);
  grupYaz(p, d.f);
  if (d.sira !== "ad") p.set("sira", d.sira);
  const s = p.toString();
  return s ? `#muvekkiller?${s}` : "#muvekkiller";
}

import { BOS_SUZGEC, type Gorunum, type Sira, type Suzgec } from "../../../alan/dosya/sorguListe";

/**
 * The state of the Dosyalar list as it lives in the address (`#dosyalar?gor=benim&durum=Derdest`) so Back returns to
 * the same list and a link can be shared, plus the last chosen view per device. Pure apart from localStorage.
 */
export const SEKMELER = ["Davalar", "İcra", "Soruşturma", "Arabuluculuk", "Müvekkiller"] as const;
export type Sekme = (typeof SEKMELER)[number];

export interface ListeDurumu {
  sekme: Sekme;
  f: Suzgec;
  sira: Sira;
}

export const GORUNUM_ANAHTAR = "kcd2:dosyalar:gorunum";
const GORUNUMLER: readonly Gorunum[] = ["hepsi", "benim", "hafta", "sureli"];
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

/** A new, empty list state on a tab: the last chosen view is kept, except on Müvekkiller which has only "hepsi". */
export function bosDurum(sekme: Sekme, sira: Sira): ListeDurumu {
  return { sekme, f: { ...BOS_SUZGEC, gorunum: sekme === "Müvekkiller" ? "hepsi" : gorunumOku() }, sira };
}

export function adresOku(hash: string): ListeDurumu {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  const sekme = SEKMELER.find((s) => s === p.get("sekme")) ?? "Davalar";
  const sira = SIRALAR.find((s) => s === p.get("sira")) ?? "sonraki";
  const gor = GORUNUMLER.find((g) => g === p.get("gor"));
  const baz = bosDurum(sekme, sira);
  return {
    sekme,
    sira,
    f: {
      sorgu: p.get("ara") ?? "",
      gorunum: sekme === "Müvekkiller" ? "hepsi" : gor ?? baz.f.gorunum,
      durumlar: p.getAll("durum"),
      sorumlular: p.getAll("sorumlu"),
      burolar: p.getAll("buro"),
    },
  };
}

/** The hash for a state. Only what differs from the plain list is written, so a plain list is `#dosyalar`. */
export function adresYaz(d: ListeDurumu): string {
  const p = new URLSearchParams();
  if (d.sekme !== "Davalar") p.set("sekme", d.sekme);
  if (d.f.sorgu) p.set("ara", d.f.sorgu);
  // a view other than "hepsi" is always written so a shared link means the same on another device
  if (d.sekme !== "Müvekkiller" && !(d.f.gorunum === "hepsi" && gorunumOku() === "hepsi")) p.set("gor", d.f.gorunum);
  for (const v of d.f.durumlar) p.append("durum", v);
  for (const v of d.f.sorumlular) p.append("sorumlu", v);
  for (const v of d.f.burolar) p.append("buro", v);
  if (d.sira !== "sonraki") p.set("sira", d.sira);
  const s = p.toString();
  return s ? `#dosyalar?${s}` : "#dosyalar";
}

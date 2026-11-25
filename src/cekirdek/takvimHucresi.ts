/**
 * The one cell that holds a record's calendar choice and its calendar entry (docs/VERITABANI.md §8.4):
 * empty, `yok` (switched off), `ekle` (wanted, not written yet) or the entry's id, optionally followed by `|AB,GCB`
 * (the short names of extra invited teammates). Pure: no sheet, no calendar.
 */
export type HucreDurumu = "bos" | "yok" | "ekle" | "kimlik";

export interface TakvimHucresi {
  durum: HucreDurumu;
  /** The entry's id; empty unless `durum` is `kimlik`. */
  kimlik: string;
  kisiler: string[];
}

export function takvimHucresiOku(ham: string | null | undefined): TakvimHucresi {
  const metin = (ham ?? "").trim();
  const i = metin.indexOf("|");
  const bas = (i < 0 ? metin : metin.slice(0, i)).trim();
  const kisiler = (i < 0 ? "" : metin.slice(i + 1)).split(",").map((x) => x.trim()).filter(Boolean);
  const k = bas.toLocaleLowerCase("tr");
  if (bas === "") return { durum: "bos", kimlik: "", kisiler };
  if (k === "yok") return { durum: "yok", kimlik: "", kisiler };
  if (k === "ekle") return { durum: "ekle", kimlik: "", kisiler };
  return { durum: "kimlik", kimlik: bas, kisiler };
}

export function takvimHucresiYaz(h: { durum: HucreDurumu; kimlik?: string; kisiler?: readonly string[] }): string {
  const bas = h.durum === "bos" ? "" : h.durum === "yok" ? "yok" : h.durum === "ekle" ? "ekle" : (h.kimlik ?? "").trim();
  const kisiler = (h.kisiler ?? []).map((x) => x.trim()).filter(Boolean);
  return kisiler.length ? `${bas}|${kisiler.join(",")}` : bas;
}

/** The cell after the person's choice: an entry that already exists keeps its id, the invited names are replaced. */
export function takvimHucresiSecim(eski: string | null | undefined, durum: "ekle" | "yok", kisiler: readonly string[] = []): string {
  const o = takvimHucresiOku(eski);
  if (durum === "yok") return takvimHucresiYaz({ durum: "yok", kisiler });
  if (o.durum === "kimlik") return takvimHucresiYaz({ durum: "kimlik", kimlik: o.kimlik, kisiler });
  return takvimHucresiYaz({ durum: "ekle", kisiler });
}

/** The cell after the reconciler made or found the entry: the id is set, the invited names stay. */
export function takvimHucresiKimlik(eski: string | null | undefined, kimlik: string): string {
  return takvimHucresiYaz({ durum: "kimlik", kimlik, kisiler: takvimHucresiOku(eski).kisiler });
}

/** Is an entry wanted for a record of this kind? A hearing wants one unless it was switched off; the others only when asked for. */
export function takvimIsteniyor(h: TakvimHucresi, varsayilanVar: boolean): boolean {
  if (h.durum === "yok") return false;
  if (h.durum === "bos") return varsayilanVar;
  return true;
}

/**
 * The cell after a form asked for something: `yok` and `ekle` (with `|names`) are choices, an empty text clears the cell,
 * anything else counts as `ekle`. `gecerli` keeps only the invited names the team list knows.
 */
export function takvimHucresiIstek(eski: string | null | undefined, istek: string, gecerli: (kisa: string) => string | null = (k) => k): string {
  const i = takvimHucresiOku(istek);
  if (i.durum === "bos" && i.kisiler.length === 0) return "";
  const kisiler = i.kisiler.flatMap((k) => {
    const g = gecerli(k);
    return g ? [g] : [];
  });
  return takvimHucresiSecim(eski, i.durum === "yok" ? "yok" : "ekle", kisiler);
}

/** The calendar cell kept in a görev's or süre's AYRINTI JSON (key `takvimKimligi`); empty when there is none. */
export function ayrintidenTakvim(ham: string | null | undefined): string {
  try {
    const j = JSON.parse((ham ?? "").trim() || "{}") as unknown;
    const d = j !== null && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>).takvimKimligi : undefined;
    return typeof d === "string" ? d.trim() : "";
  } catch {
    return "";
  }
}

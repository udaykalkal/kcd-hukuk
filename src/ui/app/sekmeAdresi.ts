/**
 * The address contract of tabs (publish 2.7). Every place that has tabs names them here once: the table gives the reader (an
 * address names a tab) and the writer (a tab names its address). A tab that is the first of its place is the plain address.
 * Places that already had their own reader (Mali `s=`, a client's page `s=`, Ayarlar `g=`, Takvim, the lists) keep it; their
 * parameter names are listed below so the table is the one picture of all addresses.
 */
export interface SekmeTablosu {
  param: string;
  /** The tab an address without the parameter opens. */
  ilk: string;
  sekmeler: readonly { id: string; ad: string }[];
}

export const HUKUK_SEKMELERI: SekmeTablosu = {
  param: "s",
  ilk: "sure",
  sekmeler: [
    { id: "sure", ad: "Süre hesabı" },
    { id: "uyap", ad: "UYAP" }, // katman: baslik-degil
    { id: "hesap", ad: "Hesapla" },
    { id: "ictihat", ad: "İçtihat" },
    { id: "emsal", ad: "Emsal" },
    { id: "resmi", ad: "Resmî tablolar" },
    { id: "gundem", ad: "Gündem" },
  ],
};

/** A file's tabs: `#dosyalar?k=D-0001&s=is`. */
export const DOSYA_SEKMELERI: SekmeTablosu = {
  param: "s",
  ilk: "ozet",
  sekmeler: ["ozet", "hazirlik", "belgeler", "is", "mali", "gecmis", "bilgiler"].map((id) => ({ id, ad: id })),
};

/** The tab an address names, or null when it names none (or one that does not exist). */
export function sekmeOku(hash: string, t: SekmeTablosu): string | null {
  const id = new URLSearchParams(hash.split("?")[1] ?? "").get(t.param);
  return t.sekmeler.some((x) => x.id === id) ? id : null;
}

/** The address with the tab set; the other parameters stay (`#hukuk?dosya=D-0001&s=uyap`). */
export function sekmeAdresi(hash: string, t: SekmeTablosu, id: string): string {
  const [yol = "", sorgu = ""] = hash.replace(/^#/, "").split("?");
  const p = new URLSearchParams(sorgu);
  if (id === t.ilk) p.delete(t.param);
  else p.set(t.param, id);
  const q = p.toString();
  return `#${yol}${q ? `?${q}` : ""}`;
}

/** Writes the tab into the address (the address changes, the place does not). */
export function sekmeYaz(t: SekmeTablosu, id: string): void {
  const yeni = sekmeAdresi(location.hash, t, id);
  if (yeni !== location.hash) location.hash = yeni;
}

/** Writes the open calculator of Hukuk › Hesapla into the address (`&modul=`); null leaves it. */
export function modulYaz(id: string | null): void {
  const [yol = "", sorgu = ""] = location.hash.replace(/^#/, "").split("?");
  const p = new URLSearchParams(sorgu);
  if (id) {
    p.set("s", "hesap");
    p.set("modul", id);
  } else p.delete("modul");
  const q = p.toString();
  const yeni = `#${yol}${q ? `?${q}` : ""}`;
  if (yeni !== location.hash) location.hash = yeni;
}

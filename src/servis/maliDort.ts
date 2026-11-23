import { hucreYaz, type Defter } from "../google/kopya";
import type { Yanit } from "../cekirdek/yanit";

const UYARI: Record<string, string> = {
  tutar_metin: "Tutar metin olarak yazılmış.",
  iki_tutar: "Hem gelir hem gider dolu.",
  tutar_yok: "Tutar yok.",
  muvekkil_yok: "Müvekkil no yok.",
};

export function masrafUyari(kod: string): string {
  return UYARI[kod] ?? "Uyarı okunamadı.";
}

/** Moves the display amount when nevi changes. A cell that moved since the read is left as it is. */
export function neviTasi(
  defter: Defter,
  kayit: string,
  onceNevi: string,
  yeniNevi: string,
  onceGelir: string,
  onceGider: string,
  komutId: string,
): Yanit<string> {
  if (defter.canli) return { durum: "reddedildi", kod: "canli_defter" };
  const gelir = defter.oku(kayit, "gelir");
  const gider = defter.oku(kayit, "gider");
  const nevi = defter.oku(kayit, "nevi");
  if (gelir !== onceGelir || gider !== onceGider || nevi !== onceNevi) return { durum: "reddedildi", kod: "cakisma" };
  const tutar = (onceGider || onceGelir).trim();
  const hedefGelir = yeniNevi === "Avans" ? tutar : "";
  const hedefGider = yeniNevi === "Masraf" ? tutar : "";
  const a = hucreYaz(defter, onceNevi, `${komutId}-n`, kayit, "nevi", yeniNevi);
  if (a.durum !== "yazildi") return a;
  const b = hucreYaz(defter, onceGelir, `${komutId}-gelir`, kayit, "gelir", hedefGelir);
  if (b.durum !== "yazildi") return b;
  return hucreYaz(defter, onceGider, `${komutId}-gider`, kayit, "gider", hedefGider);
}

export function dosyaAta(
  defter: Defter,
  satirlar: { kayit: string; once: string; muvekkil: string }[],
  dosyaNo: string,
  dosyaMuvekkil: string,
  komutId: string,
): { yazilan: string[]; atlanan: string[] } {
  const yazilan: string[] = [];
  const atlanan: string[] = [];
  satirlar.forEach((s, i) => {
    const yanit = hucreYaz(defter, s.once, `${komutId}-${i}`, s.kayit, "dosya", dosyaNo);
    if (yanit.durum !== "yazildi") {
      atlanan.push(s.kayit);
      return;
    }
    if (!s.muvekkil.trim() && dosyaMuvekkil.trim()) {
      hucreYaz(defter, "", `${komutId}-m-${i}`, s.kayit, "muvekkil", dosyaMuvekkil);
    }
    yazilan.push(s.kayit);
  });
  return { yazilan, atlanan };
}

/** A retired masraf row stays on the grid and is drawn with a line through it. */
export function silindiCizgi(durum: string): boolean {
  return durum === "Silindi";
}

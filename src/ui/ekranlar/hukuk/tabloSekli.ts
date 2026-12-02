import { TARIFE_DONEMLI, TARIFE_YILLIK, tarifeSatiriCoz } from "../../../alan/hukuk/tarifeSatiri";
import { bindeYuzde } from "../../../alan/hukuk/tablolar";
import { ucretDonemi } from "../../../alan/hukuk/ucretDonemi";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";

/** The row shape of a table, as the editor must ask for it (inventory §C). */
export type TabloSekli = "gun" | "yillik" | "donemli" | "ucret" | "uzman" | "tekil" | "salt";

export function tabloSekli(t: TabloGorunumu["tanim"]): TabloSekli {
  if (t.salt) return "salt";
  if (t.tur === "oran") return "gun";
  if (t.ad === "asgari-ucret" || t.ad === "kidem-tavani") return "ucret";
  if (t.ad === "bilirkisi") return "uzman";
  if (t.ad === "gelir-vergisi" || t.ad === "gelir-vergisi-ucret-disi" || TARIFE_YILLIK.includes(t.ad)) return "yillik";
  if (TARIFE_DONEMLI.includes(t.ad)) return "donemli";
  return "tekil";
}

const yilAdi = /^(\d{4}) · (.+)$/;

/** The row key of a new row (the forms of C-tablo): `2027 · Genel KDV oranı`, `2026-11-01 – 2027-10-31 · PTT ücreti`, an index day, a value name. */
export function yeniAnahtar(sekil: TabloSekli, f: { ad?: string; yil?: string; bas?: string; son?: string; gun?: string; kategori?: string; dayanak?: string }): string {
  const ad = (f.ad ?? "").trim();
  switch (sekil) {
    case "yillik": return `${(f.yil ?? "").trim()} · ${ad}`;
    case "donemli": return `${f.bas ?? ""} – ${f.son ?? ""} · ${ad}`;
    case "ucret": return `${f.bas ?? ""} – ${f.son ?? ""}`;
    case "uzman": return [f.kategori ?? "", `${f.bas ?? ""} – ${f.son ?? ""}`, (f.dayanak ?? "").trim()].join(" | ");
    case "gun": return (f.gun ?? "").trim();
    default: return ad;
  }
}

/** The rows that decide a calculation of `gun` (ISO): the row in force of a rate table, or per value name the row whose year / period covers the day, else the undated row. */
export function kararVerenSatirlar(t: TabloGorunumu, gun: string): Set<string> {
  const karar = new Set<string>();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) return karar;
  if (t.tanim.tur === "oran") {
    const s = [...t.satirlar].filter((x) => x.a <= gun).sort((a, b) => b.a.localeCompare(a.a))[0];
    if (s) karar.add(s.a);
    return karar;
  }
  const adlar = new Map<string, { kapsayan?: string; yok?: string }>();
  for (const s of t.satirlar) {
    let ad = s.a;
    let kapsar = false;
    const y = yilAdi.exec(s.a);
    const d = tarifeSatiriCoz(t.tanim.ad, s.a);
    const u = ucretDonemi(s.a);
    if (y) {
      ad = y[2] ?? s.a;
      kapsar = (y[1] ?? "") === gun.slice(0, 4);
    } else if (d) {
      ad = d.ad;
      kapsar = d.bas <= gun && gun <= d.bit;
    } else if (u) {
      ad = "dönem";
      kapsar = u.bas <= gun && gun <= u.son;
    }
    const e = adlar.get(ad) ?? {};
    if (kapsar) e.kapsayan = s.a;
    else if (!y && !d && !u) e.yok = s.a;
    adlar.set(ad, e);
  }
  for (const e of adlar.values()) {
    const k = e.kapsayan ?? e.yok;
    if (k) karar.add(k);
  }
  return karar;
}

/** "= %6,831 olarak kaydedilecek" for a per-mille figure, or null when it cannot be read (more than two decimals). */
export function bindeOnizleme(binde: string): string | null {
  const y = bindeYuzde(binde);
  return y === null ? null : `= %${y} olarak kaydedilecek`;
}

/** "01.01.2027" → "2027-01-01"; anything else is returned as typed. */
export const gunIsoya = (g: string): string => g.trim().replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, "$3-$2-$1");

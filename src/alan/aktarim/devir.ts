import type { Kayit, KisaListeler, KisaListeSatiri } from "./tip";

/** What a hearing before the devir günü without a result is given (docs/VERITABANI.md §8.1): it raises nothing. */
export const SONUC_GIRILMEMIS = "devir öncesi, girilmemiş";

/** "YYYY-MM-DD" plus `n` days, with no clock and no time zone. */
export function gunEkle(iso: string, n: number): string {
  const [y, a, g] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 1970, (a ?? 1) - 1, (g ?? 1) + n));
  return d.toISOString().slice(0, 10);
}

const isoMu = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** A görev is open unless it says it is done or cancelled; a süre unless it says Yapıldı or İptal. An unreadable status counts as open. */
export function acikMi(koleksiyon: string, k: Kayit): boolean {
  const durum = k.durum;
  if (durum === undefined) return true;
  return koleksiyon === "gorevler" ? durum === "Açık" : durum === "Onaylandı";
}

/** The day that decides work or history, per kind. */
const GUN_ALANI: Readonly<Record<string, string>> = { durusmalar: "tarih", gorevler: "son", sureler: "son" };

/** Marks a record `etkin` (work) or `devirOncesi` (history); a hearing before T with no result gets the placeholder. Returns a question when a hearing has no day. */
export function devirUygula(koleksiyon: string, k: Kayit, devirGunu: string): { soru?: string } {
  const alan = GUN_ALANI[koleksiyon];
  if (!alan) return {};
  const gun = k[alan];
  if (!isoMu(gun)) {
    k.devir = koleksiyon === "durusmalar" || acikMi(koleksiyon, k) ? "etkin" : "devirOncesi";
    return koleksiyon === "durusmalar" ? { soru: "Duruşma tarihi yok; etkin sayıldı." } : {};
  }
  if (gun >= devirGunu) {
    k.devir = "etkin";
    return {};
  }
  k.devir = "devirOncesi";
  if (koleksiyon === "durusmalar" && k.sonuc === undefined && k.sonucTur === undefined) k.sonuc = SONUC_GIRILMEMIS;
  return {};
}

const metin = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);

function satir(k: Kayit, gun: string, ozet: string): KisaListeSatiri {
  const dosya = metin(k.dosya);
  const sorumlu = metin(k.sorumlu);
  return { id: k.id, gun, ozet, ...(dosya ? { dosya } : {}), ...(sorumlu ? { sorumlu } : {}) };
}

const sirala = (l: KisaListeSatiri[]): KisaListeSatiri[] => l.sort((a, b) => (a.gun < b.gun ? -1 : a.gun > b.gun ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** §8.1: open süreler whose last day fell in the 30 days before T, open görevler of the 14 days before T, hearings of the 14 days before T without a result. */
export function kisaListeKur(k: Readonly<Record<string, readonly Kayit[]>>, devirGunu: string): KisaListeler {
  const aralik = (gun: unknown, gunSayisi: number): gun is string => isoMu(gun) && gun < devirGunu && gun >= gunEkle(devirGunu, -gunSayisi);
  const sureler: KisaListeSatiri[] = [];
  for (const s of k.sureler ?? []) if (acikMi("sureler", s) && aralik(s.son, 30)) sureler.push(satir(s, s.son as string, [metin(s.tur), metin(s.dayanak)].filter(Boolean).join(" · ")));
  const gorevler: KisaListeSatiri[] = [];
  for (const g of k.gorevler ?? []) if (acikMi("gorevler", g) && aralik(g.son, 14)) gorevler.push(satir(g, g.son as string, metin(g.gorev) ?? ""));
  const durusmalar: KisaListeSatiri[] = [];
  for (const d of k.durusmalar ?? []) if (aralik(d.tarih, 14) && d.sonuc === SONUC_GIRILMEMIS) durusmalar.push(satir(d, d.tarih as string, [metin(d.mahkeme), metin(d.esas)].filter(Boolean).join(" ")));
  return { sureler: sirala(sureler), gorevler: sirala(gorevler), durusmalar: sirala(durusmalar) };
}

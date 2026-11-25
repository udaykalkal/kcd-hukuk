import type { IkiHafta, Satir } from "./sorgular";

const GUN_ADI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export const gunNo = (iso: string): number => Number(iso.slice(8, 10));
export const ayAdi = (iso: string): string => AY_ADI[Number(iso.slice(5, 7)) - 1] ?? "";
export const haftaGunu = (iso: string): number => new Date(`${iso}T12:00:00Z`).getUTCDay();
export const gunAdi = (iso: string): string => GUN_ADI[haftaGunu(iso)] ?? "";

type Tur = "durusma" | "arabuluculuk" | "toplanti" | "sure" | "gorev";
const SIRA: Tur[] = ["durusma", "arabuluculuk", "toplanti", "sure", "gorev"];
const NOUN: Record<Tur, string> = { durusma: "duruşma", arabuluculuk: "arabuluculuk", toplanti: "toplantı", sure: "süre", gorev: "görev" };

/** The lawyer's noun for a kind of work. */
const noun = (tur: Tur): string => NOUN[tur];

/** An arabuluculuk row that is a görev row (G-) is a meeting; every other row is its own kind. */
const tur = (x: Satir): Tur => (x.tur === "arabuluculuk" && x.kayitNo.toUpperCase().startsWith("G-") ? "toplanti" : x.tur);

/** Rows counted by kind, in the order a lawyer reads them: duruşma, arabuluculuk, toplantı, süre, görev. */
function sayim(satirlar: readonly Satir[]): { tur: Tur; sayi: number }[] {
  return SIRA.map((t) => ({ tur: t, sayi: satirlar.filter((x) => tur(x) === t).length })).filter((x) => x.sayi > 0);
}

/** "2 duruşma", "1 toplantı": what a list of rows holds, in the lawyer's nouns. */
export function nounlar(satirlar: readonly Satir[]): string[] {
  return sayim(satirlar).map((x) => `${x.sayi} ${noun(x.tur)}`);
}

/** A card of the top row: the figure with its noun, a line under it, and the id of the block it scrolls to. */
export interface Kart {
  id: "bugun" | "hafta" | "sure" | "geciken";
  ad: string;
  sayi: number;
  birim: string;
  alt: string;
  git: string;
  /** Kiremit: an overdue süre is among the overdue work. */
  acil: boolean;
}

const gunMetni = (iso: string): string => `${gunNo(iso)} ${ayAdi(iso)}`;

/** The four cards of the morning page. A card with no value is left out; no figure is counted into a second card's line. */
export function bugunKartlari(h: IkiHafta): Kart[] {
  const bugun = h.gunler[0];
  if (!bugun) return [];
  const kartlar: Kart[] = [];

  const bugunSayim = sayim(bugun.satirlar);
  const ilk = bugunSayim[0];
  if (ilk) kartlar.push({ id: "bugun", ad: "Bugün", sayi: ilk.sayi, birim: noun(ilk.tur), alt: bugunSayim.slice(1).map((x) => `${x.sayi} ${noun(x.tur)}`).join(" · "), git: `bg-gun-${bugun.gun}`, acil: false });

  const haftaSonuna = (7 - haftaGunu(bugun.gun)) % 7;
  const hafta = h.gunler.slice(0, haftaSonuna + 1).flatMap((g) => g.satirlar);
  if (hafta.length > 0) kartlar.push({ id: "hafta", ad: "Bu hafta", sayi: hafta.length, birim: "iş", alt: nounlar(hafta).join(" · "), git: "bg-ajanda", acil: false });

  const sureler = h.gunler.flatMap((g) => g.satirlar.filter((x) => x.tur === "sure").map((x) => ({ gun: g.gun, x })));
  const yakin = sureler.reduce<(typeof sureler)[number] | null>((en, y) => (en === null || (y.x.sonGun ?? y.gun) < (en.x.sonGun ?? en.gun) ? y : en), null);
  if (yakin) kartlar.push({ id: "sure", ad: "Süre · 14 gün", sayi: sureler.length, birim: "", alt: `${sureler.length > 1 ? "en yakını" : "son gün"} ${gunMetni(yakin.x.sonGun ?? yakin.gun)} · ${yakin.x.baslik}`, git: `bg-gun-${yakin.gun}`, acil: false });

  const toplam = h.geciken.length + h.gozdenGecir.length;
  if (toplam > 0) {
    const alt = h.geciken.length === 0 ? "gözden geçir" : h.gozdenGecir.length > 0 ? `${h.gozdenGecir.length} gözden geçir` : `en eskisi ${h.geciken[0]?.gecikmeGun ?? 0} gün`;
    kartlar.push({ id: "geciken", ad: "Gecikmiş iş", sayi: toplam, birim: "", alt, git: h.geciken.length > 0 ? "bg-geciken" : "bg-gozden", acil: h.geciken.some((x) => x.tur === "sure") });
  }
  return kartlar;
}

/** The line under the greeting: "Çarşamba 25 Kasım · 2 duruşma bugün, 1 süre yaklaşıyor"; only the day when nothing is due. */
export function gunOzeti(h: IkiHafta): string {
  const bugun = h.gunler[0];
  if (!bugun) return "";
  const durusma = bugun.satirlar.filter((x) => x.tur === "durusma").length;
  const parcalar = [durusma > 0 ? `${durusma} duruşma bugün` : "", h.sayilar.sure14 > 0 ? `${h.sayilar.sure14} süre yaklaşıyor` : ""].filter((x) => x !== "");
  const gun = `${gunAdi(bugun.gun)} ${gunMetni(bugun.gun)}`;
  return parcalar.length > 0 ? `${gun} · ${parcalar.join(", ")}` : gun;
}

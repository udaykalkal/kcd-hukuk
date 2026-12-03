import { kurusOku, type Kurus } from "../../cekirdek/para";
import { tlMetni, yarimUzak, yuzdeAl, yuzdeMetni } from "../hukuk/hesap";

export { tlMetni, yarimUzak, yuzdeAl, yuzdeMetni };

/** One working line: what is done, and the rule it comes from (article number). */
export interface Satir {
  ne: string;
  kural?: string;
}

export interface Cikti {
  ok: true;
  sonuc: {
    baslik: string;
    /** The one large figure. */
    buyuk: string;
    alt?: string;
    kalemler?: { ad: string; deger: string }[];
  };
  satirlar: Satir[];
  /** Law, article, and the table with its date. */
  dayanak: string[];
  uyarilar: string[];
  /** The numbers behind the text (kuruş, gün, ay) so a test or a later calculation can use them. */
  deger: Record<string, number>;
}

export interface Red {
  ok: false;
  metin: string;
  /** Set when a table the calculation needs has not been entered. */
  eksikTablo?: string;
  /** The form field this message belongs to (a message at that field), when it is about one input. */
  alan?: string;
}

export type Hesap = Cikti | Red;

export const red = (metin: string, alan?: string): Red => ({ ok: false, metin, ...(alan ? { alan } : {}) });
export const cikti = (c: Omit<Cikti, "ok">): Cikti => ({ ok: true, ...c });

/** "<tablo> <dönem> girilmedi · yönetici girer" */
export const tabloYok = (tablo: string, donem?: string): Red => ({
  ok: false,
  metin: `${tablo}${donem ? ` ${donem}` : ""} girilmedi · yönetici girer`,
  eksikTablo: tablo,
});

/** The ofis-onayı capsule text every calculator carries until the office confirms a worked example. */
export const ONAY_BEKLIYOR = "Ofis onayı bekliyor";

// ---------------------------------------------------------------- fields and reading

export type AlanTuru = "para" | "tarih" | "tam" | "sayi" | "yuzde" | "secim" | "evet" | "metin" | "sure" | "kesir" | "liste";

export interface Alan {
  ad: string;
  etiket: string;
  tur: AlanTuru;
  gorunur?: (g: Ham) => boolean;
  secenekler?: readonly { deger: string; etiket: string }[];
  not?: string;
  /** A value shown at first (a legal figure only when the law fixes it; never a table value). */
  varsayilan?: string;
  /** Optional: blank is fine. */
  istege?: boolean;
  /** The engine is told where the value came from: `<ad>Kaynak` is "yazilan" (typed) or "tablo" in its fields. */
  kaynakIsareti?: true;
  /** Filled from Resmî tablolar; blank means the table is not entered. */
  tablo?: { ad: string; baslik: string; deger: string; donem?: string };
}

export type Ham = Readonly<Record<string, string | undefined>>;

export interface HesapTanim {
  id: string;
  grup: "İş hukuku" | "Ceza" | "Aile ve miras" | "Kira ve taşınmaz" | "Tazminat" | "Ticaret" | "Vergi ve idare";
  ad: string;
  ne: string;
  alanlar: readonly Alan[];
  /** `bugun`: the lawyer's today (ISO), for calculators that warn about days already past; without it they give no such warning. */
  hesapla: (g: Ham, aylikAsgari?: readonly Kurus[], bugun?: string) => Hesap;
}

/** milli-units: "7,5" → 7500, "15" → 15000 (up to three decimals). */
export function sayiOku(metin: string): number | null {
  const m = /^(\d+)(?:,(\d{1,3}))?$/.exec(metin.trim().replace(/\s/g, ""));
  if (!m) return null;
  return Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0"));
}

export function tarihGecerli(iso: string | undefined): iso is string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, a, g] = iso.split("-").map(Number) as [number, number, number];
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

/** "3 yıl 6 ay 15 gün", "3y 6a 15g", "3-6-15" → days, year = 360, month = 30 (TCK practice). */
export function sureOku(metin: string): { yil: number; ay: number; gun: number } | null {
  const s = metin.trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return null;
  const tire = /^(\d+)\s*-\s*(\d+)\s*-\s*(\d+)$/.exec(s);
  if (tire) return { yil: Number(tire[1]), ay: Number(tire[2]), gun: Number(tire[3]) };
  let yil = 0;
  let ay = 0;
  let gun = 0;
  let kalan = s;
  let bulundu = false;
  const desen = /(\d+)\s*(yıl|yil|y|ay|a|gün|gun|g)\b/g;
  for (const m of s.matchAll(desen)) {
    const n = Number(m[1]);
    const b = m[2] ?? "";
    bulundu = true;
    if (b.startsWith("y")) yil += n;
    else if (b.startsWith("a")) ay += n;
    else gun += n;
    kalan = kalan.replace(m[0], "");
  }
  if (!bulundu || kalan.replace(/[\s,;]/g, "") !== "") return null;
  return { yil, ay, gun };
}

export function kesirOku(metin: string): { pay: number; payda: number } | null {
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(metin.trim());
  if (!m) return null;
  const pay = Number(m[1]);
  const payda = Number(m[2]);
  return payda > 0 ? { pay, payda } : null;
}

/** The values of a form, read once. A blank required field or an unreadable one stops with a plain sentence. */
export class Degerler {
  constructor(private readonly g: Ham) {}
  private ham(ad: string): string {
    return (this.g[ad] ?? "").trim();
  }
  var(ad: string): boolean {
    return this.ham(ad) !== "";
  }
  para(ad: string): Kurus {
    return (kurusOku(this.ham(ad)) as { ok: true; deger: Kurus }).deger;
  }
  paraO(ad: string): Kurus | undefined {
    return this.var(ad) ? this.para(ad) : undefined;
  }
  tarih(ad: string): string {
    return this.ham(ad);
  }
  tarihO(ad: string): string | undefined {
    return this.var(ad) ? this.ham(ad) : undefined;
  }
  tam(ad: string): number {
    return Number(this.ham(ad));
  }
  tamO(ad: string): number | undefined {
    return this.var(ad) ? this.tam(ad) : undefined;
  }
  sayi(ad: string): number {
    return sayiOku(this.ham(ad)) as number;
  }
  sayiO(ad: string): number | undefined {
    return this.var(ad) ? this.sayi(ad) : undefined;
  }
  sec(ad: string): string {
    return this.ham(ad);
  }
  evet(ad: string): boolean {
    return this.ham(ad) === "evet";
  }
  metin(ad: string): string {
    return this.g[ad] ?? "";
  }
  sure(ad: string): { yil: number; ay: number; gun: number } {
    return sureOku(this.ham(ad)) as { yil: number; ay: number; gun: number };
  }
  sureO(ad: string): { yil: number; ay: number; gun: number } | undefined {
    return this.var(ad) ? this.sure(ad) : undefined;
  }
  kesir(ad: string): { pay: number; payda: number } {
    return kesirOku(this.ham(ad)) as { pay: number; payda: number };
  }
  kesirO(ad: string): { pay: number; payda: number } | undefined {
    return this.var(ad) ? this.kesir(ad) : undefined;
  }
}

/** Reads and checks every field by its kind. A missing table says so by name. */
export function oku(girilen: Ham, alanlar: readonly Alan[]): { ok: true; d: Degerler } | Red {
  const g: Record<string, string | undefined> = { ...girilen };
  for (const a of alanlar) if ((g[a.ad] ?? "").trim() === "" && a.varsayilan !== undefined) g[a.ad] = a.varsayilan;
  for (const a of alanlar) {
    if (a.gorunur && !a.gorunur(g)) { delete g[a.ad]; continue; }
    const v = (g[a.ad] ?? "").trim();
    if (v === "") {
      if (a.istege) continue;
      if (a.tablo) {
        const dn = a.tablo.donem ? (g[a.tablo.donem] ?? "").trim() : "";
        return tabloYok(a.tablo.baslik, dn ? trTarih(dn) : undefined);
      }
      if (a.tur === "evet") continue;
      return red(`${a.etiket} girilmedi.`);
    }
    const kotu = (): Red => red(`${a.etiket} okunamadı.`);
    if (a.tur === "para") {
      const k = kurusOku(v);
      if (!k.ok) return kotu();
      if (k.deger < 0) return red(`${a.etiket} sıfırdan küçük olamaz.`);
    }
    if (a.tur === "tarih" && !tarihGecerli(v)) return kotu();
    if (a.tur === "tam" && !/^\d{1,9}$/.test(v)) return kotu();
    if ((a.tur === "sayi" || a.tur === "yuzde") && sayiOku(v) === null) return kotu();
    if (a.tur === "sure" && sureOku(v) === null) return kotu();
    if (a.tur === "kesir" && kesirOku(v) === null) return kotu();
    if (a.tur === "secim" && a.secenekler && !a.secenekler.some((s) => s.deger === v)) return kotu();
  }
  return { ok: true, d: new Degerler(g) };
}

// ---------------------------------------------------------------- dates (ISO strings, UTC days)

const GUN_MS = 86_400_000;
export const gunNo = (iso: string): number => {
  const [y, a, g] = iso.split("-").map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, a - 1, g) / GUN_MS);
};
export const gunIso = (n: number): string => new Date(n * GUN_MS).toISOString().slice(0, 10);
export const gunEkle = (iso: string, n: number): string => gunIso(gunNo(iso) + n);
export const gunFarki = (bas: string, bit: string): number => gunNo(bit) - gunNo(bas);
export const trTarih = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

function ayGunu(y: number, a: number): number {
  return new Date(Date.UTC(y, a, 0)).getUTCDate();
}

/** Adds calendar months; a day that does not exist in the target month becomes that month's last day. */
export function ayEkle(iso: string, n: number): string {
  const [y, a, g] = iso.split("-").map(Number) as [number, number, number];
  const toplam = y * 12 + (a - 1) + n;
  const yy = Math.floor(toplam / 12);
  const aa = toplam - yy * 12 + 1;
  const gg = Math.min(g, ayGunu(yy, aa));
  return `${String(yy).padStart(4, "0")}-${String(aa).padStart(2, "0")}-${String(gg).padStart(2, "0")}`;
}
export const yilEkle = (iso: string, n: number): string => ayEkle(iso, n * 12);

/** From `bas` to the end of `bit`, both days counted: whole years, months and days. */
export function sureHesapla(bas: string, bit: string): { yil: number; ay: number; gun: number; toplamAy: number } {
  const son = gunEkle(bit, 1);
  const [y1, a1] = bas.split("-").map(Number) as [number, number];
  const [y2, a2] = son.split("-").map(Number) as [number, number];
  let ay = (y2 - y1) * 12 + (a2 - a1);
  while (ay > 0 && ayEkle(bas, ay) > son) ay--;
  return { yil: Math.floor(ay / 12), ay: ay % 12, gun: gunFarki(ayEkle(bas, ay), son), toplamAy: ay };
}

/** Full years between a birth date and a day (the birthday itself counts). */
export function yasHesapla(dogum: string, gun: string): number {
  let y = Number(gun.slice(0, 4)) - Number(dogum.slice(0, 4));
  if (yilEkle(dogum, y) > gun) y--;
  return y;
}

export const sureMetni = (yil: number, ay: number, gun: number): string => {
  const p: string[] = [];
  if (yil) p.push(`${yil} yıl`);
  if (ay) p.push(`${ay} ay`);
  if (gun) p.push(`${gun} gün`);
  return p.length ? p.join(" ") : "0 gün";
};

// ---------------------------------------------------------------- money

/** `round(k × pay / payda)` once, half away from zero; null when out of range. */
export function oranlaK(k: number, pay: number, payda: number): Kurus {
  return (yarimUzak(BigInt(k) * BigInt(pay), BigInt(payda)) ?? 0) as Kurus;
}

/** Sentences in days for ceza arithmetic: year = 360, month = 30. */
export const cezaGun = (s: { yil: number; ay: number; gun: number }): number => s.yil * 360 + s.ay * 30 + s.gun;
export const cezaBol = (gun: number): { yil: number; ay: number; gun: number } => ({
  yil: Math.floor(gun / 360),
  ay: Math.floor((gun % 360) / 30),
  gun: gun % 30,
});

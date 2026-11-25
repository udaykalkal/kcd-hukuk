import { pasifMi } from "../../../alan/dosya/sorgular";
import { BIRLESTIRME_ALANLARI, type Sayilar, type Taraf } from "../../../alan/muvekkil/sorgular";

/** How many records hang on a client (the rows a merge decides by). */
export const kayitSayisi = (t: Taraf): number => t.sayilar.dosya + t.sayilar.durusma + t.sayilar.tahsilat + t.sayilar.masraf + t.sayilar.anlasma + t.sayilar.diger;

const numara = (no: string): number => Number(/(\d+)\s*$/.exec(no)?.[1] ?? 0);

/** The one that stays by default: the one with more records, a tie goes to the smaller number; a pasif one never stays when the other is active. */
export function varsayilanKalan(a: Taraf, b: Taraf): string {
  if (pasifMi(a.durum) !== pasifMi(b.durum)) return pasifMi(a.durum) ? b.no : a.no;
  const fark = kayitSayisi(a) - kayitSayisi(b);
  if (fark !== 0) return fark > 0 ? a.no : b.no;
  return numara(a.no) <= numara(b.no) ? a.no : b.no;
}

/** The suffix a Turkish number takes after an apostrophe, by how its last digit is read. */
const SON_RAKAM: Record<string, { in: string; e: string }> = {
  "0": { in: "ın", e: "a" }, "1": { in: "in", e: "e" }, "2": { in: "nin", e: "ye" }, "3": { in: "ün", e: "e" }, "4": { in: "ün", e: "e" },
  "5": { in: "in", e: "e" }, "6": { in: "nın", e: "ya" }, "7": { in: "nin", e: "ye" }, "8": { in: "in", e: "e" }, "9": { in: "un", e: "a" },
};
/** `M-0249` → `M-0249'un` (genitive), `M-0081` → `M-0081'e` (dative). */
export function ek(no: string, hal: "in" | "e"): string {
  const son = /(\d)\s*$/.exec(no)?.[1] ?? "0";
  return `${no}'${SON_RAKAM[son]?.[hal] ?? ""}`;
}

const PARCALAR: readonly { alan: keyof Sayilar; tek: string }[] = [
  { alan: "dosya", tek: "dosyası" },
  { alan: "durusma", tek: "duruşması" },
  { alan: "tahsilat", tek: "tahsilatı" },
  { alan: "masraf", tek: "masrafı" },
  { alan: "anlasma", tek: "anlaşması" },
  { alan: "diger", tek: "diğer kaydı" },
];

/** "M-0249'un 12 dosyası, 31 tahsilatı M-0081'e taşınacak; M-0249 silinmez, 'Birleştirildi' olarak kalır." */
export function ozetCumlesi(kalan: Taraf, giden: Taraf): string {
  const parca = PARCALAR.filter((p) => giden.sayilar[p.alan] > 0).map((p) => `${giden.sayilar[p.alan]} ${p.tek}`);
  const tasinan = parca.length > 0 ? `${ek(giden.no, "in")} ${parca.join(", ")} ${ek(kalan.no, "e")} taşınacak` : `${giden.no} üzerinde taşınacak kayıt yok`;
  return `${tasinan}; ${giden.no} silinmez, 'Birleştirildi' olarak kalır.`;
}

export interface AlanFarki {
  alan: string;
  ad: string;
  kalan: string;
  giden: string;
  /** The value can be chosen over the staying one's (a Drive folder cannot). */
  alinabilir: boolean;
}

const kat = (s: string): string => s.trim().toLocaleLowerCase("tr");

/** The fields filled on both and different: the lawyer chooses for each. */
export function alanFarklari(kalan: Taraf, giden: Taraf): AlanFarki[] {
  return BIRLESTIRME_ALANLARI.filter((f) => kalan.alanlar[f.alan] && giden.alanlar[f.alan] && kat(kalan.alanlar[f.alan] ?? "") !== kat(giden.alanlar[f.alan] ?? "")).map((f) => ({ alan: f.alan, ad: f.ad, kalan: kalan.alanlar[f.alan] ?? "", giden: giden.alanlar[f.alan] ?? "", alinabilir: f.alinabilir }));
}

/** The fields only the going client has filled: they are filled in on the staying one. */
export function doldurulacak(kalan: Taraf, giden: Taraf): string[] {
  return BIRLESTIRME_ALANLARI.filter((f) => !kalan.alanlar[f.alan] && giden.alanlar[f.alan]).map((f) => f.ad);
}

export const buroFarkli = (a: Taraf, b: Taraf): boolean => [...a.buro.split("+")].map(kat).filter(Boolean).sort().join("+") !== b.buro.split("+").map(kat).filter(Boolean).sort().join("+");

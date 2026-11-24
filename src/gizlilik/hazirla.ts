import type { Kurus } from "../cekirdek/para";
import { temizYap, type Temiz } from "../cekirdek/temiz";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { gorevAdi, yonerge } from "./yonerge";

export const ISLER = ["cevap", "rapor", "yaz", "duzenle", "eksik", "arastir", "eposta", "takvim", "emsal", "disa"] as const;
export type Is = (typeof ISLER)[number];
export type RaporTuru = "Durum" | "İnceleme" | "Karşılaştır" | "Kronoloji";

export interface IstekDosya {
  kayitNo?: string;
  muvekkil?: string;
  tur?: string;
  karsi?: string;
  mahkeme?: string;
  esas?: string;
  konu?: string;
  durum?: string;
  sureler?: { baslik: string; tarih: string }[];
  durusmalar?: { tarih: string; saat?: string; konu?: string }[];
}

export interface IstekBelge {
  id: string;
  ad: string;
  metin: string;
  isaretli: boolean;
}

export interface Istek {
  is: string;
  soru: string;
  rapor?: RaporTuru;
  dosya?: IstekDosya;
  belgeler: IstekBelge[];
  acikBelge?: { ad: string; metin: string };
  /** The template the lawyer chose ("Bununla yaz", "Şablonla yaz"): its structure is kept, its fields are filled. */
  sablon?: { ad: string; metin: string };
  talimat?: string;
  gizlenecekTutarlar: Kurus[];
  simdi: string;
  kim: string;
}

export interface Govde {
  istem: Temiz;
  belgeler: { id: string; ad: string }[];
}

const DOSYA_ANAHTAR = ["kayitNo", "muvekkil", "tur", "karsi", "mahkeme", "esas", "konu", "durum"] as const;
const ONBIR = /(?<!\d)\d{11}(?!\d)/g;
const GELIR = "[Gelir tutarı gizlendi]";
const HANELI = "[11 haneli no gizlendi]";

export function belgeButcesi(
  belgeler: readonly { id: string; metin: string }[],
  toplam = 110_000,
  her = 25_000,
): { alinan: { id: string; metin: string; kisaltildi: boolean }[]; atlanan: string[] } {
  const alinan: { id: string; metin: string; kisaltildi: boolean }[] = [];
  const atlanan: string[] = [];
  let kalan = toplam;
  for (const belge of belgeler) {
    if (kalan < 501) {
      atlanan.push(belge.id);
      continue;
    }
    const pay = Math.min(her, kalan, belge.metin.length);
    alinan.push({ id: belge.id, metin: belge.metin.slice(0, pay), kisaltildi: pay < belge.metin.length });
    kalan -= pay;
  }
  return { alinan, atlanan };
}

function yazimlar(tutar: number): string[] {
  const mutlak = Math.abs(Math.trunc(tutar));
  const lira = Math.floor(mutlak / 100);
  const kurus = mutlak % 100;
  const duz = String(lira);
  const grup = duz.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (kurus === 0) {
    const sifir = grup === duz ? [duz, `${duz}.00`, `${duz},00`] : [grup, duz, `${grup},00`, `${duz}.00`, `${duz},00`];
    return [...new Set(sifir)];
  }
  const kk = String(kurus).padStart(2, "0");
  return [`${grup},${kk}`, `${duz}.${kk}`, `${duz},${kk}`];
}

function tutarGizle(metin: string, tutarlar: readonly number[]): { metin: string; n: number } {
  const yazim = [...new Set(tutarlar.flatMap(yazimlar))].sort((a, b) => b.length - a.length);
  let n = 0;
  let cikti = metin;
  for (const biri of yazim) {
    const kacis = biri.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![\\d.,])${kacis}(?!\\d|(?:[.,]\\d))`, "g");
    cikti = cikti.replace(re, () => {
      n += 1;
      return GELIR;
    });
  }
  return { metin: cikti, n };
}

function haneGizle(metin: string): { metin: string; n: number } {
  let n = 0;
  const cikti = metin.replace(ONBIR, () => {
    n += 1;
    return HANELI;
  });
  return { metin: cikti, n };
}

function metinGizle(metin: string, tutarlar: readonly number[], soruMu: boolean): { metin: string; hane: number; tutar: number } {
  const hane = haneGizle(metin);
  if (soruMu) return { metin: hane.metin, hane: hane.n, tutar: 0 };
  const tutar = tutarGizle(hane.metin, tutarlar);
  return { metin: tutar.metin, hane: hane.n, tutar: tutar.n };
}

function dosyaBlok(dosya: IstekDosya | undefined, tutarlar: readonly number[]): { metin: string; hane: number; tutar: number } {
  if (!dosya) return metinGizle("yok", tutarlar, false);
  const satirlar: string[] = [];
  const ham = dosya as IstekDosya & Record<string, unknown>;
  for (const anahtar of DOSYA_ANAHTAR) {
    const deger = ham[anahtar];
    if (typeof deger === "string" && deger) satirlar.push(`${anahtar}: ${deger}`);
  }
  for (const sure of dosya.sureler ?? []) satirlar.push(`sure: ${sure.baslik} ${sure.tarih}`);
  for (const durusma of dosya.durusmalar ?? []) satirlar.push(`durusma: ${durusma.tarih} ${durusma.saat ?? ""} ${durusma.konu ?? ""}`.trim());
  return metinGizle(satirlar.join("\n") || "yok", tutarlar, false);
}

/** The only function that may build a model request. */
export function hazirla(istek: Istek): Sonuc<{ govde: Govde; iz: string }> {
  if (!(ISLER as readonly string[]).includes(istek.is)) return red("is_gecersiz");
  if (istek.is === "emsal") return red("ictihat_yok");
  if (!istek.soru.trim()) return red("soru_bos");
  const secilmeyen = istek.belgeler.find((b) => !b.isaretli);
  if (secilmeyen) return red("belge_secilmedi", { ad: secilmeyen.ad });

  const butce = belgeButcesi(istek.belgeler);
  const tutarlar = istek.gizlenecekTutarlar;
  let hane = 0;
  let gelir = 0;
  const parca = (metin: string, soruMu = false) => {
    const g = metinGizle(metin, tutarlar, soruMu);
    hane += g.hane;
    gelir += g.tutar;
    return g.metin;
  };

  const dosya = dosyaBlok(istek.dosya, tutarlar);
  hane += dosya.hane;
  gelir += dosya.tutar;
  const belgeler = butce.alinan.map((b) => {
    const g = metinGizle(b.metin, tutarlar, false);
    hane += g.hane;
    gelir += g.tutar;
    const adG = metinGizle(istek.belgeler.find((x) => x.id === b.id)?.ad ?? b.id, tutarlar, false);
    hane += adG.hane;
    gelir += adG.tutar;
    return { id: b.id, ad: adG.metin, metin: g.metin };
  });
  const acik = istek.acikBelge ? parca(`${istek.acikBelge.ad}\n${istek.acikBelge.metin}`) : "";
  const sablon = istek.sablon ? parca(`${istek.sablon.ad}\n${istek.sablon.metin}`) : "";
  const talimat = istek.talimat ? parca(istek.talimat) : "";
  const soru = parca(istek.soru.trim(), true);

  const belgeBlok = belgeler.length
    ? "OKUNACAK BELGELER\n" + belgeler.map((b) => `- ${b.ad} [${b.id}]\n${b.metin}`).join("\n")
    : "OKUNACAK BELGELER: yok (yalnız dosya bilgileri).";
  const istem = [
    "GÖREV\n" + gorevAdi(istek.is, istek.rapor),
    // the same directions for every model of every provider (yonerge.ts); the office's own instruction comes after the dosya
    "KURALLAR\n" + yonerge(istek.is, istek.rapor, { belgeVar: belgeler.length > 0, sablonVar: Boolean(istek.sablon), dosyaVar: Boolean(istek.dosya) }),
    "DOSYA BİLGİLERİ\n" + dosya.metin,
    belgeBlok,
    acik ? "AÇIK BELGE\n" + acik : "",
    sablon ? "ŞABLON (düzeni korunacak)\n" + sablon : "",
    talimat ? "OFİS TALİMATI\n" + talimat : "",
    "SORU\n" + soru,
  ]
    .filter(Boolean)
    .join("\n\n");

  const iz = `${istek.simdi} · ${istek.kim} · ${istek.is} · ${belgeler.length} belge · 11 haneli no gizlendi: ${hane} · Gelir tutarı gizlendi: ${gelir}`;
  return tamam({ govde: { istem: temizYap(istem), belgeler: belgeler.map(({ id, ad }) => ({ id, ad })) }, iz });
}

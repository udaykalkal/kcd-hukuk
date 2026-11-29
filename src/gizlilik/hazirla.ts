import type { Kurus } from "../cekirdek/para";
import { temizYap, type Temiz } from "../cekirdek/temiz";
import { VERI_HATIRLATMA, VERI_KURALI, veriBlok, yeniKapi } from "../cekirdek/veriBlok";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { MaskeTablosu, maskeMetni, type MaskeSayilari } from "./maske";
import { gorevAdi, yonerge } from "./yonerge";

export const ISLER = ["cevap", "rapor", "yaz", "duzenle", "eksik", "arastir", "eposta", "takvim", "emsal", "disa"] as const;
export type Is = (typeof ISLER)[number];
export type RaporTuru = "Durum" | "İnceleme" | "Karşılaştır" | "Kronoloji";

export interface IstekDosya {
  kayitNo?: string;
  muvekkil?: string;
  tur?: string;
  karsi?: string;
  sifat?: string;
  mahkeme?: string;
  esas?: string;
  konu?: string;
  durum?: string;
  gecikmis?: {baslik:string;tarih:string}[];
  sureler?: { baslik: string; tarih: string }[];
  durusmalar?: { tarih: string; saat?: string; konu?: string }[];
}

export interface IstekBelge {
  id: string;
  ad: string;
  metin: string;
  isaretli: boolean;
  kisaltildi?: boolean;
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
  /** Plate numbers are masked only when asked (default off). */
  maskePlaka?: boolean;
  adlariGizle?: boolean;
  konusma?:string;
  secim?:string;
  /** The token of the fenced data blocks; drawn fresh for every request unless a test fixes it. */
  kapi?: string;
}

export interface Govde {
  istem: Temiz;
  belgeler: { id: string; ad: string }[];
}

/** What `hazirla` hands back besides the request: the counts of what was masked and the way back to the real values. */
export interface Hazir {
  govde: Govde;
  iz: string;
  maske: MaskeSayilari;
  /** Real values back into a model answer. */
  geri(metin: string): string;
  /** The same for an answer that arrives in pieces; call `bitir` at the end. */
  geriAkis(ver: (parca: string) => void): { ver: (parca: string) => void; bitir: () => void };
}

const DOSYA_ANAHTAR = ["kayitNo", "muvekkil", "tur", "sifat", "karsi", "mahkeme", "esas", "konu", "durum"] as const;
const ONBIR = /(?<!\d)\d{11}(?!\d)/g;
const GELIR = "[Gelir tutarı gizlendi]";
const HANELI = "[11 haneli no gizlendi]";

export function belgeButcesi(
  belgeler: readonly { id: string; metin: string }[],
  toplam = 400_000,
  her = 200_000,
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

function metinGizle(metin: string, tutarlar: readonly number[], soruMu: boolean, maske: (m: string) => string): { metin: string; hane: number; tutar: number } {
  const hane = haneGizle(maske(metin));
  if (soruMu) return { metin: hane.metin, hane: hane.n, tutar: 0 };
  const tutar = tutarGizle(hane.metin, tutarlar);
  return { metin: tutar.metin, hane: hane.n, tutar: tutar.n };
}

function dosyaBlok(dosya: IstekDosya | undefined, tutarlar: readonly number[], maske: (m: string) => string): { metin: string; hane: number; tutar: number } {
  if (!dosya) return metinGizle("yok", tutarlar, false, maske);
  const satirlar: string[] = [];
  const ham = dosya as IstekDosya & Record<string, unknown>;
  for (const anahtar of DOSYA_ANAHTAR) {
    const deger = ham[anahtar];
    if (typeof deger === "string" && deger) satirlar.push(`${anahtar}: ${deger}`);
  }
  for (const sure of dosya.gecikmis ?? []) satirlar.push(`Süresi geçmiş açık kayıt: ${sure.baslik} ${sure.tarih}`);
  for (const sure of dosya.sureler ?? []) satirlar.push(`sure: ${sure.baslik} ${sure.tarih}`);
  for (const durusma of dosya.durusmalar ?? []) satirlar.push(`durusma: ${durusma.tarih} ${durusma.saat ?? ""} ${durusma.konu ?? ""}`.trim());
  return metinGizle(satirlar.join("\n") || "yok", tutarlar, false, maske);
}

/** The only function that may build a model request. */
export function hazirla(istek: Istek): Sonuc<Hazir> {
  if (!(ISLER as readonly string[]).includes(istek.is)) return red("is_gecersiz");
  if (!istek.soru.trim()) return red("soru_bos");
  const secilmeyen = istek.belgeler.find((b) => !b.isaretli);
  if (secilmeyen) return red("belge_secilmedi", { ad: secilmeyen.ad });

  const butce = belgeButcesi(istek.belgeler);
  const tutarlar = istek.gizlenecekTutarlar;
  const tablo = new MaskeTablosu();
  const maske = (m: string) => tablo.maskele(m, { plaka: istek.maskePlaka === true, adlar:istek.adlariGizle ? [istek.dosya?.muvekkil ?? "",istek.dosya?.karsi ?? ""].filter(Boolean) : [] });
  const kapi = istek.kapi ?? yeniKapi();
  let hane = 0;
  let gelir = 0;
  const parca = (metin: string, soruMu = false) => {
    const g = metinGizle(metin, tutarlar, soruMu, maske);
    hane += g.hane;
    gelir += g.tutar;
    return g.metin;
  };

  const dosya = dosyaBlok(istek.dosya, tutarlar, maske);
  hane += dosya.hane;
  gelir += dosya.tutar;
  const belgeler = butce.alinan.map((b) => {
    const g = metinGizle(b.metin, tutarlar, false, maske);
    hane += g.hane;
    gelir += g.tutar;
    const adG = metinGizle(istek.belgeler.find((x) => x.id === b.id)?.ad ?? b.id, tutarlar, false, maske);
    hane += adG.hane;
    gelir += adG.tutar;
    return { id: b.id, ad: adG.metin, metin: g.metin };
  });
  const acik = istek.acikBelge ? veriBlok(parca(istek.acikBelge.ad), parca(istek.acikBelge.metin), kapi) : "";
  const sablon = istek.sablon ? veriBlok(parca(istek.sablon.ad), parca(istek.sablon.metin), kapi) : "";
  const talimat = istek.talimat ? parca(istek.talimat) : "";
  const soru = parca(istek.soru.trim(), true);

  const belgeBlok = belgeler.length
    ? "OKUNACAK BELGELER\n" + belgeler.map((b) => veriBlok(`${b.ad} [${b.id}]`, b.metin, kapi)).join("\n")
    : "OKUNACAK BELGELER: yok (yalnız dosya bilgileri).";
  const istem = [
    "GÖREV\n" + gorevAdi(istek.is, istek.rapor),
    // the same directions for every model of every provider (yonerge.ts); the office's own instruction comes after the dosya
    "KURALLAR\n" + yonerge(istek.is, istek.rapor, { belgeVar: belgeler.length > 0, sablonVar: Boolean(istek.sablon), dosyaVar: Boolean(istek.dosya) }) + `\n- ${VERI_KURALI}`,
    "DOSYA BİLGİLERİ\n" + veriBlok("Dosya bilgileri", dosya.metin, kapi),
    ...((butce.atlanan.length || butce.alinan.some(b => b.kisaltildi) || istek.belgeler.some(b => b.kisaltildi)) ? ["Kapsam sınırlı. Yalnız aktarılan bölümleri değerlendirebilirsin. Eksiksiz inceleme yaptığını söyleme."] : []),
    belgeBlok,
    istek.konusma ? veriBlok("Önceki konuşma · doğrulanmamış bağlam",parca(istek.konusma),kapi) : "",
    istek.secim ? veriBlok("Düzenlenecek seçim",parca(istek.secim),kapi) : "",
    acik ? "AÇIK BELGE\n" + acik : "",
    sablon ? "ŞABLON (düzeni korunacak)\n" + sablon : "",
    talimat ? "OFİS TALİMATI\n" + talimat : "",
    "SORU\n" + soru,
    // said again at the very end, after every document, where an injected line would otherwise have the last word
    VERI_HATIRLATMA,
  ]
    .filter(Boolean)
    .join("\n\n");

  const sayilar = tablo.sayilar();
  const maskeli = maskeMetni(sayilar);
  const iz = `${istek.simdi} · ${istek.kim} · ${istek.is} · ${belgeler.length} belge · 11 haneli no gizlendi: ${hane} · Gelir tutarı gizlendi: ${gelir}${maskeli ? ` · Maskelenen: ${maskeli}` : ""}`;
  return tamam({ govde: { istem: temizYap(istem), belgeler: belgeler.map(({ id, ad }) => ({ id, ad })) }, iz, maske: sayilar, geri: tablo.geri, geriAkis: (ver) => tablo.geriAkis(ver) });
}

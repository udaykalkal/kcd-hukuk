import { hucreYaz, type Defter } from "../google/kopya";
import { driveKaydet, postaTaslagi, takvimKuyruk, takvimOneri } from "../google/sonra";
import type { Yanit } from "../cekirdek/yanit";

export interface CihazBellek {
  sohbet: string[];
  taslak: string[];
  ocr: string[];
  gelir: string[];
  gun: string;
}

export function bosBellek(gun: string): CihazBellek {
  return { sohbet: [], taslak: [], ocr: [], gelir: [], gun };
}

/** Çıkış and a profile change drop chats, drafts and OCR text. Gelir waiting rows stay. */
export function cihazTemizle(bellek: CihazBellek): CihazBellek {
  return { sohbet: [], taslak: [], ocr: [], gelir: [...bellek.gelir], gun: bellek.gun };
}

export function eskiyiSil(bellek: CihazBellek, bugun: string): CihazBellek {
  const eski = gunFarki(bellek.gun, bugun) > 30;
  return eski ? cihazTemizle(bellek) : bellek;
}

export function depoAnahtari(ad: string): string {
  const govde = ad.replace(/^kcd2:/, "");
  return `kcd2:${govde}`;
}

export function klasorAdi(kayit: string, ad: string | undefined): string {
  const ek = ad && ad !== "undefined" ? ad : kayit;
  const adlandi = `${kayit} ${ek}`.trim();
  return adlandi.endsWith("(undefined)") ? kayit : adlandi;
}

/** A tahsilat and its grid cell are one write. One side alone writes nothing. */
export function gelirCifti(defter: Defter, onceT: string, onceG: string, komutId: string, kayit: string, tahsilat: string, izgara: string): Yanit<string> {
  if (!tahsilat.trim() || !izgara.trim()) return { durum: "reddedildi", kod: "zorunlu_alan" };
  if (defter.oku(kayit, "tahsilat") === undefined || defter.oku(kayit, "izgara") === undefined) return { durum: "reddedildi", kod: "sutun_yok" };
  const a = hucreYaz(defter, onceT, `${komutId}-t`, kayit, "tahsilat", tahsilat);
  if (a.durum !== "yazildi") return a;
  const b = hucreYaz(defter, onceG, `${komutId}-g`, kayit, "izgara", izgara);
  if (b.durum !== "yazildi") {
    hucreYaz(defter, tahsilat, `${komutId}-geri`, kayit, "tahsilat", onceT);
    return b;
  }
  return b;
}

export function evrakBildir(satirlar: { kayit: string; kanal: string }[]): { kayit: string }[] {
  return satirlar.filter((s) => s.kanal === "uyap" || s.kanal === "uets").map((s) => ({ kayit: s.kayit }));
}

export function bugunEksik(girdi: { bildirilmedi: boolean; klasor: boolean; siradaki: boolean }): string[] {
  const liste: string[] = [];
  if (girdi.bildirilmedi) liste.push("bildirilmedi");
  if (girdi.klasor) liste.push("klasor");
  if (!girdi.siradaki) liste.push("siradaki");
  return liste;
}

export function bitenOneri(): { uygulandi: false; oneri: true } {
  return { uygulandi: false, oneri: true };
}

export function surumKiyas(yayin: string, gelen: string): "yeni" | "ayni" {
  return gelen !== yayin ? "yeni" : "ayni";
}

export function kiraSuruyor(bitis: string, simdi: string, yazim: boolean): string {
  if (!yazim) return bitis;
  return simdi > bitis ? simdi : bitis;
}

export function ciftEsas(defter: Defter, kayitlar: readonly string[], esas: string): boolean {
  return kayitlar.filter((kayit) => defter.oku(kayit, "esas") === esas).length > 1;
}

export function makbuzDosyasi(sayfaYazildi: boolean, kayit: string): { durum: "yazildi"; ad: string } | { durum: "reddedildi" } {
  const dosya = driveKaydet({
    sayfaYazildi,
    klasorId: "kcd-alt",
    ebeveyn: ["1SSCQseydx7ybQDIj0tQ-t6P6y_z80Hxk"],
    kayitNo: kayit,
    yeni: true,
    revizyon: "",
    okunanRevizyon: "",
  });
  if (dosya.durum !== "yazildi" || !dosya.ad) return { durum: "reddedildi" };
  return { durum: "yazildi", ad: dosya.ad };
}

export function ekstreMetni(yil: string, satirlar: { kayit: string; tutar: string }[]): { tur: "ekstre"; yil: string; satir: number } {
  return { tur: "ekstre", yil, satir: satirlar.length };
}

export function sablonGeri(oldu: boolean): string {
  return oldu ? "Geri alındı." : "Geri alınamadı. Şablon duruyor.";
}

export function ozetYaz(defter: Defter, once: string, komutId: string, kayit: string, metin: string): Yanit<string> {
  return hucreYaz(defter, once, komutId, kayit, "ozet", metin);
}

export function sorumluYaz(defter: Defter, once: string, komutId: string, kayit: string, ad: string): Yanit<string> {
  return hucreYaz(defter, once, komutId, kayit, "sorumlu", ad);
}

export function toplantiYaz(defter: Defter, once: string, komutId: string, kayit: string, konu: string): Yanit<string> {
  return hucreYaz(defter, once, komutId, kayit, "konu", konu);
}

export function sureHucre(defter: Defter, once: string, komutId: string, kayit: string, gun: string): Yanit<string> {
  return hucreYaz(defter, once, komutId, kayit, "sonGun", gun);
}

/** A new kayıt no is the one already on the sheet. Memory does not invent one. */
export function yeniNumara(tablodaki: string | undefined): { durum: "hazir"; kayit: string } | { durum: "reddedildi" } {
  const no = tablodaki?.trim() ?? "";
  if (!no) return { durum: "reddedildi" };
  return { durum: "hazir", kayit: no };
}

export function baglantiDosyasi(rol: string, dosyaId: string): { rol: string; dosyaId: string } | { durum: "reddedildi" } {
  if (!rol.trim() || !dosyaId.trim()) return { durum: "reddedildi" };
  return { rol, dosyaId };
}

export function kaynaktaKisi(metin: string): boolean {
  return /@/.test(metin) || /\b\d{11}\b/.test(metin);
}

export function okunamayanIs(okunamadi: boolean): { durum: "reddedildi" } | { durum: "surer" } {
  return okunamadi ? { durum: "reddedildi" } : { durum: "surer" };
}

export function yenidenYaz(metin: string, ek: string): { bellek: true; metin: string } {
  return { bellek: true, metin: `${metin}\n${ek}`.trim() };
}

export { postaTaslagi, takvimKuyruk, takvimOneri };

function gunFarki(eski: string, yeni: string): number {
  const sayi = (iso: string) => {
    const [y, a, g] = iso.split("-").map((p) => Number(p));
    if (!y || !a || !g) return 0;
    return y * 372 + a * 31 + g;
  };
  return sayi(yeni) - sayi(eski);
}

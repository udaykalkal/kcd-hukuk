import { belgeListesi, type BelgeSatiri } from "../alan/belge/liste";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";
import { uygulamaCanli } from "./sureDepo";

export type { BelgeSatiri };

/** A draft that is only in this session's memory (no row yet). */
export interface BellekTaslagi {
  id: string;
  ad: string;
  dosyaNo: string;
  /** The kind of paper ("Dilekçe", "Şablonsuz"...). */
  tur?: string;
}

/** The Belgeler list: every BELGE KAYITLARI row and the session's unsaved drafts. Null when the tab is not read. */
export function belgeGorunumu(m: Magaza, taslaklar: readonly BellekTaslagi[], kim: string, p: { arama?: string; durum?: string } = {}): { satirlar: BelgeSatiri[]; sayi: number } | null {
  const d = depoKur(m);
  if (!d.ok || !d.deger.kayitTablolari.belge) return null;
  return belgeListesi(
    d.deger,
    taslaklar.map((t) => ({ taslakId: t.id, ad: t.ad, ...(t.tur ? { tur: t.tur } : {}), ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}), kim, neZaman: "" })),
    { ...(p.arama ? { arama: p.arama } : {}), ...(p.durum ? { durum: p.durum } : {}) },
  );
}

/** What is needed of a session draft to say which saved record it stands for. */
export interface TaslakIzi {
  id: string;
  ad?: string;
  dosyaNo: string;
  drive?: { id?: string; ad: string };
  degisti?: string;
  gonderim?: unknown;
}

const ayniBelge = (t: TaslakIzi, k: OkunanKayit): boolean => {
  const ham = (alan: string) => (k.alanlar[alan]?.ham ?? "").trim();
  return t.drive?.id ? t.drive.id === ham("belge") : t.drive?.ad === ham("ad") && t.dosyaNo === ham("dosyaNo");
};

/**
 * Session copies whose saved record has been removed and that hold nothing of their own (saved to Drive, unchanged):
 * they go out of sight with the record. Nothing is thrown away here, so "Geri al" brings both back.
 */
export function silinenKopyalar(m: Magaza, taslaklar: readonly TaslakIzi[]): Set<string> {
  const satirlar = m.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === TUR.belge)?.okuma?.kayitlar ?? [];
  const canli = uygulamaCanli(m);
  const gitti = satirlar.filter((k) => !canli(k));
  if (gitti.length === 0) return new Set();
  const duran = satirlar.filter(canli);
  return new Set(taslaklar.filter((t) => t.drive && !t.degisti && !t.gonderim && gitti.some((k) => ayniBelge(t, k)) && !duran.some((k) => ayniBelge(t, k))).map((t) => t.id));
}

/** The saved record a session draft stands for, or null (never saved, or the record was removed). */
export function taslakKaydi(m: Magaza, t: TaslakIzi): BelgeSatiri | null {
  if (!t.drive) return null;
  const satirlar = belgeGorunumu(m, [], "")?.satirlar ?? [];
  return satirlar.find((s) => (t.drive?.id ? s.driveId === t.drive.id : s.ad === t.drive?.ad && (s.dosya ?? "") === t.dosyaNo)) ?? null;
}

/** The session's unsaved drafts as list rows when no store is read (not connected): the dosya is only its number. */
export function taslakSatirlari(taslaklar: readonly BellekTaslagi[], kim: string): BelgeSatiri[] {
  return taslaklar.map((t) => ({ kayitNo: null, taslakId: t.id, ad: t.ad, tur: t.tur ?? "", dosya: t.dosyaNo || null, dosyaEtiketi: t.dosyaNo || "Dosyasız", muvekkil: "", surum: null, durum: "Kaydedilmedi", driveId: null, kim, neZaman: "", taslakVar: true }));
}

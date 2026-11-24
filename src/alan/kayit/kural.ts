import type { KayitNo } from "../../cekirdek/kayit";
import { bugun, tarihOku } from "../../cekirdek/tarih";
import type { DosyaKaydi, KayitDeposu } from "./tipler";

const SAAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const NO = /^([A-Za-z]+)-(\d+)(?:-([A-Za-z0-9]+))?$/;

export function kayitNo(s: string): KayitNo {
  return s as KayitNo;
}

export function katla(s: string): string {
  return s.trim().toLocaleLowerCase("tr");
}

export function bos(s: string | null | undefined): boolean {
  return s == null || s.trim() === "";
}

/** An 11-digit run that is not part of a longer number. */
export function tcVar(s: string): boolean {
  return /(?:^|\D)\d{11}(?!\d)/.test(s);
}

/** ISO day, or null. Sheet text such as GG.AA.YYYY is not a planner date. */
export function isoGun(s: string): string | null {
  const t = s.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const o = tarihOku(t);
  return o.ok ? o.deger : null;
}

/** "SS:DD" with a colon. "9.30" and "25:00" are refused. */
export function saatNorm(s: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2] ?? ""}`;
}

export function anlik(simdi: Date): { gun: string; saat: string; yazi: string } {
  const gun = bugun(simdi);
  const p = Object.fromEntries(SAAT.formatToParts(simdi).map((x) => [x.type, x.value]));
  const saat = `${String(p.hour ?? "").padStart(2, "0")}:${String(p.minute ?? "").padStart(2, "0")}`;
  return { gun, saat, yazi: `${gun} ${saat}` };
}

export function ggAa(iso: string): string {
  const p = iso.split("-");
  return `${p[2] ?? ""}.${p[1] ?? ""}.${p[0] ?? ""}`;
}

export function ekipKisa(store: KayitDeposu, kisa: string): string | null {
  const f = katla(kisa);
  if (!f) return null;
  const u = store.ekip.find((e) => e.aktif && katla(e.kisa) === f);
  return u ? u.kisa : null;
}

export function dosyaBul(store: KayitDeposu, no: string | null | undefined): DosyaKaydi | undefined {
  if (bos(no)) return undefined;
  const f = katla(no ?? "");
  return store.dosyalar.find((d) => katla(d.kayitNo) === f);
}

export function muvekkilBul(store: KayitDeposu, no: string | null | undefined) {
  if (bos(no)) return undefined;
  const f = katla(no ?? "");
  return store.muvekkiller.find((m) => katla(m.kayitNo) === f);
}

/** A kayıt whose number is in SİLİNENLER is retired: its row may still be in the tab, but no command acts on it. */
export function emekliMi(store: KayitDeposu, no: string): boolean {
  const f = katla(no);
  return (store.emekli ?? []).some((e) => katla(e) === f);
}

export function gorevBul(store: KayitDeposu, no: string) {
  const f = katla(no);
  if (emekliMi(store, no)) return undefined;
  return store.gorevler.find((g) => katla(g.kayitNo) === f);
}

export function notBul(store: KayitDeposu, no: string) {
  const f = katla(no);
  if (emekliMi(store, no)) return undefined;
  return store.notlar.find((n) => katla(n.kayitNo) === f);
}

/** mahkeme + esas, otherwise the title. */
export function dosyaEtiketi(d: DosyaKaydi): string {
  const yer = [d.mahkeme?.trim() ?? "", d.esas?.trim() ?? ""].filter((x) => x !== "").join(" ");
  if (yer) return yer;
  return d.baslik?.trim() ?? "";
}

export type DurumKat = "acik" | "tamam" | "iptal";

export function durumKat(durum: string | null | undefined): DurumKat {
  const k = katla(durum ?? "");
  if (k === katla("Tamamlandı") || k === katla("Tamam")) return "tamam";
  if (k === katla("İptal")) return "iptal";
  return "acik";
}

/**
 * Next device-tagged number: one past the highest already taken for this prefix and device.
 * Taken means a live row, a SİLİNENLER number, a number reserved on this page, or the ceiling.
 */
export function siradakiNo(store: KayitDeposu, onek: string): KayitNo {
  const hedef = onek.toUpperCase();
  const etiket = store.cihaz;
  let max = store.tavan?.[hedef] ?? 0;
  const havuz = [
    ...store.gorevler.map((g) => g.kayitNo),
    ...store.notlar.map((n) => n.kayitNo),
    ...store.etkinlik.map((e) => e.kayitNo),
    ...(store.yazismalar ?? []).map((y) => y.kayitNo),
    ...(store.emekli ?? []),
    ...(store.ayrilmis ?? []),
  ];
  for (const id of havuz) {
    const m = NO.exec(String(id).trim());
    if (!m || (m[1] ?? "").toUpperCase() !== hedef) continue;
    if ((m[3] ?? "").toLowerCase() !== etiket.toLowerCase()) continue;
    const n = Number(m[2]);
    if (Number.isFinite(n)) max = Math.max(max, n);
  }
  return kayitNo(`${hedef}-${String(max + 1).padStart(4, "0")}-${etiket}`);
}

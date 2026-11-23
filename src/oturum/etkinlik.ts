import { TUR } from "../sema/tur";
import type { Adim, Plan } from "../veri/plan";
import type { Magaza } from "./baglan";

const UZUNLUK = 200;

/** `GG.AA.YYYY SS:DD` in Istanbul (UTC+3 all year). */
function yerelMetin(simdi: Date): string {
  const s = new Date(simdi.getTime() + 3 * 3_600_000).toISOString();
  return `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)} ${s.slice(11, 16)}`;
}

/** The record a plan is mainly about: the new record, else the first row it changes. */
function anaKayit(plan: Plan): string {
  for (const a of plan.adimlar) {
    if (a.tur === "ekle" && !a.gunluk) return a.kayitNo;
    if (a.tur === "yaz" || a.tur === "sil" || a.tur === "tasi") return a.ref.kayitNo;
  }
  return "";
}

/**
 * The one activity line of a command (K-079): who, when, on which device, which record, what happened. It is added
 * by the runner, so no command can forget it and none writes two. A tab that is not read, or has lost a column,
 * gets no line and does not stop the command. The text names what changed and never an amount or a document.
 */
export function etkinlikAdimi(m: Magaza, plan: Plan, olay: string, cihazEki: string, simdi: Date): Adim | null {
  const d = m.dosyalar.uygulama;
  const t = d?.tablolar.find((x) => x.sekme.tur === TUR.etkinlik && x.okuma && x.hata === null);
  if (!d || !t?.okuma || t.okuma.eksikAlanlar.length > 0) return null;
  let en = m.baglanti?.numaralar.H ?? 0;
  for (const k of t.okuma.kayitlar) en = Math.max(en, Number(/^H-(\d+)/i.exec(k.kayitNo)?.[1] ?? 0));
  const no = `H-${String(en + 1).padStart(4, "0")}-${cihazEki}`;
  const kayit = anaKayit(plan);
  return {
    tur: "ekle",
    gunluk: true,
    sekme: { dosya: d.id, sekmeId: t.sekme.sheetId },
    kayitNo: no as never,
    degerler: { no, tarihSaat: yerelMetin(simdi), kim: plan.kim, cihaz: cihazEki, ...(kayit ? { kayit } : {}), olay: olay.length > UZUNLUK ? `${olay.slice(0, UZUNLUK)}…` : olay },
  };
}

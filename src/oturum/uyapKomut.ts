import { numaraParcala } from "../cekirdek/kayit";
import type { HataKodu } from "../cekirdek/hata";
import type { Baglam } from "../alan/dosya/depo";
import type { KomutSonuc } from "../alan/ortak";
import type { SureBelirleGirdi } from "../alan/sure/komut";
import type { Adim, Plan } from "../veri/plan";
import type { Magaza } from "./baglan";

/**
 * "Onayla ve kaydet" of a UYAP paper (level 1): everything the lawyer ticked, in ONE plan, so it is written, logged and undone
 * as one command. Each part is planned by the command that already does it on its own: the paper's Drive record
 * (belgeKaydet), the hearing (durusmaEkle / durusmaTasi), the tebligat with its süre (tebligatKaydet, which asks for
 * "Evraktan kontrol ettim"), the görev (gorevEkle) and the note (notEkle). The Drive file itself is made before this
 * command runs; nothing here touches Drive.
 */
export interface UyapIsleGirdi {
  komutId: string;
  dosya: string;
  /** "Bilirkişi raporu": the kind of paper, for the activity line. */
  evrak: string;
  belge?: { ad: string; driveId: string };
  tebligat?: { tebligTarihi: string; konu: string; kanal: string; evrakKontrol: boolean; sure?: Omit<SureBelirleGirdi, "dosya"> };
  durusma?: { tarih: string; saat?: string };
  /** UYAP's day is right and the list's is not: the hearing in the list moves to it. */
  durusmaTasi?: { kayitNo: string; tarih: string; saat?: string };
  gorev?: { is: string; sorumlu?: string; son?: string; takvim?: string };
  not?: string;
}

type Planla = (ad: string, ctx: Baglam, girdi: unknown, m: Magaza) => KomutSonuc;

/**
 * The store the next part is planned on: the numbers the parts before it took count as used, so two parts of one plan never
 * get the same number (a hearing and a süre share the E series).
 */
function tavanYukselt(m: Magaza, adimlar: readonly Adim[], cihazEki: string): Magaza {
  if (!m.baglanti) return m;
  const yeni: Record<string, number> = { ...m.baglanti.numaralar };
  for (const a of adimlar) {
    if (a.tur !== "ekle") continue;
    const p = numaraParcala(String(a.kayitNo));
    if (!p || (p.etiket !== "" && p.etiket.toLowerCase() !== cihazEki.toLowerCase())) continue;
    if (p.sayi > (yeni[p.onek] ?? 0)) yeni[p.onek] = p.sayi;
  }
  return { ...m, baglanti: { ...m.baglanti, numaralar: yeni } };
}

export function uyapEvrakIsle(ctx: Baglam, m: Magaza, g: UyapIsleGirdi, planla: Planla): KomutSonuc {
  const dosya = g.dosya.trim();
  if (!dosya) return { durum: "reddedildi", kod: "dosya_yok" };
  const parcalar: [string, Record<string, unknown>][] = [];
  if (g.belge) parcalar.push(["belgeKaydet", { ad: g.belge.ad, driveId: g.belge.driveId, dosya, tur: "UYAP evrakı" }]);
  if (g.durusma) parcalar.push(["durusmaEkle", { dosya, tarih: g.durusma.tarih, ...(g.durusma.saat ? { saat: g.durusma.saat } : {}) }]);
  if (g.durusmaTasi) parcalar.push(["durusmaTasi", { kayitNo: g.durusmaTasi.kayitNo, tarih: g.durusmaTasi.tarih, ...(g.durusmaTasi.saat ? { saat: g.durusmaTasi.saat } : {}) }]);
  if (g.tebligat) parcalar.push(["tebligatKaydet", { ...g.tebligat, dosya, ...(g.tebligat.sure ? { sure: { ...g.tebligat.sure, dosya } } : {}) }]);
  if (g.gorev) parcalar.push(["gorevEkle", { is: g.gorev.is, dosya, ...(g.gorev.sorumlu ? { sorumlu: g.gorev.sorumlu } : {}), ...(g.gorev.son ? { son: g.gorev.son } : {}), ...(g.gorev.takvim ? { takvim: g.gorev.takvim } : {}) }]);
  if (g.not?.trim()) parcalar.push(["notEkle", { dosya, metin: g.not.trim() }]);
  if (parcalar.length === 0) return { durum: "reddedildi", kod: "degisiklik_yok" };

  const adimlar: Adim[] = [];
  const kirli: Plan["kirli"] = [];
  const uyarilar: { kod: HataKodu; p?: Record<string, string> }[] = [];
  let magaza = m;
  for (const [ad, girdi] of parcalar) {
    const s = planla(ad, ctx, { ...girdi, komutId: g.komutId }, magaza);
    if (s.durum === "reddedildi") return s;
    adimlar.push(...s.plan.adimlar);
    kirli.push(...s.plan.kirli);
    uyarilar.push(...s.uyarilar);
    magaza = tavanYukselt(magaza, s.plan.adimlar, ctx.depo.cihazEki);
  }
  const plan: Plan = { komutId: g.komutId, ad: "uyapEvrakIsle", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar, kirli };
  return { durum: "plan", plan, uyarilar, etkinlik: `UYAP evrakı işlendi · ${g.evrak} · ${dosya}` };
}

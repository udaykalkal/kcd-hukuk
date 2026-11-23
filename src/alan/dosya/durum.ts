import { kayitAnahtari } from "../../cekirdek/kayit";
import type { Adim } from "../../veri/plan";
import { ASAMA, DURUM } from "../../sema/durumlar";
import { katla, reddet, tarihGecerli, trTarih, type KomutSonuc } from "../ortak";
import { baglantilar, damgala, dosyaBul, kapaliMi, metin, muvekkilBul, sayilar, yazAdimi, type Baglam, type Bulunan, type DosyaTuru } from "./depo";

type Hucreler = Record<string, string>;
type OlayKurali = (tarih: string) => Hucreler;

const DAVA_OLAYLARI: Record<string, OlayKurali> = {
  derdest: () => ({ durum: DURUM.derdest }),
  karar: () => ({ durum: DURUM.karar }),
  istinaf: () => ({ durum: DURUM.istinaf }),
  temyiz: () => ({ durum: DURUM.temyiz }),
};

/** Event → the cells it writes, by kind (docs/spec/dosya.md §3.3). */
const OLAYLAR: Record<DosyaTuru, Record<string, OlayKurali>> = {
  dava: DAVA_OLAYLARI,
  icra: { ...DAVA_OLAYLARI, tahsil: (t) => ({ odeme: trTarih(t) }) },
  sorusturma: {
    sikayet: () => ({ asama: ASAMA.sikayet }),
    ifade: () => ({ asama: ASAMA.ifade }),
    delil: () => ({ asama: ASAMA.delil }),
    iddianame: () => ({ asama: ASAMA.iddianame }),
    itiraz: () => ({ asama: ASAMA.itiraz, durum: DURUM.derdest }),
    kyok: (t) => ({ asama: ASAMA.kyok, durum: DURUM.kapandi, kapanis: trTarih(t), kapanisNedeni: ASAMA.kyok }),
  },
  arabuluculuk: { derdest: () => ({ durum: DURUM.derdest }), sonTutanak: (t) => ({ sonTutanak: trTarih(t) }) },
};

/**
 * The open count of every client of the dosya after it closes (-1) or reopens (+1). The new value is taken from the
 * rows as they stand, not from the old cell, so a count that drifted is put right in the same plan.
 */
function sayimAdimlari(ctx: Baglam, b: Bulunan, fark: number): Adim[] {
  if (fark === 0) return [];
  const d = ctx.depo;
  const cikti: Adim[] = [];
  for (const no of baglantilar(b.kayit, "muvekkilNo")) {
    const m = muvekkilBul(d, no);
    if (!m) continue;
    const s = sayilar(d, no);
    const a = yazAdimi(d.muvekkil, m, { derdest: String(s.derdest + fark) });
    if (a) cikti.push(a);
  }
  return cikti;
}

const gelecekDurusmaVar = (ctx: Baglam, dosyaNo: string): boolean =>
  (ctx.depo.durusma?.kayitlar ?? []).some((k) => kayitAnahtari(metin(k, "dosya")) === kayitAnahtari(dosyaNo) && String(k.alanlar.tarih?.deger ?? "") >= ctx.bugun);

function planla(ctx: Baglam, komutId: string, ad: string, b: Bulunan, adimlar: Adim[], etkinlik: string, uyarilar: { kod: "acik_is_kaldi" }[] = []): KomutSonuc {
  const tablolar = [b.tablo, ctx.depo.muvekkil];
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli: [] }, uyarilar, etkinlik };
}

export interface DurumGirdi {
  komutId: string;
  dosya: string;
  olay: string;
  tarih?: string;
}

/** An event moves the status: only the five DURUM words and the soruşturma AŞAMA words are ever written. */
export function dosyaDurumIlerlet(ctx: Baglam, g: DurumGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const kurallar = OLAYLAR[b.tur];
  const kural = kurallar[g.olay];
  if (!kural) return reddet("olay_yok", undefined, { olaylar: Object.keys(kurallar).join(", ") });
  const tarih = g.tarih ?? ctx.bugun;
  if (!tarihGecerli(tarih, ctx.bugun)) return reddet("gecersiz_tarih", ["tarih"]);
  if (kapaliMi(b.kayit)) return reddet("dosya_kapali");
  const hucreler = kural(tarih);
  const adim = yazAdimi(b.tablo, b.kayit, hucreler);
  if (!adim) return reddet("degisiklik_yok");
  const kapaniyor = hucreler.durum === DURUM.kapandi;
  const adimlar: Adim[] = [adim, ...sayimAdimlari(ctx, b, kapaniyor ? -1 : 0)];
  return planla(ctx, g.komutId, "Durum ilerledi", b, adimlar, `Durum ilerledi · ${g.dosya} · ${g.olay}`);
}

export interface KapatGirdi {
  komutId: string;
  dosya: string;
  neden: string;
  tarih?: string;
}

export function dosyaKapat(ctx: Baglam, g: KapatGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const neden = g.neden.trim();
  if (!neden) return reddet("zorunlu_alan", ["neden"]);
  if (kapaliMi(b.kayit)) return reddet("zaten_kapali");
  const tarih = g.tarih ?? ctx.bugun;
  const acilis = String(b.kayit.alanlar.acilis?.deger ?? "");
  if (!tarihGecerli(tarih, ctx.bugun) || (/^\d{4}-\d{2}-\d{2}$/.test(acilis) && tarih < acilis)) return reddet("gecersiz_tarih", ["tarih"]);
  const adim = yazAdimi(b.tablo, b.kayit, { durum: DURUM.kapandi, kapanis: trTarih(tarih), kapanisNedeni: neden });
  if (!adim) return reddet("degisiklik_yok");
  // Open süreler and görevler are not in this command's store yet (step 3.x); a future hearing is.
  const uyar: { kod: "acik_is_kaldi" }[] = gelecekDurusmaVar(ctx, g.dosya) ? [{ kod: "acik_is_kaldi" }] : [];
  return planla(ctx, g.komutId, "Dosya kapandı", b, [adim, ...sayimAdimlari(ctx, b, -1)], `Dosya kapandı · ${g.dosya} · ${neden}`, uyar);
}

export interface YenidenAcGirdi {
  komutId: string;
  dosya: string;
  neden: string;
}

/** Reopen: the reason goes into the activity line only; a soruşturma closed by KYOK keeps AŞAMA (the next event moves it). */
export function dosyaYenidenAc(ctx: Baglam, g: YenidenAcGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const neden = g.neden.trim();
  if (!neden) return reddet("zorunlu_alan", ["neden"]);
  if (!kapaliMi(b.kayit)) return reddet("kapali_degil");
  const adim = yazAdimi(b.tablo, b.kayit, { durum: DURUM.derdest, kapanis: "", kapanisNedeni: "" });
  if (!adim) return reddet("degisiklik_yok");
  return planla(ctx, g.komutId, "Dosya yeniden açıldı", b, [adim, ...sayimAdimlari(ctx, b, +1)], `Dosya yeniden açıldı · ${g.dosya} · ${neden}`);
}

export interface BuroGirdi {
  komutId: string;
  dosya: string;
  hedefBuro: string;
}

/** The büro is a cell of the one KCD row; no second workbook is written (docs/MIMARI.md §1). */
export function dosyaBuroTasi(ctx: Baglam, g: BuroGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const hedef = ctx.depo.burolar.find((x) => katla(x) === katla(g.hedefBuro));
  if (!hedef) return reddet("gecersiz_secim", ["hedefBuro"]);
  if (katla(metin(b.kayit, "buro")) === katla(hedef)) return reddet("ayni_buro");
  const adim = yazAdimi(b.tablo, b.kayit, { buro: hedef });
  if (!adim) return reddet("ayni_buro");
  return planla(ctx, g.komutId, "Büro değişti", b, [adim], `Büro değişti · ${g.dosya} · ${hedef}`);
}

export interface BildirimGirdi {
  komutId: string;
  dosya: string;
  tarih?: string;
}

export function bildirimGerekmiyor(ctx: Baglam, g: BildirimGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const tarih = g.tarih ?? ctx.bugun;
  if (!tarihGecerli(tarih, ctx.bugun)) return reddet("gecersiz_tarih", ["tarih"]);
  const adim = yazAdimi(b.tablo, b.kayit, { bildirim: trTarih(tarih) });
  if (!adim) return reddet("degisiklik_yok");
  return planla(ctx, g.komutId, "Bildirim gerekmiyor", b, [adim], `Bildirim gerekmiyor · ${g.dosya}`);
}

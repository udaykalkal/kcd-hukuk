import { kayitAnahtari } from "../../cekirdek/kayit";
import type { Adim } from "../../veri/plan";
import { ASAMA, DURUM } from "../../sema/durumlar";
import { ASAMA_ADIMLARI } from "./sorguAsama";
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

/** Event → the cells it writes, by kind. */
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

/** Open deadlines and tasks of the file, read from the records tabs when the session has them (finished and cancelled ones do not count). */
const acikSureVeGorevVar = (ctx: Baglam, dosyaNo: string): boolean =>
  (["gorev", "sure"] as const).some((tur) => {
    const t = ctx.depo.kayitTablolari?.[tur];
    return (t?.kayitlar ?? []).some((k) => {
      const durum = metin(k, "durum").trim();
      const bitti = tur === "gorev" ? /^(tamamland|iptal|i̇ptal|İptal)/i.test(durum) : durum === "Yapıldı" || durum === "İptal";
      return !bitti && kayitAnahtari(baglantilar(k, "dosyaNo")[0] ?? metin(k, "dosyaNo")) === kayitAnahtari(dosyaNo);
    });
  });

type KapanisUyarisi = { kod: "acik_is_kaldi" | "acik_durusma_kaldi" };

function planla(ctx: Baglam, komutId: string, ad: string, b: Bulunan, adimlar: Adim[], etkinlik: string, uyarilar: KapanisUyarisi[] = []): KomutSonuc {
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

/** The statuses a lawyer may set on an open file by hand; "Kapandı" has its own command, with a reason. */
export const SECILIR_DURUMLAR: Readonly<Record<DosyaTuru, readonly string[]>> = {
  dava: [DURUM.derdest, DURUM.karar, DURUM.istinaf, DURUM.temyiz],
  icra: [DURUM.derdest, DURUM.karar, DURUM.istinaf, DURUM.temyiz],
  sorusturma: [DURUM.derdest],
  arabuluculuk: [DURUM.derdest],
};

/** "Durumu değiştir" (plan D6): also gives a status to a file that has none. */
export function dosyaDurumSec(ctx: Baglam, g: { komutId: string; dosya: string; durum: string }): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  if (!SECILIR_DURUMLAR[b.tur].includes(g.durum)) return reddet("gecersiz_secim", ["durum"]);
  if (kapaliMi(b.kayit)) return reddet("dosya_kapali");
  // a stage name that only fits another status would contradict the new one on screen: it is cleared
  const asama = katla(metin(b.kayit, "asama"));
  const uymaz = (asama === katla("Kesinleşti") && g.durum !== DURUM.karar) || (asama === katla("Karar") && g.durum === DURUM.derdest) || (asama === katla("Kanun yolu") && g.durum !== DURUM.istinaf && g.durum !== DURUM.temyiz);
  const adim = yazAdimi(b.tablo, b.kayit, { durum: g.durum, ...(b.tur === "dava" && uymaz ? { asama: "" } : {}) });
  if (!adim) return reddet("degisiklik_yok");
  return planla(ctx, g.komutId, "Durum değişti", b, [adim], `Durum değişti · ${g.dosya} · ${g.durum}`);
}

/** The stages a lawyer may set by tapping the step bar; the last step of a kind that closes the file is set by "Kapat". */
export const secilirAsamalar = (tur: DosyaTuru): readonly string[] => ASAMA_ADIMLARI[tur].filter((a) => a !== "Kapandı");

/**
 * The step bar tapped (plan D5). The stage is written as its name, with the status that goes with it. A note the office
 * had typed in the stage cell is not lost: it moves to the file's notes.
 */
export function dosyaAsamaSec(ctx: Baglam, g: { komutId: string; dosya: string; asama: string }): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  if (!secilirAsamalar(b.tur).includes(g.asama)) return reddet("gecersiz_secim", ["asama"]);
  if (kapaliMi(b.kayit)) return reddet("dosya_kapali");
  const simdiki = metin(b.kayit, "durum");
  const kanunYolunda = [DURUM.istinaf, DURUM.temyiz].some((d) => katla(d) === katla(simdiki));
  // R-10: only a dava's status follows its stage; any other kind keeps its status (the stage is all that is written)
  const durum = b.tur !== "dava" ? null : g.asama === "Karar" ? DURUM.karar : g.asama === "Kanun yolu" ? (kanunYolunda ? simdiki : DURUM.istinaf) : g.asama === "Kesinleşti" ? DURUM.karar : DURUM.derdest;
  const hucreler: Record<string, string> = durum === null ? { asama: g.asama } : { asama: g.asama, durum };
  const eski = metin(b.kayit, "asama").trim();
  if (eski && !ASAMA_ADIMLARI[b.tur].some((a) => katla(a) === katla(eski))) {
    const not = metin(b.kayit, "not").trim();
    hucreler.not = [not, `Önceki aşama notu: ${eski}`].filter(Boolean).join("\n");
  }
  const adim = yazAdimi(b.tablo, b.kayit, hucreler);
  if (!adim) return reddet("degisiklik_yok");
  return planla(ctx, g.komutId, "Aşama değişti", b, [adim], `Aşama değişti · ${g.dosya} · ${g.asama}`);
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
  // R-11: the hearing has its own sentence; an open deadline or task has the other one, with or without a hearing.
  const uyar: KapanisUyarisi[] = [...(gelecekDurusmaVar(ctx, g.dosya) ? [{ kod: "acik_durusma_kaldi" as const }] : []), ...(acikSureVeGorevVar(ctx, g.dosya) ? [{ kod: "acik_is_kaldi" as const }] : [])];
  return planla(ctx, g.komutId, "Dosya kapandı", b, [adim, ...sayimAdimlari(ctx, b, -1)], `Dosya kapandı · ${g.dosya} · ${neden}`, uyar);
}

export interface YenidenAcGirdi {
  komutId: string;
  dosya: string;
  neden: string;
  /** The status the file comes back with; Derdest when not said. */
  durum?: string;
}

/** Reopen: the reason goes into the activity line only; a soruşturma closed by KYOK keeps AŞAMA (the next event moves it). */
export function dosyaYenidenAc(ctx: Baglam, g: YenidenAcGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const neden = g.neden.trim();
  if (!neden) return reddet("zorunlu_alan", ["neden"]);
  if (!kapaliMi(b.kayit)) return reddet("kapali_degil");
  const durum = g.durum ?? DURUM.derdest;
  // R-39: the same words the "Durumu değiştir" picker offers for this kind (a soruşturma or an arabuluculuk reopens as Derdest only)
  if (!SECILIR_DURUMLAR[b.tur].includes(durum)) return reddet("gecersiz_secim", ["durum"]);
  const adim = yazAdimi(b.tablo, b.kayit, { durum, kapanis: "", kapanisNedeni: "" });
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

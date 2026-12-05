import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import type { Adim } from "../../veri/plan";
import { TUR } from "../../sema/tur";
import { baglantilar, damgala, dosyaBul, metin, muvekkilBul, refOf, type Baglam, type Tablo } from "../dosya/depo";
import { katla, reddet, tarihGecerli, tcVarMi, trTarih, type KomutSonuc } from "../ortak";


type SeriOnek = "YZ" | "EM" | "HT";

/** The next `<önek>-NNNN-<device tag>`: one past the highest of the tab's rows and the floor. */
function sonrakiSeri(ctx: Baglam, onek: SeriOnek, t: Tablo): string {
  let en = ctx.depo.seriTavan[onek] ?? 0;
  for (const n of [...t.kayitlar.map((k) => k.kayitNo), ...(t.emekliNo ?? [])]) en = Math.max(en, Number(new RegExp(`^${onek}-(\\d+)`, "i").exec(n)?.[1] ?? 0));
  return `${onek}-${String(en + 1).padStart(4, "0")}-${ctx.depo.cihazEki}`;
}

/** `damgali: false` for a tab that has no SON GÜNCELLEME column by contract (HATALAR). */
function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], tablolar: Tablo[], etkinlik: string, damgali = true): KomutSonuc {
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgali ? damgala(adimlar, tablolar, ctx) : adimlar, kirli: [] }, uyarilar: [], etkinlik };
}

const yok = (ad: string): KomutSonuc => reddet("sekme_yok", undefined, { sekme: ad });

export interface YazismaGirdi {
  komutId: string;
  m: string;
  konu: string;
  kanal: string;
  dosya?: string;
  tarih?: string;
  yon?: string;
}

/** "Yazışma ekle": that a letter was sent or came, never its text (K-163); a Giden row becomes the dosya's "Son bildirim". */
export function yazismaKaydet(ctx: Baglam, g: YazismaGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.m);
  if (!m) return reddet("kayit_yok", ["m"]);
  if (!g.konu.trim()) return reddet("zorunlu_alan", ["konu"]);
  if (!g.kanal.trim()) return reddet("zorunlu_alan", ["kanal"]);
  if (g.dosya !== undefined) {
    const b = dosyaBul(ctx.depo, g.dosya);
    if (!b) return reddet("kayit_yok", ["dosya"]);
    if (!baglantilar(b.kayit, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) return reddet("muvekkil_uyusmuyor");
  }
  const tarih = g.tarih ?? ctx.bugun;
  if (!tarihGecerli(tarih, ctx.bugun)) return reddet("gecersiz_tarih", ["tarih"]);
  const yon = g.yon ?? "Giden";
  if (!["Giden", "Gelen"].includes(yon)) return reddet("gecersiz_secim", ["yon"]);
  if (tcVarMi(g.konu) || tcVarMi(g.kanal)) return reddet("tc_kimlik_yasak", ["konu"]);
  const t = ctx.depo.kayitTablolari.yazisma;
  if (!t) return yok(TUR.yazisma);
  const no = sonrakiSeri(ctx, "YZ", t);
  const degerler: Record<string, string> = { kayit: no, tarih: trTarih(tarih), muvekkilNo: m.kayitNo, kanal: g.kanal.trim(), konu: g.konu.trim(), kim: ctx.kim };
  if (g.dosya) degerler.dosyaNo = g.dosya;
  // a Giden row needs no YÖN column to be written; a Gelen row does, and is refused when the tab has none
  if (yon === "Gelen" || !t.eksik.has("yon")) degerler.yon = yon;
  const adimlar: Adim[] = [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler }];
  return plan(ctx, g.komutId, "Yazışma kaydedildi", adimlar, [t], `Yazışma kaydedildi · ${no} · ${m.kayitNo}`);
}

export interface OzetGirdi {
  komutId: string;
  dosya: string;
  metin: string;
}

const OZET_SINIRI = 2000;

/** "Özet olarak kaydet": one summary per dosya, written when the lawyer presses (Q-25). */
export function ozetKaydet(ctx: Baglam, g: OzetGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const metinDeger = g.metin.trim();
  if (!metinDeger) return reddet("zorunlu_alan", ["metin"]);
  if ([...metinDeger].length > OZET_SINIRI) return reddet("cok_uzun", ["metin"], { sinir: String(OZET_SINIRI) });
  if (tcVarMi(metinDeger)) return reddet("tc_kimlik_yasak", ["metin"]);
  const t = ctx.depo.kayitTablolari.ozet;
  if (!t) return yok(TUR.ozet);
  const no = `OZ-${b.kayit.kayitNo}`;
  const var_ = t.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(no));
  const an = `${trTarih(ctx.bugun)} ${new Date(ctx.simdi.getTime() + 3 * 3_600_000).toISOString().slice(11, 16)}`;
  let adimlar: Adim[];
  if (!var_) {
    adimlar = [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler: { kayit: no, dosyaNo: b.kayit.kayitNo, ozet: metinDeger, duzenleyen: ctx.kim, tarih: an } }];
  } else {
    if (metin(var_, "ozet") === metinDeger) return reddet("degisiklik_yok");
    adimlar = [{ tur: "yaz", ref: refOf(t, var_.kayitNo), hucreler: [{ alan: "ozet", once: metin(var_, "ozet"), sonra: metinDeger }, { alan: "duzenleyen", once: metin(var_, "duzenleyen"), sonra: ctx.kim }, { alan: "tarih", once: metin(var_, "tarih"), sonra: an }] }];
  }
  return plan(ctx, g.komutId, "Özet kaydedildi", adimlar, [t], `Özet kaydedildi · ${b.kayit.kayitNo}`);
}

export interface EmsalGirdi {
  komutId: string;
  dosya: string;
  kunye: string;
  baglanti?: string;
  lehe?: string;
  not?: string;
}

/** A decision kept on the dosya: its künye, a link, for or against; the same künye twice on one dosya is refused. */
export function emsalEkle(ctx: Baglam, g: EmsalGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const kunye = g.kunye.trim();
  if (!kunye) return reddet("zorunlu_alan", ["kunye"]);
  if (g.lehe !== undefined && !["Lehe", "Aleyhe"].includes(g.lehe)) return reddet("gecersiz_secim", ["lehe"]);
  if (g.baglanti !== undefined && g.baglanti !== "" && !/^https:\/\/[^\s]+$/i.test(g.baglanti.trim())) return reddet("gecersiz_baglanti", ["baglanti"]);
  const t = ctx.depo.kayitTablolari.emsal;
  if (!t) return yok(TUR.emsal);
  if (t.kayitlar.some((k) => baglantilar(k, "dosyaNo").some((n) => kayitAnahtari(n) === kayitAnahtari(b.kayit.kayitNo)) && katla(metin(k, "kunye")) === katla(kunye))) return reddet("zaten_var", ["kunye"]);
  const no = sonrakiSeri(ctx, "EM", t);
  const degerler: Record<string, string> = { kayit: no, dosyaNo: b.kayit.kayitNo, kunye };
  if (g.baglanti?.trim()) degerler.baglanti = g.baglanti.trim();
  if (g.lehe) degerler.lehe = g.lehe;
  if (g.not?.trim()) degerler.not = g.not.trim();
  return plan(ctx, g.komutId, "Emsal eklendi", [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler }], [t], `Emsal eklendi · ${no} · ${b.kayit.kayitNo}`);
}

export function emsalCikar(ctx: Baglam, g: { komutId: string; emsal: string; neden?: string }): KomutSonuc {
  const t = ctx.depo.kayitTablolari.emsal;
  const e = t?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.emsal));
  if (!t || !e) return reddet("kayit_yok");
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(t, e.kayitNo), mod: "silinenler", neden: g.neden?.trim() || "Emsal çıkarıldı" }];
  return plan(ctx, g.komutId, "Emsal çıkarıldı", adimlar, [t], `Emsal çıkarıldı · ${e.kayitNo}`);
}

export interface HataGirdi {
  komutId: string;
  yer: string;
  kod: string;
  surum: string;
}

/** A row of HATALAR: a place and a code, never free text, so no client data can enter (K-081). It has no activity line. */
export function hataKaydet(ctx: Baglam, g: HataGirdi): KomutSonuc {
  if (!/^[a-z0-9_]+$/.test(g.kod)) return reddet("gecersiz_hata_kodu");
  if (!/^[a-z/._-]+$/.test(g.yer)) return reddet("gecersiz_hata_kodu", ["yer"]);
  const t = ctx.depo.kayitTablolari.hata;
  if (!t) return yok(TUR.hata);
  const no = sonrakiSeri(ctx, "HT", t);
  const an = `${trTarih(ctx.bugun)} ${new Date(ctx.simdi.getTime() + 3 * 3_600_000).toISOString().slice(11, 16)}`;
  const adimlar: Adim[] = [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler: { kayit: no, tarihSaat: an, cihaz: ctx.depo.cihazEki, surum: g.surum, yer: g.yer, hata: g.kod } }];
  return plan(ctx, g.komutId, "hataKaydet", adimlar, [t], "", false);
}

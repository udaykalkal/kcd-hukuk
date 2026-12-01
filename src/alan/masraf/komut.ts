import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import type { Kurus } from "../../cekirdek/para";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { baglantilar, damgala, dosyaBul, metin, muvekkilBul, refOf, yazAdimi, yeniNo, type Baglam, type Tablo } from "../dosya/depo";
import { paraHucre, reddet, tarihGecerli, trTarih, type KomutSonuc } from "../ortak";

const NEVI = ["Masraf", "Avans"] as const;
const BELGE = ["Var", "Yok", "Bekleniyor"];

type Uyari = { kod: "odeyen_avukat_degil" | "bakiye_satiri_yok" };

const silindi = (s: string): boolean => /^silindi$/i.test(s.trim());

function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], t: Tablo, etkinlik: string, uyarilar: Uyari[] = []): KomutSonuc {
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [t], ctx), kirli: [] }, uyarilar, etkinlik };
}

/**
 * The ledger a command writes, or why no command may write it: no tab, the live file not yet opened (Y-30). An expense is
 * written to the ledger of its own date's year, an existing one is looked for in every bound ledger (the one that holds it).
 */
function defter(ctx: Baglam, secim: { tarih?: string; kayitNo?: string } = {}): { t: Tablo; odeyenler: readonly string[]; yil: number | null } | KomutSonuc {
  const m = ctx.depo.masraf;
  if (!m) return reddet("sekme_yok", undefined, { sekme: TUR.masraf });
  const liste = m.defterler ?? [{ defter: m.defter, yil: m.yil ?? null, yazilabilir: m.yazilabilir }];
  let h = liste[0] ?? { defter: m.defter, yil: m.yil ?? null, yazilabilir: m.yazilabilir };
  if (secim.kayitNo !== undefined) h = liste.find((x) => satirBul(x.defter, secim.kayitNo ?? "")) ?? h;
  else if (secim.tarih) {
    const yil = Number(secim.tarih.slice(0, 4));
    h = liste.find((x) => x.yil === yil) ?? h;
  }
  if (!h.yazilabilir) return reddet("masraf_canli_yazilmaz");
  return { t: h.defter, odeyenler: m.odeyenler, yil: h.yil };
}
const hata = (x: ReturnType<typeof defter>): x is KomutSonuc => "durum" in x;

function satirBul(t: Tablo, no: string) {
  return t.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(no));
}

/** The year of a date later than every bound ledger (that year's ledger has to be opened first), or null. */
function yeniYil(ctx: Baglam, tarih: string): number | null {
  const m = ctx.depo.masraf;
  const yillar = (m?.defterler ?? (m ? [{ yil: m.yil ?? null }] : [])).map((x) => x.yil).filter((y): y is number => typeof y === "number");
  const tarihYili = Number(tarih.slice(0, 4));
  return yillar.length > 0 && tarihYili > Math.max(...yillar) ? tarihYili : null;
}

/** What the amount, kind and list words of a line must satisfy, shared by add and edit. */
function alanKontrol(ctx: Baglam, odeyenler: readonly string[], g: { nevi?: string; tutar?: number; odeyen?: string; tahsil?: string; belgeDurumu?: string }): KomutSonuc | null {
  if (g.nevi !== undefined && !(NEVI as readonly string[]).includes(g.nevi)) return reddet("nevi_gecersiz", ["nevi"]);
  if (g.tutar !== undefined) {
    if (!Number.isInteger(g.tutar)) return reddet("tutar_kurus_degil", ["tutar"]);
    if (g.tutar <= 0) return reddet("tutar_gecersiz", ["tutar"]);
  }
  if (g.odeyen !== undefined && g.odeyen !== "" && !odeyenler.includes(g.odeyen)) return reddet("odeyen_gecersiz", ["odeyen"]);
  const tahsilListesi = ["Müvekkil", ...ctx.depo.burolar.filter((b) => b !== ctx.depo.anaBuro), "Karşı taraf", "Büro üstlenir"];
  if (g.tahsil !== undefined && g.tahsil !== "" && !tahsilListesi.includes(g.tahsil)) return reddet("tahsil_gecersiz", ["tahsil"]);
  if (g.belgeDurumu !== undefined && g.belgeDurumu !== "" && !BELGE.includes(g.belgeDurumu)) return reddet("belge_durumu_gecersiz", ["belgeDurumu"]);
  return null;
}

export interface MasrafGirdi {
  komutId: string;
  muvekkil: string;
  tarih?: string;
  nevi: string;
  tutar: number;
  dosya?: string;
  aciklama?: string;
  odeyen?: string;
  tahsil?: string;
  yargilamaGideri?: boolean;
  belgeDurumu?: string;
  makbuz?: string;
}

/** The new ledger row of an expense or an advance. */
function satirPlani(ctx: Baglam, g: MasrafGirdi, ad: string): KomutSonuc {
  // a date after every bound year waits for that year's ledger (the session opens it); every other check comes first
  const yeni = g.tarih ? yeniYil(ctx, g.tarih) : null;
  const m0 = ctx.depo.masraf;
  if (!m0) return reddet("sekme_yok", undefined, { sekme: TUR.masraf });
  const d = yeni === null ? defter(ctx, g.tarih ? { tarih: g.tarih } : {}) : { t: m0.defter, odeyenler: m0.odeyenler, yil: m0.yil ?? null };
  if (hata(d)) return d;
  const m = muvekkilBul(ctx.depo, g.muvekkil);
  if (!m) return reddet("muvekkil_yok");
  if (ctx.depo.masraf?.eskiSekmede.has(kayitAnahtari(m.kayitNo))) return reddet("masraf_eski_sekmede");
  let dosyaSorumlu = "";
  if (g.dosya) {
    const b = dosyaBul(ctx.depo, g.dosya);
    if (!b) return reddet("dosya_yok");
    if (!baglantilar(b.kayit, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) return reddet("dosya_muvekkile_ait_degil");
    dosyaSorumlu = metin(b.kayit, "sorumlu");
  }
  if (!g.tarih) return reddet("tarih_bos", ["tarih"]);
  if (!tarihGecerli(g.tarih, ctx.bugun, false)) return reddet("tarih_gecersiz", ["tarih"]);
  const k = alanKontrol(ctx, d.odeyenler, g);
  if (k) return k;
  if (yeni !== null) return reddet("masraf_defteri_yeni_yil", ["tarih"], { yil: String(yeni) });
  // a number is never given twice across the ledgers: the highest of every bound year counts
  const no = yeniNo(ctx, "X", { ...d.t, kayitlar: (m0.defterler ?? [m0]).flatMap((x) => x.defter.kayitlar) });
  const degerler: Record<string, string> = { kayit: no, tarih: trTarih(g.tarih), muvekkilNo: m.kayitNo, muvekkil: metin(m, "ad"), nevi: g.nevi, [g.nevi === "Avans" ? "gelir" : "gider"]: paraHucre(g.tutar) };
  const ek: Record<string, string | undefined> = { dosyaNo: g.dosya, aciklama: g.aciklama?.trim(), odeyen: g.odeyen, tahsil: g.tahsil, yargilama: g.yargilamaGideri === undefined ? undefined : g.yargilamaGideri ? "Evet" : "Hayır", belgeDurumu: g.belgeDurumu, makbuz: g.makbuz, sorumlu: dosyaSorumlu || metin(m, "sorumlu") };
  for (const [a, v] of Object.entries(ek)) if (v !== undefined && v !== "") degerler[a] = v;
  const uyarilar: Uyari[] = ctx.depo.masraf?.bakiyeSatiri && !ctx.depo.masraf.bakiyeSatiri.has(kayitAnahtari(m.kayitNo)) ? [{ kod: "bakiye_satiri_yok" }] : [];
  return plan(ctx, g.komutId, ad, [{ tur: "ekle", sekme: { dosya: d.t.dosya, sekmeId: d.t.sekmeId }, kayitNo: no as KayitNo, degerler }], d.t, `${ad} · ${no} · ${m.kayitNo}`, uyarilar);
}

export const masrafEkle = (ctx: Baglam, g: MasrafGirdi): KomutSonuc => satirPlani(ctx, g, g.nevi === "Avans" ? "Avans eklendi" : "Masraf eklendi");

export interface MasrafDuzenleGirdi {
  komutId: string;
  kayitNo: string;
  alanlar: Partial<{ tarih: string; nevi: string; tutar: number; aciklama: string; dosya: string; muvekkil: string; odeyen: string; tahsil: string; yargilamaGideri: boolean; belgeDurumu: string; makbuz: string }>;
}

export function masrafDuzenle(ctx: Baglam, g: MasrafDuzenleGirdi): KomutSonuc {
  const d = defter(ctx, { kayitNo: g.kayitNo });
  if (hata(d)) return d;
  const satir = satirBul(d.t, g.kayitNo);
  if (!satir) return reddet("masraf_yok");
  if (silindi(metin(satir, "durum"))) return reddet("masraf_silinmis");
  const a = g.alanlar;
  const k = alanKontrol(ctx, d.odeyenler, { ...(a.nevi !== undefined ? { nevi: a.nevi } : {}), ...(a.tutar !== undefined ? { tutar: a.tutar } : {}), ...(a.odeyen !== undefined ? { odeyen: a.odeyen } : {}), ...(a.tahsil !== undefined ? { tahsil: a.tahsil } : {}), ...(a.belgeDurumu !== undefined ? { belgeDurumu: a.belgeDurumu } : {}) });
  if (k) return k;
  if (a.tarih !== undefined && !tarihGecerli(a.tarih, ctx.bugun, false)) return reddet(a.tarih === "" ? "tarih_bos" : "tarih_gecersiz", ["tarih"]);
  // a row stays in the ledger of its year: its date may not move past that year
  if (a.tarih && typeof d.yil === "number" && Number(a.tarih.slice(0, 4)) > d.yil) return reddet("masraf_tarih_yil_asti", ["tarih"], { yil: String(d.yil) });
  const h: Record<string, string> = {};
  const mevcutNo = metin(satir, "muvekkilNo").trim();
  if (a.muvekkil !== undefined) {
    if (mevcutNo !== "") return reddet("muvekkil_degistirilemez");
    const m = muvekkilBul(ctx.depo, a.muvekkil);
    if (!m) return reddet("muvekkil_yok");
    h.muvekkilNo = m.kayitNo;
    h.muvekkil = metin(m, "ad");
  }
  if (a.dosya !== undefined && a.dosya !== "") {
    const b = dosyaBul(ctx.depo, a.dosya);
    if (!b) return reddet("dosya_yok");
    const sahipler = baglantilar(b.kayit, "muvekkilNo");
    const no = h.muvekkilNo ?? mevcutNo;
    if (no === "") {
      const m = sahipler[0] ? muvekkilBul(ctx.depo, sahipler[0]) : null;
      if (m) {
        h.muvekkilNo = m.kayitNo;
        h.muvekkil = metin(m, "ad");
      }
    } else if (!sahipler.some((n) => kayitAnahtari(n) === kayitAnahtari(no))) return reddet("dosya_muvekkile_ait_degil");
  }
  if (a.dosya !== undefined) h.dosyaNo = a.dosya;
  if (a.tarih !== undefined) h.tarih = trTarih(a.tarih);
  if (a.aciklama !== undefined) h.aciklama = a.aciklama.trim();
  if (a.odeyen !== undefined) h.odeyen = a.odeyen;
  if (a.tahsil !== undefined) h.tahsil = a.tahsil;
  if (a.yargilamaGideri !== undefined) h.yargilama = a.yargilamaGideri ? "Evet" : "Hayır";
  if (a.belgeDurumu !== undefined) h.belgeDurumu = a.belgeDurumu;
  if (a.makbuz !== undefined) h.makbuz = a.makbuz;
  // the amount sits in GELİR for an Avans and in GİDER for a Masraf; a change of kind moves it
  const eskiNevi = metin(satir, "nevi");
  const yeniNevi = a.nevi ?? eskiNevi;
  if (a.nevi !== undefined) h.nevi = a.nevi;
  if (a.tutar !== undefined || (a.nevi !== undefined && a.nevi !== eskiNevi)) {
    const metinTutar = a.tutar !== undefined ? paraHucre(a.tutar) : metin(satir, "gelir") || metin(satir, "gider");
    // only a change of kind moves the amount; a corrected figure stays where it stands, whatever the office calls the line (M-02)
    const durdugu = metin(satir, "gelir") !== "" && metin(satir, "gider") === "" ? "gelir" : metin(satir, "gider") !== "" ? "gider" : null;
    const hedef = yeniNevi === eskiNevi && durdugu ? durdugu : yeniNevi === "Avans" ? "gelir" : "gider";
    h[hedef] = metinTutar;
    h[hedef === "gelir" ? "gider" : "gelir"] = "";
  }
  const adim = yazAdimi(d.t, satir, h);
  if (!adim) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Masraf düzeltildi", [adim], d.t, `Masraf düzeltildi · ${satir.kayitNo}`);
}

export function masrafSil(ctx: Baglam, g: { komutId: string; kayitNo: string; neden?: string }): KomutSonuc {
  const d = defter(ctx, { kayitNo: g.kayitNo });
  if (hata(d)) return d;
  const satir = satirBul(d.t, g.kayitNo);
  if (!satir) return reddet("masraf_yok");
  if (silindi(metin(satir, "durum"))) return reddet("masraf_silinmis");
  const neden = g.neden?.trim();
  return plan(ctx, g.komutId, "Masraf silindi", [{ tur: "sil", ref: refOf(d.t, satir.kayitNo), mod: "durum", neden: neden ?? "" }], d.t, `Masraf silindi · ${satir.kayitNo}${neden ? ` · ${neden}` : ""}`);
}

export function masrafSilmeyiKaldir(ctx: Baglam, g: { komutId: string; kayitNo: string }): KomutSonuc {
  const d = defter(ctx, { kayitNo: g.kayitNo });
  if (hata(d)) return d;
  const satir = satirBul(d.t, g.kayitNo);
  if (!satir) return reddet("masraf_yok");
  if (!silindi(metin(satir, "durum"))) return reddet("masraf_silinmemis");
  const adim = yazAdimi(d.t, satir, { durum: "" });
  return plan(ctx, g.komutId, "Masraf geri getirildi", adim ? [adim] : [], d.t, `Masraf geri getirildi · ${satir.kayitNo}`);
}

/** The lawyer who paid personally was repaid on `tarih`; an empty date clears it (K-107, M-6). */
export function avukataOdendi(ctx: Baglam, g: { komutId: string; kayitNo: string; tarih?: string }): KomutSonuc {
  const d = defter(ctx, { kayitNo: g.kayitNo });
  if (hata(d)) return d;
  const satir = satirBul(d.t, g.kayitNo);
  if (!satir) return reddet("masraf_yok");
  if (silindi(metin(satir, "durum"))) return reddet("masraf_silinmis");
  if (g.tarih && !tarihGecerli(g.tarih, ctx.bugun, false)) return reddet("tarih_gecersiz", ["tarih"]);
  const adim = yazAdimi(d.t, satir, { avukata: g.tarih ? trTarih(g.tarih) : "" });
  if (!adim) return reddet("degisiklik_yok");
  const uyarilar: Uyari[] = g.tarih && !/\(şahsen\)$/.test(metin(satir, "odeyen").trim()) ? [{ kod: "odeyen_avukat_degil" }] : [];
  return plan(ctx, g.komutId, g.tarih ? "Avukata ödendi" : "Avukata ödendi kaldırıldı", [adim], d.t, `${g.tarih ? "Avukata ödendi" : "Avukata ödendi kaldırıldı"} · ${satir.kayitNo}`, uyarilar);
}

/** A person has checked a line the conversion copied with DURUM İncelenecek; UYARI stays as history. */
export function masrafIncelendi(ctx: Baglam, g: { komutId: string; kayitNo: string }): KomutSonuc {
  const d = defter(ctx, { kayitNo: g.kayitNo });
  if (hata(d)) return d;
  const satir = satirBul(d.t, g.kayitNo);
  if (!satir) return reddet("masraf_yok");
  if (!/^incelenecek$/i.test(metin(satir, "durum").trim().replace("İ", "I").replace("ı", "i"))) return reddet("masraf_incelenecek_degil");
  const adim = yazAdimi(d.t, satir, { durum: "" });
  return plan(ctx, g.komutId, "Masraf incelendi", adim ? [adim] : [], d.t, `Masraf incelendi · ${satir.kayitNo}`);
}

/** The money tokens of a receipt text, each with whether it has more than two decimals. */
function tutarlar(metni: string): { kurus: number | null; fazla: boolean }[] {
  const cikti: { kurus: number | null; fazla: boolean }[] = [];
  for (const m of metni.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)) {
    const [tam, ondalik = ""] = m[0].replace(/\./g, "").split(",");
    if (ondalik.length > 2) cikti.push({ kurus: null, fazla: true });
    else cikti.push({ kurus: Number(tam) * 100 + Number(ondalik.padEnd(2, "0")), fazla: false });
  }
  return cikti;
}

export interface MakbuzGirdi {
  komutId: string;
  muvekkil: string;
  /** The receipt text the model returned. */
  metin: string;
  /** The Drive file id of the receipt. */
  makbuz: string;
  tutar: number;
  nevi?: string;
  dosya?: string;
  tarih?: string;
}

/** The receipt only proposes: the amount is written when the same kuruş appears in the receipt text itself (K-173). */
export function makbuzdanMasraf(ctx: Baglam, g: MakbuzGirdi): KomutSonuc {
  if (!muvekkilBul(ctx.depo, g.muvekkil)) return reddet("muvekkil_yok");
  if (g.metin.trim() === "") return reddet("okunamadi", undefined, { ad: g.makbuz });
  if (g.makbuz.trim() === "") return reddet("zorunlu_alan", ["makbuz"]);
  if (!Number.isInteger(g.tutar)) return reddet("tutar_kurus_degil", ["tutar"]);
  const t = tutarlar(g.metin);
  if (!t.some((x) => x.kurus === g.tutar)) return reddet(t.some((x) => x.fazla) ? "tutar_kurus_degil" : "makbuz_tutar_yok", ["tutar"]);
  return satirPlani(ctx, { komutId: g.komutId, muvekkil: g.muvekkil, tarih: g.tarih ?? ctx.bugun, nevi: g.nevi ?? "Masraf", tutar: g.tutar as Kurus, ...(g.dosya ? { dosya: g.dosya } : {}), makbuz: g.makbuz }, "Masraf makbuzdan eklendi");
}

import { GERI_GETIRILDI } from "../../sema/silinen";
import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import type { Kurus } from "../../cekirdek/para";
import type { Adim, Hucre } from "../../veri/plan";
import { baglantilar, damgala, dosyaBul, metin, muvekkilBul, refOf, yeniNo, type Baglam, type Tablo } from "../dosya/depo";
import { paraHucre, reddet, tarihGecerli, trTarih, type KomutSonuc } from "../ortak";
import { TUR } from "../../sema/tur";
import { odemePlaniOzeti, taksitPlaniKontrol } from "./sorgular";

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"] as const;
const PARA = ["TL", "EUR", "USD"];
const ODEME: Record<string, string> = { havale: "Havale / EFT", nakit: "Nakit", kart: "Kredi kartı", cek: "Çek / senet" };
const ANLASMA_TURU: Record<string, string> = { aylik: "Aylık danışmanlık", dosya: "Dosya ücreti", basari: "Başarı / karşı vekâlet", diger: "Arabuluculuk / diğer" };

type Uyari = { kod: "taksit_tutari_farkli" };

/** AY as the contract writes it: `Kasım 2026`. */
const ayAdi = (t: string): string => `${AYLAR[Number(t.slice(5, 7)) - 1] ?? ""} ${t.slice(0, 4)}`;
const silindi = (s: string): boolean => /^silindi$/i.test(s.trim());
const odendi = (durum: string, tahsilat: string): boolean => /^(ödendi|odendi)$/i.test(durum.trim()) || tahsilat.trim() !== "";
const kurus = (v: unknown): number => (typeof v === "number" ? v : 0);

function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], tablolar: Tablo[], etkinlik: string, uyarilar: Uyari[] = []): KomutSonuc {
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli: [] }, uyarilar, etkinlik };
}

/** An amount in kuruş: an integer above zero, or the refusal naming the field. */
function tutarKontrol(alan: string, v: number | undefined): KomutSonuc | null {
  if (v === undefined) return null;
  if (!Number.isInteger(v)) return reddet("tutar_kurus_degil", [alan]);
  if (v <= 0) return reddet("tutar_gecersiz", [alan]);
  return null;
}

const PLAN_DEGISTI = "Taksit planı değişti";
const gelir = (ctx: Baglam) => ctx.depo.gelirTablolari;
const yok = (ad: string): KomutSonuc => reddet("sekme_yok", undefined, { sekme: ad });

export interface TahsilatGirdi {
  komutId: string;
  muvekkil: string;
  tarih: string;
  net: number;
  /** Less than the instalment was paid and the rest stays owed: the instalment is split (publish 1.31). */
  kismi?: "kalan";
  dosya?: string;
  aciklama?: string;
  anlasma?: string;
  taksit?: string;
  brut?: number;
  para?: string;
  dovizNet?: number;
  dovizBrut?: number;
  kur?: string;
  kdv?: number;
  stopaj?: number;
  esmm?: boolean;
  yontem?: string;
  makbuz?: string;
  not?: string;
  sorumlu?: string;
}

/** What a payment row must satisfy against its müvekkil, dosya, anlaşma and instalment: shared by save and edit. */
function baglantiKontrol(ctx: Baglam, g: { muvekkil: string; dosya?: string; anlasma?: string; taksit?: string }): KomutSonuc | null {
  const d = ctx.depo;
  const m = muvekkilBul(d, g.muvekkil);
  if (!m) return reddet("muvekkil_yok");
  if (g.dosya) {
    const b = dosyaBul(d, g.dosya);
    if (!b) return reddet("dosya_yok");
    if (!baglantilar(b.kayit, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) return reddet("dosya_muvekkile_ait_degil");
  }
  if (g.taksit && !g.anlasma) return reddet("taksit_anlasmasiz");
  if (g.anlasma) {
    const a = gelir(ctx).anlasma?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.anlasma ?? ""));
    if (!a) return reddet("anlasma_yok");
    if (!baglantilar(a, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) return reddet("anlasma_muvekkile_ait_degil");
    if (silindi(metin(a, "durum"))) return reddet("anlasma_silinmis");
  }
  return null;
}

export function tahsilatKaydet(ctx: Baglam, g: TahsilatGirdi): KomutSonuc {
  const d = ctx.depo;
  const t = gelir(ctx).tahsilat;
  const m = muvekkilBul(d, g.muvekkil);
  if (!m) return reddet("muvekkil_yok");
  if (!tarihGecerli(g.tarih, ctx.bugun, false)) return reddet("tarih_gecersiz");
  for (const [alan, v] of [["net", g.net], ["brut", g.brut], ["dovizNet", g.dovizNet], ["dovizBrut", g.dovizBrut], ["kdv", g.kdv], ["stopaj", g.stopaj]] as const) {
    const r = tutarKontrol(alan, v);
    if (r) return r;
  }
  if (g.kur !== undefined && !(Number(g.kur.replace(",", ".")) > 0)) return reddet("kur_gecersiz", ["kur"]);
  if (g.para !== undefined && !PARA.includes(g.para)) return reddet("para_birimi_gecersiz", ["para"]);
  if (g.yontem !== undefined && !ODEME[g.yontem]) return reddet("odeme_sekli_gecersiz", ["yontem"]);
  const k = baglantiKontrol(ctx, g);
  if (k) return k;
  let taksitSatiri: Tablo["kayitlar"][number] | undefined;
  const ta = gelir(ctx).taksit;
  if (g.anlasma && g.taksit) {
    if (!ta) return yok(TUR.taksit);
    taksitSatiri = ta.kayitlar.find((x) => `${kayitAnahtari(metin(x, "anlasma"))}/${metin(x, "taksit").replace(/^t/i, "")}` === `${kayitAnahtari(g.anlasma ?? "")}/${g.taksit?.replace(/^t/i, "")}`);
    if (!taksitSatiri) return reddet("taksit_yok");
    if (odendi(metin(taksitSatiri, "durum"), metin(taksitSatiri, "tahsilat"))) return reddet("taksit_odenmis");
  }
  if (!t) return yok(TUR.tahsilat);
  const no = yeniNo(ctx, "T", t);
  const para = (v: number | undefined): string | undefined => (v === undefined ? undefined : paraHucre(v));
  const aylik = ayAdi(g.tarih);
  const degerler: Record<string, string> = { kayit: no, tarih: trTarih(g.tarih), ay: aylik, muvekkil: metin(m, "ad"), muvekkilNo: m.kayitNo, net: paraHucre(g.net), durum: "Geçerli" };
  const ek: Record<string, string | undefined> = { dosyaNo: g.dosya, aciklama: g.aciklama?.trim(), brut: para(g.brut), kdv: para(g.kdv), stopaj: para(g.stopaj), paraBirimi: g.para, doviz: para(g.dovizNet), dovizBrut: para(g.dovizBrut), kur: g.kur, esmm: g.esmm === undefined ? undefined : g.esmm ? "Evet" : "Hayır", odeme: g.yontem ? ODEME[g.yontem] : undefined, sorumlu: g.sorumlu, makbuz: g.makbuz, not: g.not?.trim(), anlasma: g.anlasma, taksit: g.taksit?.replace(/^t/i, "") };
  for (const [a, v] of Object.entries(ek)) if (v !== undefined && v !== "") degerler[a] = v;
  const adimlar: Adim[] = [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler }];
  const uyarilar: Uyari[] = [];
  if (taksitSatiri && ta) {
    const hucreler: Hucre[] = [{ alan: "durum", once: metin(taksitSatiri, "durum"), sonra: "Ödendi" }, { alan: "tahsilat", once: metin(taksitSatiri, "tahsilat"), sonra: no }];
    const borc = kurus(taksitSatiri.alanlar.tutar?.deger);
    if (g.kismi === "kalan" && g.net < borc) {
      const anlasmaNo = metin(taksitSatiri, "anlasma");
      const anlasma = gelir(ctx).anlasma?.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(anlasmaNo));
      // another currency can never be netted against the instalment
      if ((g.para ?? "TL") !== (anlasma ? metin(anlasma, "paraBirimi") || "TL" : "TL")) return reddet("para_birimi_farkli", ["para"]);
      const kardesler = ta.kayitlar.filter((x) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(anlasmaNo));
      const yeniNo = String(Math.max(0, ...kardesler.map((x) => Number(metin(x, "taksit").replace(/^t/i, "")) || 0)) + 1);
      const vade = String(taksitSatiri.alanlar.vade?.deger ?? "");
      hucreler.push({ alan: "tutar", once: metin(taksitSatiri, "tutar"), sonra: paraHucre(g.net as Kurus) });
      adimlar.push({ tur: "ekle", sekme: { dosya: ta.dosya, sekmeId: ta.sekmeId }, kayitNo: `${anlasmaNo}/${yeniNo}` as KayitNo, degerler: { anlasma: anlasmaNo, taksit: yeniNo, vade: trTarih(vade), tutar: paraHucre((borc - g.net) as Kurus), durum: "Bekliyor" } });
      const aTablo = gelir(ctx).anlasma;
      if (anlasma && aTablo) {
        const ozet = odemePlaniOzeti([...kardesler.map((x) => ({ vade: String(x.alanlar.vade?.deger ?? "") })), { vade }]);
        if (ozet !== metin(anlasma, "plan")) adimlar.push({ tur: "yaz", ref: refOf(aTablo, anlasma.kayitNo), hucreler: [{ alan: "plan", once: metin(anlasma, "plan"), sonra: ozet }] });
      }
    } else if (borc !== g.net) uyarilar.push({ kod: "taksit_tutari_farkli" });
    adimlar.push({ tur: "yaz", ref: refOf(ta, taksitSatiri.kayitNo), hucreler });
  }
  return plan(ctx, g.komutId, "Tahsilat kaydedildi", adimlar, [t, ...(ta ? [ta] : []), ...(g.kismi && gelir(ctx).anlasma ? [gelir(ctx).anlasma as Tablo] : [])], `Tahsilat kaydedildi · ${no} · ${m.kayitNo}`, uyarilar);
}

export interface TahsilatDuzenleGirdi {
  komutId: string;
  kayitNo: string;
  alanlar: Partial<Record<"tarih" | "net" | "muvekkil" | "dosya" | "aciklama" | "brut" | "kdv" | "stopaj" | "para" | "dovizNet" | "dovizBrut" | "kur" | "esmm" | "yontem" | "makbuz" | "not" | "sorumlu" | "anlasma" | "taksit", string | number | boolean>>;
}

const ALAN_HARITA: Record<string, string> = { tarih: "tarih", net: "net", aciklama: "aciklama", brut: "brut", kdv: "kdv", stopaj: "stopaj", para: "paraBirimi", dovizNet: "doviz", dovizBrut: "dovizBrut", kur: "kur", esmm: "esmm", yontem: "odeme", makbuz: "makbuz", not: "not", sorumlu: "sorumlu" };
const PARALI = ["net", "brut", "kdv", "stopaj", "dovizNet", "dovizBrut"];

export function tahsilatDuzenle(ctx: Baglam, g: TahsilatDuzenleGirdi): KomutSonuc {
  const t = gelir(ctx).tahsilat;
  const satir = t?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.kayitNo));
  if (!t || !satir) return reddet("tahsilat_yok");
  if (silindi(metin(satir, "durum"))) return reddet("tahsilat_silinmis");
  if ("anlasma" in g.alanlar || "taksit" in g.alanlar) return reddet("taksit_baglantisi_degismez");
  const hucreler: Record<string, string> = {};
  for (const [a, v] of Object.entries(g.alanlar)) {
    if (v === undefined) continue;
    if (PARALI.includes(a)) {
      const r = tutarKontrol(a, Number(v));
      if (r || typeof v !== "number") return r ?? reddet("tutar_kurus_degil", [a]);
      hucreler[ALAN_HARITA[a] ?? a] = paraHucre(v);
    } else if (a === "tarih") {
      if (typeof v !== "string" || !tarihGecerli(v, ctx.bugun, false)) return reddet("tarih_gecersiz");
      hucreler.tarih = trTarih(v);
      hucreler.ay = ayAdi(v);
    } else if (a === "muvekkil" || a === "dosya") {
      continue;
    } else if (a === "para") {
      if (typeof v !== "string" || !PARA.includes(v)) return reddet("para_birimi_gecersiz", ["para"]);
      hucreler.paraBirimi = v;
    } else if (a === "yontem") {
      if (typeof v !== "string" || !ODEME[v]) return reddet("odeme_sekli_gecersiz", ["yontem"]);
      hucreler.odeme = ODEME[v] ?? "";
    } else if (a === "kur") {
      if (!(Number(String(v).replace(",", ".")) > 0)) return reddet("kur_gecersiz", ["kur"]);
      hucreler.kur = String(v);
    } else if (a === "esmm") hucreler.esmm = v ? "Evet" : "Hayır";
    else hucreler[ALAN_HARITA[a] ?? a] = String(v);
  }
  // the client and the dosya are checked on the row as it will stand
  const yeniM = typeof g.alanlar.muvekkil === "string" ? g.alanlar.muvekkil : (baglantilar(satir, "muvekkilNo")[0] ?? "");
  const yeniDosya = "dosya" in g.alanlar ? String(g.alanlar.dosya ?? "") : (baglantilar(satir, "dosyaNo")[0] ?? "");
  const anlasma = baglantilar(satir, "anlasma")[0];
  // a row that is not tied to a client yet (most imported incomes) can still be corrected; the links are checked when
  // there is a client, or when a link is being changed
  if (yeniM || "muvekkil" in g.alanlar || "dosya" in g.alanlar) {
    const k = baglantiKontrol(ctx, { muvekkil: yeniM, ...(yeniDosya ? { dosya: yeniDosya } : {}), ...(anlasma ? { anlasma } : {}) });
    if (k) return k;
  }
  if (typeof g.alanlar.muvekkil === "string") {
    const m = muvekkilBul(ctx.depo, g.alanlar.muvekkil);
    hucreler.muvekkilNo = m?.kayitNo ?? "";
    hucreler.muvekkil = m ? metin(m, "ad") : "";
  }
  if ("dosya" in g.alanlar) hucreler.dosyaNo = yeniDosya;
  const yaz: Hucre[] = Object.entries(hucreler).flatMap(([alan, sonra]) => (metin(satir, alan) === sonra ? [] : [{ alan, once: metin(satir, alan), sonra }]));
  if (yaz.length === 0) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Tahsilat düzeltildi", [{ tur: "yaz", ref: refOf(t, satir.kayitNo), hucreler: yaz }], [t], `Tahsilat düzeltildi · ${satir.kayitNo}`);
}

export function tahsilatSil(ctx: Baglam, g: { komutId: string; kayitNo: string; neden: string }): KomutSonuc {
  const t = gelir(ctx).tahsilat;
  const satir = t?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.kayitNo));
  if (!t || !satir) return reddet("tahsilat_yok");
  if (silindi(metin(satir, "durum"))) return reddet("tahsilat_silinmis");
  if (!g.neden.trim()) return reddet("silme_nedeni_bos", ["neden"]);
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(t, satir.kayitNo), mod: "durum", neden: g.neden.trim() }];
  const ta = gelir(ctx).taksit;
  const anlasma = baglantilar(satir, "anlasma")[0];
  const no = metin(satir, "taksit").replace(/^t/i, "");
  const bagli = anlasma && no && ta ? ta.kayitlar.find((x) => `${kayitAnahtari(metin(x, "anlasma"))}/${metin(x, "taksit").replace(/^t/i, "")}` === `${kayitAnahtari(anlasma)}/${no}`) : undefined;
  if (bagli && ta) adimlar.push({ tur: "yaz", ref: refOf(ta, bagli.kayitNo), hucreler: [{ alan: "durum", once: metin(bagli, "durum"), sonra: "Bekliyor" }, { alan: "tahsilat", once: metin(bagli, "tahsilat"), sonra: "" }] });
  return plan(ctx, g.komutId, "Tahsilat silindi", adimlar, [t, ...(ta ? [ta] : [])], `Tahsilat silindi · ${satir.kayitNo} · ${g.neden.trim()}`);
}

export interface TaksitGirdi {
  vade: string;
  tutar: number;
  no?: string;
}

/** The steps that bring an anlaşma's instalments to a whole new list; a paid instalment is never touched (K-166). */
function taksitAdimlari(ctx: Baglam, anlasma: string, liste: readonly TaksitGirdi[]): { adimlar: Adim[]; kod?: "odenmis_taksit_cikarilamaz" | "odenmis_taksit_degisemez" } {
  const ta = gelir(ctx).taksit as Tablo;
  const mevcut = ta.kayitlar.filter((x) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(anlasma));
  const noOf = (x: Tablo["kayitlar"][number]): string => metin(x, "taksit").replace(/^t/i, "");
  // a removed instalment's number is never used again
  const eskiler = (ctx.depo.taksitKaldirilan ?? []).map((x) => x.kayit).filter((x) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(anlasma));
  let en = Math.max(0, ...[...mevcut, ...eskiler].map((x) => Number(noOf(x)) || 0));
  const adimlar: Adim[] = [];
  const istenen = new Set<string>();
  for (const t of liste) {
    const no = (t.no ?? "").replace(/^t/i, "") || String(++en);
    istenen.add(no);
    const var_ = mevcut.find((x) => noOf(x) === no);
    if (!var_) {
      adimlar.push({ tur: "ekle", sekme: { dosya: ta.dosya, sekmeId: ta.sekmeId }, kayitNo: `${anlasma}/${no}` as KayitNo, degerler: { anlasma, taksit: no, vade: trTarih(t.vade), tutar: paraHucre(t.tutar), durum: "Bekliyor" } });
      continue;
    }
    const degisti = (var_.alanlar.vade?.deger ?? "") !== t.vade || kurus(var_.alanlar.tutar?.deger) !== t.tutar;
    if (odendi(metin(var_, "durum"), metin(var_, "tahsilat"))) {
      if (degisti) return { adimlar, kod: "odenmis_taksit_degisemez" };
      continue;
    }
    const h: Hucre[] = [];
    if ((var_.alanlar.vade?.deger ?? "") !== t.vade) h.push({ alan: "vade", once: metin(var_, "vade"), sonra: trTarih(t.vade) });
    if (kurus(var_.alanlar.tutar?.deger) !== t.tutar) h.push({ alan: "tutar", once: metin(var_, "tutar"), sonra: paraHucre(t.tutar) });
    if (h.length) adimlar.push({ tur: "yaz", ref: refOf(ta, var_.kayitNo), hucreler: h });
  }
  for (const x of mevcut) {
    if (istenen.has(noOf(x))) continue;
    if (odendi(metin(x, "durum"), metin(x, "tahsilat"))) return { adimlar, kod: "odenmis_taksit_cikarilamaz" };
    adimlar.push({ tur: "sil", ref: refOf(ta, x.kayitNo), mod: "silinenler", neden: PLAN_DEGISTI });
  }
  return { adimlar };
}

/** ÖDEME PLANI after the plan: the instalments that will be there. */
function planMetni(liste: readonly TaksitGirdi[]): string {
  // the list is the whole plan after the change (a paid instalment cannot be left out of it); two due the same day are two
  return odemePlaniOzeti(liste.map((t) => ({ vade: t.vade })));
}

export interface AnlasmaGirdi {
  komutId: string;
  kayitNo?: string;
  muvekkil?: string;
  tutar?: number;
  tur?: string;
  aciklama?: string;
  dosya?: string;
  para?: string;
  tutarTip?: string;
  kdv?: boolean;
  stopaj?: boolean;
  not?: string;
  sozlesme?: string;
  sozlesmeTarihi?: string;
  esmmGunu?: string;
  taksitler?: TaksitGirdi[];
}

export function anlasmaKaydet(ctx: Baglam, g: AnlasmaGirdi): KomutSonuc {
  const a = gelir(ctx).anlasma;
  const ta = gelir(ctx).taksit;
  const mevcut = g.kayitNo ? a?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.kayitNo ?? "")) : undefined;
  if (g.kayitNo && !mevcut) return reddet("anlasma_yok");
  if (mevcut && silindi(metin(mevcut, "durum"))) return reddet("anlasma_silinmis");
  const muvNo = g.muvekkil ?? (mevcut ? (baglantilar(mevcut, "muvekkilNo")[0] ?? "") : "");
  const m = muvekkilBul(ctx.depo, muvNo);
  if (!m) return reddet("muvekkil_yok");
  if (!mevcut && g.tutar === undefined) return reddet("tutar_bos", ["tutar"]);
  const r = tutarKontrol("tutar", g.tutar);
  if (r) return r;
  if (g.tur !== undefined && !ANLASMA_TURU[g.tur]) return reddet("anlasma_turu_gecersiz", ["tur"]);
  if (g.para !== undefined && !PARA.includes(g.para)) return reddet("para_birimi_gecersiz", ["para"]);
  if (g.tutarTip !== undefined && !["net", "brut"].includes(g.tutarTip)) return reddet("net_brut_gecersiz", ["tutarTip"]);
  if (g.dosya) {
    const b = dosyaBul(ctx.depo, g.dosya);
    if (!b) return reddet("dosya_yok");
  }
  const tutar = g.tutar ?? kurus(mevcut?.alanlar.tutar?.deger);
  if (g.taksitler) {
    const k = taksitPlaniKontrol(g.taksitler, tutar as Kurus);
    if (k) return reddet(k as never);
    if (!ta) return yok(TUR.taksit);
  }
  if (!a) return yok(TUR.anlasma);
  const adimlar: Adim[] = [];
  const no = mevcut ? mevcut.kayitNo : yeniNo(ctx, "A", a);
  if (mevcut) {
    if (g.tutar !== undefined && g.tutar !== kurus(mevcut.alanlar.tutar?.deger) && !g.taksitler && ta) {
      const toplam = ta.kayitlar.filter((x) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(no)).reduce((s, x) => s + kurus(x.alanlar.tutar?.deger), 0);
      if (toplam > 0 && toplam !== g.tutar) return reddet("taksit_toplami_tutmuyor");
    }
    const h: Hucre[] = [];
    const koy = (alan: string, sonra: string | undefined) => {
      if (sonra !== undefined && metin(mevcut, alan) !== sonra) h.push({ alan, once: metin(mevcut, alan), sonra });
    };
    // another client: only while no money has come in under the agreement, or the income would stay with the old one
    if (g.muvekkil !== undefined && kayitAnahtari(g.muvekkil) !== kayitAnahtari(baglantilar(mevcut, "muvekkilNo")[0] ?? "")) {
      const bu = (x: Tablo["kayitlar"][number]) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(no);
      if (ta?.kayitlar.some((x) => bu(x) && odendi(metin(x, "durum"), metin(x, "tahsilat"))) || gelir(ctx).tahsilat?.kayitlar.some(bu)) return reddet("anlasma_odemeli", ["muvekkil"]);
      koy("muvekkilNo", m.kayitNo);
      koy("muvekkil", metin(m, "ad"));
    }
    koy("tutar", g.tutar === undefined ? undefined : paraHucre(g.tutar));
    koy("tur", g.tur ? ANLASMA_TURU[g.tur] : undefined);
    koy("aciklama", g.aciklama?.trim());
    koy("paraBirimi", g.para);
    koy("netBrut", g.tutarTip ? (g.tutarTip === "net" ? "Net" : "Brüt") : undefined);
    koy("kdv", g.kdv === undefined ? undefined : g.kdv ? "Var" : "Yok");
    koy("stopaj", g.stopaj === undefined ? undefined : g.stopaj ? "Var" : "Yok");
    koy("not", g.not?.trim());
    koy("sozlesme", g.sozlesme);
    koy("sozlesmeTarihi", g.sozlesmeTarihi ? trTarih(g.sozlesmeTarihi) : undefined);
    koy("esmmGun", g.esmmGunu);
    koy("dosyaNo", g.dosya);
    if (h.length) adimlar.push({ tur: "yaz", ref: refOf(a, mevcut.kayitNo), hucreler: h });
  } else {
    const degerler: Record<string, string> = { kayit: no, muvekkil: metin(m, "ad"), muvekkilNo: m.kayitNo, tur: ANLASMA_TURU[g.tur ?? "diger"] ?? "", tutar: paraHucre(tutar), paraBirimi: g.para ?? "TL", durum: "Aktif", sorumlu: ctx.kim };
    const ek: Record<string, string | undefined> = { dosyaNo: g.dosya, aciklama: g.aciklama?.trim(), netBrut: g.tutarTip ? (g.tutarTip === "net" ? "Net" : "Brüt") : undefined, kdv: g.kdv === undefined ? undefined : g.kdv ? "Var" : "Yok", stopaj: g.stopaj === undefined ? undefined : g.stopaj ? "Var" : "Yok", not: g.not?.trim(), sozlesme: g.sozlesme, sozlesmeTarihi: g.sozlesmeTarihi ? trTarih(g.sozlesmeTarihi) : undefined, esmmGun: g.esmmGunu };
    for (const [k, v] of Object.entries(ek)) if (v !== undefined && v !== "") degerler[k] = v;
    if (g.taksitler) degerler.plan = odemePlaniOzeti(g.taksitler.map((t) => ({ vade: t.vade })));
    adimlar.push({ tur: "ekle", sekme: { dosya: a.dosya, sekmeId: a.sekmeId }, kayitNo: no as KayitNo, degerler });
  }
  if (g.taksitler && ta) {
    const t = taksitAdimlari(ctx, no, g.taksitler);
    if (t.kod) return reddet(t.kod);
    adimlar.push(...t.adimlar);
    if (mevcut) {
      const ozet = planMetni(g.taksitler);
      if (ozet !== metin(mevcut, "plan")) adimlar.push({ tur: "yaz", ref: refOf(a, mevcut.kayitNo), hucreler: [{ alan: "plan", once: metin(mevcut, "plan"), sonra: ozet }] });
    }
  }
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, mevcut ? "Anlaşma değişti" : "Anlaşma kaydedildi", adimlar, [a, ...(ta ? [ta] : [])], `${mevcut ? "Anlaşma değişti" : "Anlaşma kaydedildi"} · ${no} · ${m.kayitNo}`);
}

export function taksitDegistir(ctx: Baglam, g: { komutId: string; anlasma: string; taksitler: TaksitGirdi[] }): KomutSonuc {
  const a = gelir(ctx).anlasma;
  const ta = gelir(ctx).taksit;
  const mevcut = a?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.anlasma));
  if (!a || !mevcut) return reddet("anlasma_yok");
  if (silindi(metin(mevcut, "durum"))) return reddet("anlasma_silinmis");
  if (!ta) return yok(TUR.taksit);
  const k = taksitPlaniKontrol(g.taksitler, kurus(mevcut.alanlar.tutar?.deger) as Kurus);
  if (k) return reddet(k as never);
  const t = taksitAdimlari(ctx, mevcut.kayitNo, g.taksitler);
  if (t.kod) return reddet(t.kod);
  const adimlar = [...t.adimlar];
  const ozet = planMetni(g.taksitler);
  if (ozet !== metin(mevcut, "plan")) adimlar.push({ tur: "yaz", ref: refOf(a, mevcut.kayitNo), hucreler: [{ alan: "plan", once: metin(mevcut, "plan"), sonra: ozet }] });
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Taksit planı değişti", adimlar, [a, ta], `Taksit planı değişti · ${mevcut.kayitNo}`);
}

export function anlasmaSil(ctx: Baglam, g: { komutId: string; kayitNo: string; neden: string }): KomutSonuc {
  const a = gelir(ctx).anlasma;
  const ta = gelir(ctx).taksit;
  const mevcut = a?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.kayitNo));
  if (!a || !mevcut) return reddet("anlasma_yok");
  if (silindi(metin(mevcut, "durum"))) return reddet("anlasma_silinmis");
  if (!g.neden.trim()) return reddet("zorunlu_alan", ["neden"]);
  const taksitler = ta?.kayitlar.filter((x) => kayitAnahtari(metin(x, "anlasma")) === kayitAnahtari(mevcut.kayitNo)) ?? [];
  if (taksitler.some((x) => odendi(metin(x, "durum"), metin(x, "tahsilat")))) return reddet("odenmis_taksit_var");
  if (gelir(ctx).tahsilat?.kayitlar.some((x) => !silindi(metin(x, "durum")) && baglantilar(x, "anlasma").some((n) => kayitAnahtari(n) === kayitAnahtari(mevcut.kayitNo)))) return reddet("tahsilat_bagli");
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(a, mevcut.kayitNo), mod: "durum", neden: g.neden.trim() }];
  if (ta) for (const x of taksitler) adimlar.push({ tur: "sil", ref: refOf(ta, x.kayitNo), mod: "silinenler", neden: g.neden.trim() });
  return plan(ctx, g.komutId, "Anlaşma silindi", adimlar, [a, ...(ta ? [ta] : [])], `Anlaşma silindi · ${mevcut.kayitNo} · ${g.neden.trim()}`);
}

/**
 * "Geri getir" on a cancelled agreement (publish 1.25): it is Aktif again, with the instalments that left with it (those a
 * plan change had taken out earlier stay out).
 */
export function anlasmaGeriGetir(ctx: Baglam, g: { komutId: string; kayitNo: string }): KomutSonuc {
  const a = gelir(ctx).anlasma;
  const ta = gelir(ctx).taksit;
  const mevcut = a?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(g.kayitNo));
  if (!a || !mevcut) return reddet("anlasma_yok");
  if (!silindi(metin(mevcut, "durum"))) return reddet("pasif_degil");
  const adimlar: Adim[] = [{ tur: "yaz", ref: refOf(a, mevcut.kayitNo), hucreler: [{ alan: "durum", once: metin(mevcut, "durum"), sonra: "Aktif" }] }];
  if (ta) {
    for (const x of ctx.depo.taksitKaldirilan ?? []) {
      if (kayitAnahtari(metin(x.kayit, "anlasma")) !== kayitAnahtari(mevcut.kayitNo) || x.neden === PLAN_DEGISTI) continue;
      adimlar.push({ tur: "sil", ref: refOf(ta, x.kayit.kayitNo), mod: "silinenler", neden: GERI_GETIRILDI });
    }
  }
  return plan(ctx, g.komutId, "Anlaşma geri getirildi", adimlar, [a, ...(ta ? [ta] : [])], `Anlaşma geri getirildi · ${mevcut.kayitNo}`);
}

import { pasifMi } from "../../sema/durumlar";
import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN } from "../../sema/listeler";
import type { AlanBaslik } from "../../sema/baslik";
import type { Adim } from "../../veri/plan";
import { damga, epostaGecerli, katla, paraHatasi, paraHucre, reddet, tarihGecerli, tcVarMi, trTarih, type KomutSonuc } from "../ortak";
import { benzerMuvekkil, catismaKontrolu, mukerrerDosya } from "./arama";
import { DOSYA_TURLERI, baglantilar, damgala, dosyaBul, ekipUyeleri, kapaliMi, metin, muvekkilBul, refOf, sayilar, sonrakiNo, yazAdimi, type Baglam, type DosyaTuru, type Tablo } from "./depo";
import { girdiYaz, yazimDegeri, yazimListe } from "../yazim";

const SEMA: Record<DosyaTuru, readonly AlanBaslik[]> = { dava: DAVA_ALAN, icra: ICRA_ALAN, sorusturma: SORUSTURMA_ALAN, arabuluculuk: ARABULUCULUK_ALAN };

/** The column that holds the subject of each kind (the sheet's own heading differs: DAVA KONUSU, KONU, SORUŞTURMA KONUSU, KONU). */
const KONU: Record<DosyaTuru, string> = { dava: "konu", icra: "konuMetni", sorusturma: "konu", arabuluculuk: "konuMetni" };

/** Fields that come from another record or from the program: never typed into a dosya. */
const TURETILMIS = ["sonraki", "catisma", "kaynak", "acilis", "guncelleme", "kayit", "muvekkil"];
const DURUM_ALANLARI = ["durum", "kapanis", "kapanisNedeni", "asama"];
const PARA_ALANLARI = ["alacak", "davaDegeri", "teminat", "kesinlesen", "vekalet"];
export const SIFATLAR = ["Müşteki", "Mağdur", "Suçtan zarar gören", "Şüpheli"];
/** The words of the client's side per kind (contract C-sifat); the engine reads them through `karsiTarafta`. Arabuluculuk keeps its free "ROL". */
export const SIFAT_SECENEKLERI: Record<"dava" | "icra" | "sorusturma", readonly string[]> = {
  dava: ["Davacı", "Davalı", "Müdahil"],
  icra: ["Alacaklı", "Borçlu"],
  sorusturma: SIFATLAR,
};
export const DAVA_TURLERI = ["Hukuk davası", "İş davası", "Kira / tahliye", "Ticari dava", "Aile davası", "Tüketici davası", "Ceza", "İdari dava", "İcra hukuk davası", "Değişik iş"];
const LISTELER: Record<string, readonly string[]> = { sifat: SIFATLAR, davaTuru: DAVA_TURLERI };

/** The accepted words of the side for a kind, or none when the kind keeps it free. */
const sifatListesi = (tur: DosyaTuru): readonly string[] | undefined => (tur === "arabuluculuk" ? undefined : SIFAT_SECENEKLERI[tur]);

const alanVarMi = (tur: DosyaTuru, alan: string): boolean => SEMA[tur].some((a) => a.alan === alan);

function tcAlan(g: Record<string, unknown>): string | null {
  for (const [alan, v] of Object.entries(g)) if (typeof v === "string" && tcVarMi(v)) return alan;
  return null;
}

/** The first of the müvekkil's bürolar, else the office's main büro. */
function varsayilanBuro(ctx: Baglam, m: ReturnType<typeof muvekkilBul>): string {
  const b = m ? metin(m, "buro").split(/[+;,]/)[0]?.trim() : "";
  return b || ctx.depo.anaBuro;
}

export interface DosyaAcGirdi {
  /** The client is still "Aday": opening the file makes them "Aktif". */
  aktifYap?: boolean;
  komutId: string;
  tur: string;
  m: string;
  mahkeme: string;
  esas?: string;
  karsi?: string;
  karsiVekil?: string;
  konu?: string;
  buro?: string;
  sorumlu?: string;
  acilis?: string;
  yer?: string;
  etiket?: string;
  davaTuru?: string;
  sifat?: string;
  /** Money in kuruş. */
  alacak?: number;
  davaDegeri?: number;
  /** The kind's other columns, by field name. */
  ek?: Record<string, string>;
  kuskuOnay?: boolean;
  catismaOnay?: boolean;
}

/** "Yeni dosya": a new row of the right kind with the next D- number taken from the sheet just read. */
export function dosyaAc(ctx: Baglam, girilen: DosyaAcGirdi): KomutSonuc {
  const d = ctx.depo;
  // what was typed is stored in the one written form (docs/VERITABANI.md §8.2b)
  const yazilan = girdiYaz(girilen, "dosya", { mahkeme: "merci", esas: "esas", karsi: "karsi", karsiVekil: "karsiVekil", konu: "konu", sorumlu: "sorumlu" }, ekipUyeleri(d), girilen.tur);
  const g: DosyaAcGirdi = yazilan.buro === undefined ? yazilan : { ...yazilan, buro: yazimListe(yazilan.buro, d.burolar) };
  if (!DOSYA_TURLERI.includes(g.tur as DosyaTuru)) return reddet("gecersiz_secim", ["tur"]);
  const tur = g.tur as DosyaTuru;
  const m = muvekkilBul(d, g.m);
  if (!m) return reddet("kayit_yok", ["m"]);
  if (pasifMi(metin(m, "durum"))) return reddet("pasif_kayit", ["m"], { kayitNo: m.kayitNo });
  if (!g.mahkeme.trim()) return reddet("zorunlu_alan", ["mahkeme"]);
  const bugun = ctx.bugun;
  if (g.acilis !== undefined && !tarihGecerli(g.acilis, bugun)) return reddet("gecersiz_tarih", ["acilis"]);
  for (const alan of ["alacak", "davaDegeri"] as const) {
    const k = g[alan];
    if (k === undefined) continue;
    if (!alanVarMi(tur, alan) || (alan === "alacak" && tur !== "icra") || (alan === "davaDegeri" && tur !== "dava")) return reddet("alan_bu_turde_yok", [alan]);
    const h = paraHatasi(k);
    if (h) return reddet(h, [alan]);
  }
  if (g.davaTuru !== undefined && tur !== "dava") return reddet("alan_bu_turde_yok", ["davaTuru"]);
  for (const alan of Object.keys(g.ek ?? {})) if (!alanVarMi(tur, alan) || TURETILMIS.includes(alan)) return reddet("alan_bu_turde_yok", [alan]);
  if (g.davaTuru !== undefined && !DAVA_TURLERI.includes(g.davaTuru)) return reddet("gecersiz_secim", ["davaTuru"]);
  if (g.sifat !== undefined && !(sifatListesi(tur) ?? [g.sifat]).includes(g.sifat)) return reddet("gecersiz_secim", ["sifat"]);
  const buro = g.buro ?? varsayilanBuro(ctx, m);
  if (!d.burolar.some((b) => katla(b) === katla(buro))) return reddet("gecersiz_secim", ["buro"]);
  // nobody picked: the client's lawyer, not whoever types (plan D16)
  const muvekkilinki = metin(m, "sorumlu");
  const sorumlu = g.sorumlu ?? (d.ekip.some((e) => katla(e) === katla(muvekkilinki)) ? muvekkilinki : ctx.kim);
  const tc = tcAlan({ mahkeme: g.mahkeme, esas: g.esas, karsi: g.karsi, karsiVekil: g.karsiVekil, konu: g.konu, yer: g.yer, etiket: g.etiket, ...(g.ek ?? {}) });
  if (tc) return reddet("tc_kimlik_yasak", [tc]);

  const ayni = mukerrerDosya(d, { mahkeme: g.mahkeme, ...(g.esas ? { esas: g.esas } : {}) });
  if (ayni && !g.kuskuOnay) return reddet("mukerrer_onay_gerekli", undefined, { kayitNo: ayni });
  const catisma = catismaKontrolu(d, { m: g.m, ...(g.karsi ? { karsi: g.karsi } : {}), ...(g.karsiVekil ? { karsiVekil: g.karsiVekil } : {}) });
  if (catisma.sonuc === "uyari" && !g.catismaOnay) return reddet("catisma_onay_gerekli", undefined, { eslesme: catisma.eslesmeler.map((e) => e.kayitNo).join(", ") });

  const no = sonrakiNo("D", d);
  const damgaMetni = `${trTarih(bugun)}`;
  const catismaMetni = catisma.sonuc === "temiz" ? `temiz · ${ctx.kim} · ${damgaMetni}` : `uyarı: ${catisma.eslesmeler.map((e) => `${e.neden} ${e.kayitNo}`).join(", ")} · ${ctx.kim} · ${damgaMetni}`;
  const degerler: Record<string, string> = {
    kayit: no,
    buro,
    durum: "Derdest",
    sorumlu,
    acilis: trTarih(g.acilis ?? bugun),
    merci: g.mahkeme.trim(),
    muvekkil: metin(m, "ad"),
    muvekkilNo: m.kayitNo,
    catisma: catismaMetni,
    kaynak: "uygulama",
  };
  if (g.esas) degerler.esas = g.esas.trim();
  if (g.karsi) degerler.karsi = g.karsi.trim();
  if (g.karsiVekil) degerler.karsiVekil = g.karsiVekil.trim();
  if (g.konu) degerler[KONU[tur]] = g.konu.trim();
  if (g.yer) degerler.yer = g.yer.trim();
  if (g.etiket) degerler.etiket = g.etiket.trim();
  if (g.davaTuru) degerler.davaTuru = g.davaTuru;
  if (g.sifat) degerler.sifat = g.sifat;
  if (g.alacak !== undefined) degerler.alacak = paraHucre(g.alacak);
  if (g.davaDegeri !== undefined) degerler.davaDegeri = paraHucre(g.davaDegeri);
  if (tur === "sorusturma") degerler.asama = "Şikayet / ihbar";
  for (const [alan, v] of Object.entries(g.ek ?? {})) degerler[alan] = v;

  const tablo = d.dosyalar[tur];
  const adimlar: Adim[] = [{ tur: "ekle", sekme: { dosya: tablo.dosya, sekmeId: tablo.sekmeId }, kayitNo: no as KayitNo, degerler }];
  const sayi = sayilar(d, m.kayitNo);
  const say = yazAdimi(d.muvekkil, m, { derdest: String(sayi.derdest + 1), toplam: String(sayi.toplam + 1), ...(g.aktifYap && katla(metin(m, "durum")) === katla("Aday") ? { durum: "Aktif" } : {}) });
  if (say) adimlar.push(say);
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Dosya açıldı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [tablo, d.muvekkil], ctx), kirli: [refOf(tablo, no)] },
    uyarilar: [],
    etkinlik: ayni ? `Dosya açıldı · ${no} · mükerrer olduğu onaylandı (${ayni} ile aynı mahkeme ve esas)` : `Dosya açıldı · ${no}`,
  };
}

export interface DosyaDuzenleGirdi {
  komutId: string;
  dosya: string;
  alan: string;
  /** Text as typed; money in kuruş as a number. */
  deger: string | number;
}

/** Hearings of a dosya from today on: their court, parties and subject follow the dosya; past ones never change (K-095). */
function gelecekDurusmalar(ctx: Baglam, dosyaNo: string) {
  const t = ctx.depo.durusma;
  return t ? t.kayitlar.filter((k) => kayitAnahtari(metin(k, "dosya")) === kayitAnahtari(dosyaNo) && /^\d{4}-\d{2}-\d{2}$/.test(String(k.alanlar.tarih?.deger ?? "")) && String(k.alanlar.tarih?.deger) >= ctx.bugun) : [];
}

function durusmaYansilari(ctx: Baglam, dosyaNo: string, hedefler: readonly string[], eski: string, yeni: string): { adimlar: Adim[]; kirli: ReturnType<typeof refOf>[] } {
  const t = ctx.depo.durusma;
  const adimlar: Adim[] = [];
  const kirli: ReturnType<typeof refOf>[] = [];
  if (!t) return { adimlar, kirli };
  for (const h of gelecekDurusmalar(ctx, dosyaNo)) {
    const yan: Record<string, string> = {};
    for (const alan of hedefler) if (katla(metin(h, alan)) === katla(eski) && eski) yan[alan] = yeni;
    const a = yazAdimi(t, h, yan);
    if (a) {
      adimlar.push(a);
      kirli.push(refOf(t, h.kayitNo));
    }
  }
  return { adimlar, kirli };
}

const YANSI: Record<string, readonly string[]> = { merci: ["mahkeme"], esas: ["esas"], karsi: ["davaci", "davali"], konu: ["konu"] };

/** One field of a dosya in place; what mirrors it on future hearings follows. */
export function dosyaAlanDuzenle(ctx: Baglam, g: DosyaDuzenleGirdi): KomutSonuc {
  const d = ctx.depo;
  const b = dosyaBul(d, g.dosya);
  if (!b) return reddet("kayit_yok");
  const { kayit, tablo, tur } = b;
  const alan = g.alan === "konu" ? KONU[tur] : g.alan;
  if (DURUM_ALANLARI.includes(g.alan)) return reddet("durum_olaylarla", [g.alan]);
  if (g.alan !== "m" && g.alan !== "buro" && (TURETILMIS.includes(g.alan) || g.alan === "durusmaTarihi")) return reddet("alan_salt_okunur", [g.alan], { alan: g.alan });
  if (g.alan === "durusmaTarihi") return reddet("alan_salt_okunur", [g.alan], { alan: g.alan });
  if (g.alan === "buro") return reddet("buro_dosyasi_farkli", ["buro"]);
  const hedefAlan = g.alan === "m" ? "muvekkilNo" : alan;
  if (g.alan !== "m" && !alanVarMi(tur, hedefAlan)) return reddet("alan_bu_turde_yok", [g.alan]);

  const adimlar: Adim[] = [];
  let kirli: ReturnType<typeof refOf>[] = [];
  const tablolar: Tablo[] = [tablo, d.muvekkil];
  if (g.alan === "m") {
    const yeniNo = String(g.deger).trim();
    if (!yeniNo) return reddet("zorunlu_alan", ["m"]);
    const yeni = muvekkilBul(d, yeniNo);
    if (!yeni) return reddet("kayit_yok", ["m"]);
    const eskiNo = baglantilar(kayit, "muvekkilNo")[0] ?? "";
    if (kayitAnahtari(eskiNo) === kayitAnahtari(yeniNo)) return reddet("degisiklik_yok");
    const eski = muvekkilBul(d, eskiNo);
    const eskiAd = eski ? metin(eski, "ad") : metin(kayit, "muvekkil");
    const a = yazAdimi(tablo, kayit, { muvekkilNo: yeni.kayitNo, muvekkil: metin(yeni, "ad") });
    if (a) adimlar.push(a);
    // counts of the old and the new client: this dosya leaves one and joins the other
    if (eski) {
      const s = sayilar(d, eskiNo);
      const acik = kapaliMi(kayit) ? 0 : 1;
      const y = yazAdimi(d.muvekkil, eski, { derdest: String(s.derdest - acik), toplam: String(s.toplam - 1) });
      if (y) adimlar.push(y);
    }
    const s2 = sayilar(d, yeni.kayitNo);
    const y2 = yazAdimi(d.muvekkil, yeni, { derdest: String(s2.derdest + (kapaliMi(kayit) ? 0 : 1)), toplam: String(s2.toplam + 1) });
    if (y2) adimlar.push(y2);
    const y = durusmaYansilari(ctx, g.dosya, ["davaci", "davali"], eskiAd, metin(yeni, "ad"));
    adimlar.push(...y.adimlar);
    kirli = y.kirli;
    tablolar.push(...(d.durusma ? [d.durusma] : []));
  } else {
    let sonra: string;
    if (PARA_ALANLARI.includes(g.alan)) {
      if (typeof g.deger !== "number") return reddet("para_ondalik", [g.alan]);
      const h = paraHatasi(g.deger);
      if (h) return reddet(h, [g.alan]);
      sonra = paraHucre(g.deger);
    } else {
      sonra = String(g.deger).trim();
      // a value equal to the cell is not a change by the person; any other typed value is written in the one form
      if (sonra !== metin(kayit, hedefAlan)) sonra = yazimDegeri("dosya", g.alan, sonra, ekipUyeleri(d), tur);
      if (["merci", "esas", "karsi", "konu"].includes(g.alan) && g.alan === "merci" && !sonra) return reddet("zorunlu_alan", [g.alan]);
      if (tcVarMi(sonra)) return reddet("tc_kimlik_yasak", [g.alan]);
      if (g.alan === "sorumlu" && !d.ekip.some((e) => katla(e) === katla(sonra))) return reddet("gecersiz_secim", [g.alan]);
      const liste = g.alan === "sifat" && (tur === "dava" || tur === "icra") ? SIFAT_SECENEKLERI[tur] : LISTELER[g.alan];
      if (liste && sonra && !liste.includes(sonra)) return reddet("gecersiz_secim", [g.alan]);
      if (tur === "sorusturma" && g.alan === "cmk" && sonra && !["Evet", "Hayır"].includes(sonra)) return reddet("gecersiz_secim", [g.alan]);
    }
    const eskiHam = metin(kayit, hedefAlan);
    if (eskiHam === sonra) return reddet("degisiklik_yok");
    if (PARA_ALANLARI.includes(g.alan) && kayit.alanlar[hedefAlan]?.deger === g.deger) return reddet("degisiklik_yok");
    const a = yazAdimi(tablo, kayit, { [hedefAlan]: sonra });
    if (!a) return reddet("degisiklik_yok");
    adimlar.push(a);
    const hedefler = YANSI[g.alan];
    if (hedefler) {
      const y = durusmaYansilari(ctx, g.dosya, hedefler, eskiHam, sonra);
      adimlar.push(...y.adimlar);
      kirli = y.kirli;
      tablolar.push(...(d.durusma ? [d.durusma] : []));
    }
  }
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Dosya bilgisi değişti", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli },
    uyarilar: [],
    etkinlik: `Dosya bilgisi değişti · ${g.dosya} · ${g.alan}`,
  };
}

export interface DosyaBilgiGirdi {
  komutId: string;
  dosya: string;
  /** Field → text as typed (money in kuruş as a number). Only the fields given are touched. */
  alanlar: Record<string, string | number>;
}

/**
 * "Düzenle" on a file (plan D2): every changed field in ONE plan, so it is saved, listed and undone as one. Each field
 * is checked and mirrored by the single-field command; a field that did not change is left alone.
 */
export function dosyaBilgiDuzenle(ctx: Baglam, g: DosyaBilgiGirdi): KomutSonuc {
  const adimlar: Adim[] = [];
  const kirli: ReturnType<typeof refOf>[] = [];
  const degisen: string[] = [];
  for (const [alan, deger] of Object.entries(g.alanlar)) {
    // the client is changed by its own button: the counts of two clients move with it
    if (alan === "m") return reddet("alan_salt_okunur", [alan], { alan });
    const s = dosyaAlanDuzenle(ctx, { komutId: g.komutId, dosya: g.dosya, alan, deger });
    if (s.durum === "reddedildi") {
      if (s.kod === "degisiklik_yok") continue;
      return s;
    }
    adimlar.push(...s.plan.adimlar);
    kirli.push(...s.plan.kirli);
    degisen.push(alan);
  }
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Dosya bilgisi değişti", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar, kirli },
    uyarilar: [],
    etkinlik: `Dosya bilgisi değişti · ${g.dosya} · ${degisen.join(", ")}`,
  };
}

export { damga, epostaGecerli, benzerMuvekkil };

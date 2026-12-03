import { kayitAnahtari } from "../../cekirdek/kayit";
import { takvimHucresiIstek, takvimHucresiKimlik, takvimHucresiSecim } from "../../cekirdek/takvimHucresi";
import { DURUM } from "../../sema/durumlar";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { SECILIR_DURUMLAR } from "../dosya/durum";
import { baglantilar, damgala, dosyaBul, ekipUyeleri, metin, refOf, yazAdimi, type Baglam, type Tablo } from "../dosya/depo";
import { katla, reddet, trTarih, type KomutSonuc } from "../ortak";
import { cakisiyor, durusmaBul, durusmalar, gorunumler, gunAdi, sonrakiDurusmaNo, sonucluMu, tarihKontrol, yansiAdimi, type Gorunum, type Hucreler } from "./ortak";
import { girdiYaz } from "../yazim";

const SEKILLER = ["Fiziki", "e-Duruşma"];
const SONUC_TURLERI = ["Ertelendi", "Ara karar", "Karar", "Yapılamadı"];
const LEHE = ["Lehe", "Kısmen", "Aleyhe"];

type Uyari = { kod: "davetli_eposta_yok" | "dosya_durumu_onerisi"; p?: Record<string, string> };

function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], kirli: ReturnType<typeof refOf>[], uyarilar: Uyari[], etkinlik: string): KomutSonuc {
  const d = ctx.depo;
  const tablolar: Tablo[] = [...(d.durusma ? [d.durusma] : []), ...d.biten.map((b) => b.tablo), ...Object.values(d.dosyalar)];
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli }, uyarilar, etkinlik };
}

const dosyaBulucu = (ctx: Baglam) => (n: string) => {
  const b = dosyaBul(ctx.depo, n);
  return b ? { kayit: b.kayit, tablo: b.tablo, tur: b.tur } : null;
};

/** The mirror step for the dosyas a command touched, from the hearings as they will stand after it. */
function yansilar(ctx: Baglam, dosyalar: readonly string[], sonra: readonly Gorunum[]): Adim[] {
  const adimlar: Adim[] = [];
  for (const n of new Set(dosyalar.map(kayitAnahtari))) {
    const a = yansiAdimi(ctx, n, sonra, dosyaBulucu(ctx));
    if (a) adimlar.push(a);
  }
  return adimlar;
}

/** The team short name as the list spells it, `null` when it is not on the list. */
const ekipAdi = (ctx: Baglam, k: string): string | null => Object.keys(ctx.depo.ekipEposta).find((x) => katla(x) === katla(k)) ?? null;

function davetliUyarilari(ctx: Baglam, adlar: readonly string[]): Uyari[] {
  return adlar.filter((a) => !Object.keys(ctx.depo.ekipEposta).some((k) => katla(k) === katla(a))).map((ad) => ({ kod: "davetli_eposta_yok" as const, p: { ad } }));
}

export interface DurusmaEkleGirdi {
  komutId: string;
  dosya: string;
  tarih: string;
  saat?: string;
  yer?: string;
  davaci?: string;
  davali?: string;
  konu?: string;
  ofis?: string;
  katilan?: string[];
  sekil?: string;
  not?: string;
  onceki?: string;
  takvimKimligi?: string;
  /** The calendar choice: `ekle`, `ekle|AB,GCB` (extra invited teammates) or `yok`; absent keeps the default (an entry is made). */
  takvim?: string;
  kuskuOnay?: boolean;
  /** Set by the typed form: a day before today is asked about like any other unusual one. */
  gecmisSor?: boolean;
}

/** The cells of a new hearing: what was typed, else what the dosya says (K-095 mirrors keep them in step later). */
function yeniDegerler(ctx: Baglam, g: DurusmaEkleGirdi, no: string): Hucreler | KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("dosya_yok");
  const m = metin(b.kayit, "muvekkil");
  const karsi = metin(b.kayit, "karsi");
  const davali = /DAVALI/.test(metin(b.kayit, "sifat").toLocaleUpperCase("tr")) ? m : karsi;
  const davaci = davali === m ? karsi : m;
  const v: Hucreler = {
    kayit: no,
    tarih: trTarih(g.tarih),
    gun: gunAdi(g.tarih),
    mahkeme: g.yer ?? metin(b.kayit, "merci"),
    esas: metin(b.kayit, "esas"),
    davaci: g.davaci ?? davaci,
    davali: g.davali ?? davali,
    konu: g.konu ?? (metin(b.kayit, "konu") || metin(b.kayit, "kayit")),
    ofis: g.ofis ?? metin(b.kayit, "buro"),
    katilan: g.katilan?.join(", ") ?? (metin(b.kayit, "sorumlu") || ctx.kim),
    dosya: b.kayit.kayitNo,
    kaynak: "uygulama",
  };
  if (g.saat) v.saat = g.saat;
  if (g.sekil) v.sekil = g.sekil;
  if (g.not) v.not = g.not;
  if (g.onceki) v.onceki = g.onceki;
  if (g.takvimKimligi) v.takvim = g.takvimKimligi;
  else if (g.takvim) v.takvim = takvimHucresiIstek("", g.takvim, (k) => ekipAdi(ctx, k));
  return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ""));
}

/** Every hearing is added to the one hearing tab, whatever its date: the date alone says whether it is past. */
const durusmaTablosu = (ctx: Baglam): Tablo | KomutSonuc => ctx.depo.durusma ?? reddet("sekme_yok", undefined, { sekme: TUR.durusma });

const sonucMu = (x: Tablo | KomutSonuc): x is KomutSonuc => "durum" in x;

export function durusmaEkle(ctx: Baglam, girilen: DurusmaEkleGirdi): KomutSonuc {
  const d = ctx.depo;
  // what was typed is stored in the one written form (docs/VERITABANI.md §8.2b); what the dosya gives is stored as the dosya has it
  const g = girdiYaz(girdiYaz(girilen, "durusma", { davaci: "davaci", davali: "davali", yer: "mahkeme", konu: "konu", not: "not" }, ekipUyeleri(d)), "gorev", { katilan: "sorumlu" }, ekipUyeleri(d));
  const b = dosyaBul(d, g.dosya);
  if (!b) return reddet("dosya_yok");
  if (b.tur === "arabuluculuk") return reddet("arabuluculuk_durusmasi_olmaz");
  const t = tarihKontrol(g.tarih, g.saat, g.kuskuOnay, ctx.bugun, g.gecmisSor && g.tarih < ctx.bugun ? ["tarih geçmişte"] : []);
  if (t) return t;
  if (cakisiyor(d, g.dosya, g.tarih, g.saat ?? "")) return reddet("durusma_cakisiyor", undefined, { kayitNo: durusmalar(d).find((x) => x.tarih === g.tarih && x.saat === (g.saat ?? ""))?.kayit.kayitNo ?? "" });
  if (g.sekil !== undefined && !SEKILLER.includes(g.sekil)) return reddet("sekil_gecersiz", ["sekil"]);
  if (g.onceki !== undefined && !durusmaBul(d, g.onceki)) return reddet("onceki_durusma_yok", ["onceki"]);
  const hedef = durusmaTablosu(ctx);
  if (sonucMu(hedef)) return hedef;
  const no = sonrakiDurusmaNo(d);
  const degerler = yeniDegerler(ctx, g, no);
  if ("durum" in degerler) return degerler as KomutSonuc;
  const sonra: Gorunum[] = [...gorunumler(d), { kayitNo: no, dosya: b.kayit.kayitNo, tarih: g.tarih, saat: g.saat ?? "", sonuclu: false }];
  const adimlar: Adim[] = [{ tur: "ekle", sekme: { dosya: hedef.dosya, sekmeId: hedef.sekmeId }, kayitNo: no as never, degerler }, ...yansilar(ctx, [g.dosya], sonra)];
  const gecmis = g.tarih < ctx.bugun;
  return plan(ctx, g.komutId, "Duruşma eklendi", adimlar, gecmis ? [] : [refOf(hedef, no)], davetliUyarilari(ctx, g.katilan ?? []), `Duruşma eklendi · ${no} · ${g.dosya}`);
}

export interface DurusmaTasiGirdi {
  komutId: string;
  kayitNo: string;
  tarih?: string;
  saat?: string;
  kuskuOnay?: boolean;
}

export function durusmaTasi(ctx: Baglam, g: DurusmaTasiGirdi): KomutSonuc {
  const d = ctx.depo;
  const h = durusmaBul(d, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  // the example row of T4 (a past hearing that also has a result) says the day rule is the first answer
  if (h.tarih <= ctx.bugun) return reddet("gecmis_durusma_tasinamaz");
  if (sonucluMu(h.kayit)) return reddet("sonuc_girilmis");
  const tarih = g.tarih ?? h.tarih;
  const saat = g.saat ?? h.saat;
  if (tarih === h.tarih && saat === h.saat) return reddet("degisiklik_yok");
  // a day before today is nearly always a mistyped one (the year): the hearing would drop off every upcoming list
  const t = tarihKontrol(tarih, saat, g.kuskuOnay, ctx.bugun, tarih < ctx.bugun ? ["yeni gün bugünden önce, duruşma geçmişe taşınıyor"] : []);
  if (t) return t;
  const dosya = baglantilar(h.kayit, "dosya")[0] ?? "";
  if (cakisiyor(d, dosya, tarih, saat, h.kayit.kayitNo)) return reddet("durusma_cakisiyor");
  const hucreler: Record<string, string> = {};
  if (tarih !== h.tarih) hucreler.tarih = trTarih(tarih);
  if (saat !== h.saat) hucreler.saat = saat;
  if (metin(h.kayit, "gun") !== "" && gunAdi(tarih) !== metin(h.kayit, "gun")) hucreler.gun = gunAdi(tarih);
  const sonra = gorunumler(d).map((x) => (kayitAnahtari(x.kayitNo) === kayitAnahtari(g.kayitNo) ? { ...x, tarih, saat } : x));
  const adimlar: Adim[] = [];
  const yaz = yazAdimi(h.tablo, h.kayit, hucreler);
  if (yaz) adimlar.push(yaz);
  adimlar.push(...yansilar(ctx, [dosya], sonra));
  return plan(ctx, g.komutId, "Duruşma taşındı", adimlar, [refOf(h.tablo, h.kayit.kayitNo)], [], `Duruşma taşındı · ${h.kayit.kayitNo}`);
}

export interface DurusmaAlanGirdi {
  komutId: string;
  kayitNo: string;
  alanlar: Record<string, string | string[] | undefined>;
}

const ALAN_HARITA: Record<string, string> = { takvim: "takvim", yer: "mahkeme", dosyaNo: "esas", davaci: "davaci", davali: "davali", konu: "konu", ofis: "ofis", katilan: "katilan", sekil: "sekil", not: "not" };
const YASAK_ALAN = ["tarih", "saat", "sonuc", "sonucTuru", "lehe", "takvimKimligi"];
/** These shape the Calendar event (place, guests, title), so the row is marked for the reconciler. */
const ETKINLIGI_DEGISTIREN = ["mahkeme", "katilan", "sekil", "takvim"];

export function durusmaAlanDuzenle(ctx: Baglam, g: DurusmaAlanGirdi): KomutSonuc {
  const h = durusmaBul(ctx.depo, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  const yasak = Object.keys(g.alanlar).filter((a) => YASAK_ALAN.includes(a));
  const mevcut = { yer: metin(h.kayit, "mahkeme"), dosyaNo: metin(h.kayit, "esas"), davaci: metin(h.kayit, "davaci"), davali: metin(h.kayit, "davali"), konu: metin(h.kayit, "konu"), not: metin(h.kayit, "not") };
  const alanlar = girdiYaz(girdiYaz(g.alanlar, "durusma", { yer: "mahkeme", dosyaNo: "esas", davaci: "davaci", davali: "davali", konu: "konu", not: "not" }, ekipUyeleri(ctx.depo), undefined, mevcut), "gorev", { katilan: "sorumlu" }, ekipUyeleri(ctx.depo), undefined, { katilan: metin(h.kayit, "katilan") });
  if (yasak.length) return reddet("alan_duzenlenemez", yasak);
  const hucreler: Record<string, string> = {};
  let katilanlar: string[] = [];
  for (const [a, v] of Object.entries(alanlar)) {
    const alan = ALAN_HARITA[a];
    if (!alan || v === undefined) continue;
    const metinDeger = Array.isArray(v) ? v.join(", ") : v;
    if (a === "sekil" && !SEKILLER.includes(metinDeger)) return reddet("sekil_gecersiz", ["sekil"]);
    if (a === "katilan") katilanlar = Array.isArray(v) ? v : [v];
    hucreler[alan] = a === "takvim" ? takvimHucresiIstek(metin(h.kayit, "takvim"), metinDeger, (k) => ekipAdi(ctx, k)) : metinDeger;
  }
  const yaz = yazAdimi(h.tablo, h.kayit, hucreler);
  if (!yaz) return reddet("degisiklik_yok");
  const etkinlik = yaz.tur === "yaz" && yaz.hucreler.some((x) => ETKINLIGI_DEGISTIREN.includes(x.alan));
  return plan(ctx, g.komutId, "Duruşma bilgisi değişti", [yaz], etkinlik ? [refOf(h.tablo, h.kayit.kayitNo)] : [], davetliUyarilari(ctx, katilanlar), `Duruşma bilgisi değişti · ${h.kayit.kayitNo}`);
}

export interface DurusmaIptalGirdi {
  komutId: string;
  kayitNo: string;
  neden: string;
}

/** A real cancel: the row goes to SİLİNENLER with the reason (K-150). */
export function durusmaIptal(ctx: Baglam, g: DurusmaIptalGirdi): KomutSonuc {
  const d = ctx.depo;
  const h = durusmaBul(d, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  const neden = g.neden.trim();
  if (!neden) return reddet("iptal_nedeni_bos", ["neden"]);
  if (sonucluMu(h.kayit)) return reddet("sonuc_girilmis");
  const dosya = baglantilar(h.kayit, "dosya")[0] ?? "";
  const sonra = gorunumler(d).filter((x) => kayitAnahtari(x.kayitNo) !== kayitAnahtari(g.kayitNo));
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(h.tablo, h.kayit.kayitNo), mod: "silinenler", neden: `İptal — ${neden}` }, ...yansilar(ctx, [dosya], sonra)];
  return plan(ctx, g.komutId, "Duruşma iptal edildi", adimlar, [refOf(h.tablo, h.kayit.kayitNo)], [], `Duruşma iptal edildi · ${h.kayit.kayitNo} · ${neden}`);
}

export interface TakvimKimligiGirdi {
  komutId: string;
  kayitNo: string;
  takvimKimligi: string;
}

/** Written by the reconciler after it made an event; it never marks the row dirty again (no loop). */
export function durusmaTakvimKimligiYaz(ctx: Baglam, g: TakvimKimligiGirdi): KomutSonuc {
  const h = durusmaBul(ctx.depo, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  if (!g.takvimKimligi.trim()) return reddet("takvim_kimligi_bos");
  // the invited names after `|` stay
  const yaz = yazAdimi(h.tablo, h.kayit, { takvim: takvimHucresiKimlik(metin(h.kayit, "takvim"), g.takvimKimligi.trim()) });
  if (!yaz) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Takvim kimliği yazıldı", [yaz], [], [], `Takvim kimliği yazıldı · ${h.kayit.kayitNo}`);
}

export interface TakvimSecimiGirdi {
  komutId: string;
  kayitNo: string;
  durum: "ekle" | "yok";
  kisiler?: string[];
}

/** The "Takvime ekle / Takvimden çıkar" choice of a hearing: only the cell changes, the row is marked dirty. */
export function durusmaTakvimSecimiYaz(ctx: Baglam, g: TakvimSecimiGirdi): KomutSonuc {
  const h = durusmaBul(ctx.depo, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  const kisiler = (g.kisiler ?? []).flatMap((k) => {
    const a = ekipAdi(ctx, k);
    return a ? [a] : [];
  });
  const yaz = yazAdimi(h.tablo, h.kayit, { takvim: takvimHucresiSecim(metin(h.kayit, "takvim"), g.durum, kisiler) });
  if (!yaz) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Takvim tercihi değişti", [yaz], [refOf(h.tablo, h.kayit.kayitNo)], [], `Takvim tercihi değişti · ${h.kayit.kayitNo}`);
}

export interface SonucGirdi {
  komutId: string;
  kayitNo: string;
  tur: string;
  ozet: string;
  leheAleyhe?: string;
  sonrakiTarih?: string;
  sonrakiSaat?: string;
  /** How the next hearing is held; the old one's way when not said. */
  sonrakiSekil?: string;
  kuskuOnay?: boolean;
  durumOnay?: boolean;
}

/** What happened at a hearing, in one plan: the result on its own row, the next hearing, the dosya's status when the lawyer says so. */
export function durusmaSonucGir(ctx: Baglam, g: SonucGirdi): KomutSonuc {
  const d = ctx.depo;
  const h = durusmaBul(d, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  if (sonucluMu(h.kayit)) return reddet("sonuc_girilmis");
  if (!SONUC_TURLERI.includes(g.tur)) return reddet("sonuc_turu_gecersiz", ["tur"]);
  const ozet = g.ozet.trim();
  if (!ozet) return reddet("ozet_bos", ["ozet"]);
  if (g.leheAleyhe !== undefined) {
    if (g.tur !== "Karar") return reddet("lehe_yalniz_karar", ["leheAleyhe"]);
    if (!LEHE.includes(g.leheAleyhe)) return reddet("lehe_gecersiz", ["leheAleyhe"]);
  }
  const dosya = baglantilar(h.kayit, "dosya")[0] ?? "";
  let hedefSaat = "";
  if (g.sonrakiTarih !== undefined) {
    if (g.sonrakiTarih < h.tarih) return reddet("sonraki_tarih_once", ["sonrakiTarih"]);
    hedefSaat = g.sonrakiSaat ?? h.saat;
    const t = tarihKontrol(g.sonrakiTarih, hedefSaat, g.kuskuOnay, ctx.bugun);
    if (t) return t;
    if (cakisiyor(d, dosya, g.sonrakiTarih, hedefSaat)) return reddet("durusma_cakisiyor");
  }
  const sonucHucreler: Record<string, string> = { sonucTur: g.tur, sonuc: `${g.tur} — ${ozet}`, ...(g.leheAleyhe ? { lehe: g.leheAleyhe } : {}) };
  const adimlar: Adim[] = [];
  const uyarilar: Uyari[] = [];
  const kirli = [refOf(h.tablo, h.kayit.kayitNo)];
  // the row stays where it stands (an older one may stand in a BİTEN tab)
  const y = yazAdimi(h.tablo, h.kayit, sonucHucreler);
  if (y) adimlar.push(y);
  let sonra: Gorunum[] = gorunumler(d).map((x) => (kayitAnahtari(x.kayitNo) === kayitAnahtari(g.kayitNo) ? { ...x, sonuclu: true } : x));
  if (g.sonrakiTarih !== undefined) {
    const hedef = durusmaTablosu(ctx);
    if (sonucMu(hedef)) return hedef;
    const no = sonrakiDurusmaNo(d);
    const degerler: Hucreler = { kayit: no, tarih: trTarih(g.sonrakiTarih), gun: gunAdi(g.sonrakiTarih), dosya, onceki: h.kayit.kayitNo, kaynak: "uygulama" };
    if (hedefSaat) degerler.saat = hedefSaat;
    for (const a of ["mahkeme", "esas", "davaci", "davali", "konu", "ofis", "katilan", "sekil"]) if (metin(h.kayit, a) !== "") degerler[a] = metin(h.kayit, a);
    if (g.sonrakiSekil) degerler.sekil = g.sonrakiSekil;
    adimlar.push({ tur: "ekle", sekme: { dosya: hedef.dosya, sekmeId: hedef.sekmeId }, kayitNo: no as never, degerler });
    kirli.push(refOf(hedef, no));
    sonra = [...sonra, { kayitNo: no, dosya, tarih: g.sonrakiTarih, saat: hedefSaat, sonuclu: false }];
  }
  const b = dosyaBul(d, dosya);
  // R-39: only a kind of file that can be "Karara çıktı" is offered or given that status (a soruşturma or an arabuluculuk is not)
  if (g.tur === "Karar" && b && metin(b.kayit, "durum") !== DURUM.karar && SECILIR_DURUMLAR[b.tur].includes(DURUM.karar)) {
    if (g.durumOnay) {
      const y = yazAdimi(b.tablo, b.kayit, { durum: DURUM.karar });
      if (y) adimlar.push(y);
    } else uyarilar.push({ kod: "dosya_durumu_onerisi" });
  }
  adimlar.push(...yansilar(ctx, [dosya], sonra));
  return plan(ctx, g.komutId, "Duruşma sonucu girildi", adimlar, kirli, uyarilar, `Duruşma sonucu girildi · ${h.kayit.kayitNo} · ${g.tur}`);
}

/**
 * "Dosyaya bağla" (plan D9): ties a hearing to its file, or moves it to the right one. Cells the hearing does not have
 * are taken from the file; what was typed on the hearing stays. Both files' next-hearing day follows.
 */
export function durusmaDosyaBagla(ctx: Baglam, g: { komutId: string; kayitNo: string; dosya: string }): KomutSonuc {
  const d = ctx.depo;
  const h = durusmaBul(d, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  const b = dosyaBul(d, g.dosya);
  if (!b) return reddet("dosya_yok");
  const eski = baglantilar(h.kayit, "dosya")[0] ?? "";
  if (kayitAnahtari(eski) === kayitAnahtari(g.dosya)) return reddet("degisiklik_yok");
  const taslak = yeniDegerler(ctx, { komutId: g.komutId, dosya: g.dosya, tarih: h.tarih }, h.kayit.kayitNo);
  if ("durum" in taslak) return taslak as KomutSonuc;
  const hucreler: Hucreler = { dosya: b.kayit.kayitNo };
  for (const a of ["mahkeme", "esas", "davaci", "davali", "konu", "ofis", "katilan"]) {
    const yeni = (taslak as Hucreler)[a];
    if (yeni && metin(h.kayit, a) === "") hucreler[a] = yeni;
  }
  const y = yazAdimi(h.tablo, h.kayit, hucreler as Record<string, string>);
  if (!y) return reddet("degisiklik_yok");
  const sonra: Gorunum[] = gorunumler(d).map((x) => (kayitAnahtari(x.kayitNo) === kayitAnahtari(g.kayitNo) ? { ...x, dosya: b.kayit.kayitNo } : x));
  return plan(ctx, g.komutId, "Duruşma dosyaya bağlandı", [y, ...yansilar(ctx, [eski, b.kayit.kayitNo].filter(Boolean), sonra)], [refOf(h.tablo, h.kayit.kayitNo)], [], `Duruşma dosyaya bağlandı · ${h.kayit.kayitNo} · ${g.dosya}`);
}

/** "Sonucu düzelt" (plan D10): the words and kind of an entered result. The next hearing and the file are not touched. */
export function durusmaSonucDuzelt(ctx: Baglam, g: { komutId: string; kayitNo: string; tur: string; ozet: string; leheAleyhe?: string }): KomutSonuc {
  const h = durusmaBul(ctx.depo, g.kayitNo);
  if (!h) return reddet("durusma_yok");
  if (!sonucluMu(h.kayit)) return reddet("degisiklik_yok");
  if (!SONUC_TURLERI.includes(g.tur)) return reddet("sonuc_turu_gecersiz", ["tur"]);
  const ozet = g.ozet.trim();
  if (!ozet) return reddet("ozet_bos", ["ozet"]);
  if (g.leheAleyhe && g.tur !== "Karar") return reddet("lehe_yalniz_karar", ["leheAleyhe"]);
  if (g.leheAleyhe && !LEHE.includes(g.leheAleyhe)) return reddet("lehe_gecersiz", ["leheAleyhe"]);
  const y = yazAdimi(h.tablo, h.kayit, { sonucTur: g.tur, sonuc: `${g.tur} — ${ozet}`, lehe: g.tur === "Karar" ? (g.leheAleyhe ?? metin(h.kayit, "lehe")) : "" });
  if (!y) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Duruşma sonucu düzeltildi", [y], [refOf(h.tablo, h.kayit.kayitNo)], [], `Duruşma sonucu düzeltildi · ${h.kayit.kayitNo} · ${g.tur}`);
}

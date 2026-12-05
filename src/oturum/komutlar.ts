import { kayitAnahtari } from "../cekirdek/kayit";
import type { Red, Sonuc } from "../cekirdek/yanit";
import { red, tamam } from "../cekirdek/yanit";
import { bildirimGerekmiyor, dosyaAsamaSec, dosyaBuroTasi, dosyaDurumIlerlet, dosyaDurumSec, dosyaKapat, dosyaYenidenAc } from "../alan/dosya/durum";
import { DOSYA_TURLERI, type DosyaDeposu, type DosyaTuru, type PasifKayit, type Referans, type Tablo } from "../alan/dosya/depo";
import { referansCikar } from "../alan/dosya/referans";
import { dosyaAc, dosyaAlanDuzenle, dosyaBilgiDuzenle } from "../alan/dosya/komut";
import { dosyaSil, kayitGeriGetir, kayitGeriYukle, muvekkilSil } from "../alan/dosya/sil";
import { topluDosyaDegistir } from "../alan/dosya/toplu";
import { dosyaTuruDegistir } from "../alan/dosya/tur";
import { emsalCikar, emsalEkle, hataKaydet, ozetKaydet, yazismaKaydet } from "../alan/kayit/kayitlar";
import { kayitMuvekkileBagla } from "../alan/eslesmemis/komut";
import { anlasmaKaydet, anlasmaGeriGetir, anlasmaSil, tahsilatDuzenle, tahsilatKaydet, tahsilatSil, taksitDegistir } from "../alan/gelir/komut";
import { avukataOdendi, makbuzdanMasraf, masrafDuzenle, masrafEkle, masrafIncelendi, masrafSil, masrafSilmeyiKaldir } from "../alan/masraf/komut";
import { canliMasrafDefteriMi, programDefteriMi } from "../sema/masraf";
import { belgeAlanDuzenle, belgeGonderildi, belgeKaydet, belgeSil } from "../alan/belge/komut";
import { resmiTabloGuncelIsaretle, resmiTabloSatirDuzelt, resmiOneriTopluOnayla, resmiTabloSatirEkle, resmiTabloTopluYaz } from "../alan/hukuk/tablolar";
import { ofisOnayTopluYaz } from "../alan/hesap/ofisOnayToplu";
import { avukatOnayiTopluYaz } from "../alan/hukuk/onaylar";
import { ayarYaz, buroProfiliKaydet, disaAktarildi, driveYeriDegistir, ekipDuzenle, ekipEkle, ekipFoto, ekipPasifYap, ofisTalimatiKaydet, sorumluDegistir, buroDegistir, topluIceAktarildi, uslupOrnegiEkle } from "../alan/ayar/komut";
import { dosyalariBirlestir } from "../alan/dosya/birlestirKomut";
import { muvekkilleriBirlestir } from "../alan/muvekkil/birlestirKomut";
import { durusmaAlanDuzenle, durusmaDosyaBagla, durusmaEkle, durusmaSonucDuzelt, durusmaIptal, durusmaSonucGir, durusmaTakvimKimligiYaz, durusmaTakvimSecimiYaz, durusmaTasi } from "../alan/durusma/komut";
import { farkliKisiler, muvekkilAdayYap, muvekkilAktifYap, muvekkilAlanDuzenle, muvekkilEkle, muvekkilKlasorBagla, muvekkilPasifYap } from "../alan/muvekkil/komut";
import type { Baglam } from "../alan/dosya/depo";
import type { KomutSonuc } from "../alan/ortak";
import { MASRAF_YARDIMCI, TUR, turTanimiAl } from "../sema/tur";
import { sureBelirle, sureGeriAc, sureIptal, sureTakvimKimligiYaz, sureTakvimSecimiYaz, sureTamamla, tebligatKaydet, type SureBelirleGirdi, type SureIptalGirdi, type SureTamamlaGirdi, type TebligatGirdi } from "../alan/sure/komut";
import type { Reddet } from "../cekirdek/sure";
import type { SureDeposu } from "../alan/sure/depo";
import type { SurePlan } from "../alan/sure/plan";
import { gorevleriDuzenle } from "../alan/kayit/gorevTemizle";
import { gorevDuzenle, gorevEkle, gorevGeriAl, gorevSil, gorevTamamla, toplantiEkle } from "../alan/kayit/gorev";
import { borcluOdemesiEkle, borcluOdemesiKaldir } from "../alan/kayit/borcluOdemesi";
import { notDuzenle, notEkle, notKaldir } from "../alan/kayit/not";
import { gorevTakvimKimligiYaz, gorevTakvimSecimiYaz } from "../alan/kayit/takvimKomut";
import type { KayitDeposu, PlanSonuc } from "../alan/kayit/tipler";
import { alanlaraCevir } from "./baslikCevir";
import { yazimDuzelt } from "./yazimKomut";
import { kayitDeposuKur } from "./kayitDepo";
import { sureDeposuKur } from "./sureDepo";
import { uyapEvrakIsle, type UyapIsleGirdi } from "./uyapKomut";
import { emekliNumaralar } from "../veri/oku";
import type { DosyaIcerik, Magaza, TabloIcerik } from "./baglan";

/**
 * Commands as data: each takes the store and one input and answers a plan or a refusal. The session looks them up by
 * name, so a screen, a chat and a test all reach the same planner (docs/MIMARI.md §4).
 */
export const KOMUTLAR = {
  dosyaAc,
  dosyaAlanDuzenle,
  dosyaBilgiDuzenle,
  dosyaDurumIlerlet,
  dosyaDurumSec,
  dosyaAsamaSec,
  dosyaKapat,
  dosyaYenidenAc,
  dosyaBuroTasi,
  bildirimGerekmiyor,
  muvekkilEkle,
  muvekkilAlanDuzenle,
  muvekkilPasifYap,
  muvekkilKlasorBagla,
  muvekkilAktifYap,
  muvekkilAdayYap,
  farkliKisiler,
  dosyaSil,
  muvekkilSil,
  kayitGeriGetir,
  kayitGeriYukle,
  muvekkilleriBirlestir,
  dosyalariBirlestir,
  durusmaEkle,
  durusmaTasi,
  durusmaAlanDuzenle,
  durusmaSonucGir,
  durusmaSonucDuzelt,
  durusmaDosyaBagla,
  durusmaIptal,
  durusmaTakvimKimligiYaz,
  durusmaTakvimSecimiYaz,
  yazismaKaydet,
  ozetKaydet,
  emsalEkle,
  emsalCikar,
  ayarYaz,
  ekipEkle,
  ekipDuzenle,
  ekipFoto,
  ekipPasifYap,
  sorumluDegistir,
  buroDegistir,
  topluDosyaDegistir,
  dosyaTuruDegistir,
  buroProfiliKaydet,
  disaAktarildi,
  topluIceAktarildi,
  driveYeriDegistir,
  ofisTalimatiKaydet,
  uslupOrnegiEkle,
  resmiTabloSatirEkle,
  resmiTabloSatirDuzelt,
  resmiTabloGuncelIsaretle,
  belgeKaydet,
  belgeGonderildi,
  belgeAlanDuzenle,
  belgeSil,
  masrafEkle,
  masrafDuzenle,
  masrafSil,
  masrafSilmeyiKaldir,
  avukataOdendi,
  masrafIncelendi,
  makbuzdanMasraf,
  tahsilatKaydet,
  tahsilatDuzenle,
  kayitMuvekkileBagla,
  tahsilatSil,
  anlasmaKaydet,
  taksitDegistir,
  anlasmaSil,
  anlasmaGeriGetir,
  hataKaydet,
  // release 2.20, lane K-a (20-K-10, 20-K-13): the bulk commands, in one block
  resmiTabloTopluYaz,
  resmiOneriTopluOnayla,
  ofisOnayTopluYaz,
  avukatOnayiTopluYaz,
} as const;

type MagazaliKomut<G> = (ctx: Baglam, m: Magaza, g: G & { komutId: string }) => KomutSonuc;

/**
 * The commands of the slices that keep their own store (süre, tebligat): the store is built from the files the session
 * holds, the plan comes back keyed by headings and is turned into the schema's fields before it runs.
 */
function magazali<G>(f: (depo: SureDeposu, g: G, simdi: Date, kim: string) => SurePlan | Reddet): MagazaliKomut<G> {
  return (ctx, m, g) => {
    const depo = sureDeposuKur(m, ctx.depo.cihazEki);
    if (!depo.ok) return { durum: "reddedildi", kod: depo.kod, ...(depo.p ? { p: depo.p } : {}) };
    const s = f(depo.deger, g, ctx.simdi, ctx.kim);
    if (!("adimlar" in s)) return { durum: "reddedildi", kod: s.kod, ...(s.alanlar ? { alanlar: s.alanlar } : {}), ...(s.p ? { p: s.p } : {}) };
    const p = alanlaraCevir({ ...s, komutId: g.komutId }, m);
    if ("kod" in p) return { durum: "reddedildi", kod: p.kod, ...(p.p ? { p: p.p } : {}) };
    const no = p.adimlar.map((x) => (x.tur === "ekle" ? x.kayitNo : x.tur === "yaz" ? x.ref.kayitNo : "")).find(Boolean) ?? "";
    return { durum: "plan", plan: p, uyarilar: s.uyarilar.map((kod) => ({ kod })), etkinlik: `${olayAdi(s.ad)} · ${no}` };
  };
}

/** What a görev, toplantı, not or süre command did, in the words the activity list and the "Kaydedildi" notice show. A name not listed is shown as it is. */
const OLAY_ADI: Record<string, string> = {
  gorevEkle: "Görev eklendi", gorevDuzenle: "Görev düzeltildi", gorevTamamla: "Görev tamamlandı", gorevGeriAl: "Görev yeniden açıldı", gorevSil: "Görev kaldırıldı", gorevleriDuzenle: "Görevler düzenlendi",
  toplantiEkle: "Toplantı eklendi", notEkle: "Not eklendi", notDuzenle: "Not düzeltildi", notKaldir: "Not kaldırıldı", borcluOdemesiEkle: "Borçlu ödemesi eklendi", borcluOdemesiKaldir: "Borçlu ödemesi kaldırıldı",
  gorevTakvimSecimiYaz: "Takvim tercihi değişti", sureTakvimSecimiYaz: "Takvim tercihi değişti", takvimSecimiYaz: "Takvim tercihi değişti",
  gorevTakvimKimligiYaz: "Takvim kimliği yazıldı", sureTakvimKimligiYaz: "Takvim kimliği yazıldı",
  sureGeriAc: "Süre yeniden açıldı", yazimDuzelt: "Yazım düzeltildi", muvekkilleriBirlestir: "Müvekkiller birleştirildi", dosyalariBirlestir: "Dosyalar birleştirildi", kayitMuvekkileBagla: "Müvekkile bağlandı", sureBelirle: "Süre belirlendi", sureTamamla: "Süre tamamlandı", sureIptal: "Süre iptal edildi", tebligatKaydet: "Tebligat kaydedildi", uyapEvrakIsle: "UYAP evrakı işlendi", sureKuraliOnayla: "Süre kuralı onaylandı",
};
export const olayAdi = (ad: string): string => OLAY_ADI[ad] ?? ad;

/** The same for the görev, toplantı and not planners, which answer a `PlanSonuc` and read a `KayitDeposu`. */
function kayitMagazali<G>(f: (depo: KayitDeposu, g: G, simdi: Date, kim: string) => PlanSonuc): MagazaliKomut<G> {
  return (ctx, m, g) => {
    const depo = kayitDeposuKur(m, ctx.kim, ctx.depo.cihazEki);
    if (!depo.ok) return { durum: "reddedildi", kod: depo.kod, ...(depo.p ? { p: depo.p } : {}) };
    const s = f(depo.deger, g, ctx.simdi, ctx.kim);
    if (s.durum === "reddedildi") return { durum: "reddedildi", kod: s.kod, ...(s.alanlar ? { alanlar: s.alanlar } : {}), ...(s.p ? { p: s.p } : {}) };
    const p = alanlaraCevir({ ...s.plan, komutId: g.komutId }, m);
    if ("kod" in p) return { durum: "reddedildi", kod: p.kod, ...(p.p ? { p: p.p } : {}) };
    const no = p.adimlar.map((x) => (x.tur === "ekle" ? x.kayitNo : x.tur === "yaz" || x.tur === "sil" ? x.ref.kayitNo : "")).find(Boolean) ?? "";
    return { durum: "plan", plan: p, uyarilar: [], etkinlik: `${olayAdi(s.plan.ad)} · ${no}` };
  };
}

const gorevTakvimSecimi = kayitMagazali<Parameters<typeof gorevTakvimSecimiYaz>[1]>(gorevTakvimSecimiYaz);
const sureTakvimSecimi = magazali<Parameters<typeof sureTakvimSecimiYaz>[1] & { komutId?: string }>(sureTakvimSecimiYaz);

/** The one "Takvime ekle / Takvimden çıkar" command: the kind says which record's cell it writes. */
export interface TakvimSecimiGirdi {
  komutId: string;
  tur: "durusma" | "toplanti" | "gorev" | "sure";
  kayitNo: string;
  durum: "ekle" | "yok";
  kisiler?: string[];
}
const takvimSecimi: MagazaliKomut<TakvimSecimiGirdi> = (ctx, m, g) => {
  const { komutId, kayitNo, durum } = g;
  const kisiler = g.kisiler ?? [];
  if (g.tur === "durusma") return durusmaTakvimSecimiYaz(ctx, { komutId, kayitNo, durum, kisiler });
  if (g.tur === "sure") return sureTakvimSecimi(ctx, m, { komutId, kayitNo, durum, kisiler });
  return gorevTakvimSecimi(ctx, m, { komutId, gorev: kayitNo, durum, kisiler });
};

export const MAGAZALI = {
  takvimSecimiYaz: takvimSecimi,
  yazimDuzelt,
  gorevTakvimSecimiYaz: gorevTakvimSecimi,
  gorevTakvimKimligiYaz: kayitMagazali<Parameters<typeof gorevTakvimKimligiYaz>[1]>(gorevTakvimKimligiYaz),
  sureTakvimSecimiYaz: sureTakvimSecimi,
  sureTakvimKimligiYaz: magazali<Parameters<typeof sureTakvimKimligiYaz>[1]>(sureTakvimKimligiYaz),
  gorevEkle: kayitMagazali<Parameters<typeof gorevEkle>[1]>(gorevEkle),
  gorevDuzenle: kayitMagazali<Parameters<typeof gorevDuzenle>[1]>(gorevDuzenle),
  gorevTamamla: kayitMagazali<Parameters<typeof gorevTamamla>[1]>(gorevTamamla),
  gorevleriDuzenle: kayitMagazali<Parameters<typeof gorevleriDuzenle>[1]>(gorevleriDuzenle),
  gorevGeriAl: kayitMagazali<Parameters<typeof gorevGeriAl>[1]>(gorevGeriAl),
  gorevSil: kayitMagazali<Parameters<typeof gorevSil>[1]>(gorevSil),
  toplantiEkle: kayitMagazali<Parameters<typeof toplantiEkle>[1]>(toplantiEkle),
  notEkle: kayitMagazali<Parameters<typeof notEkle>[1]>(notEkle),
  notDuzenle: kayitMagazali<Parameters<typeof notDuzenle>[1]>(notDuzenle),
  notKaldir: kayitMagazali<Parameters<typeof notKaldir>[1]>(notKaldir),
  // 20-K-12 (debtor payments on an icra file): one block
  borcluOdemesiEkle: kayitMagazali<Parameters<typeof borcluOdemesiEkle>[1]>(borcluOdemesiEkle),
  borcluOdemesiKaldir: kayitMagazali<Parameters<typeof borcluOdemesiKaldir>[1]>(borcluOdemesiKaldir),
  sureBelirle: magazali<SureBelirleGirdi>(sureBelirle),
  sureTamamla: magazali<SureTamamlaGirdi>(sureTamamla),
  sureGeriAc: magazali<Parameters<typeof sureGeriAc>[1]>(sureGeriAc),
  sureIptal: magazali<SureIptalGirdi>(sureIptal),
  tebligatKaydet: magazali<TebligatGirdi>(tebligatKaydet),
  uyapEvrakIsle: ((ctx, m, g) => uyapEvrakIsle(ctx, m, g, komutPlanla)) as MagazaliKomut<UyapIsleGirdi>,
} as const;

export type KomutAdi = keyof typeof KOMUTLAR | keyof typeof MAGAZALI;
export type KomutGirdi<A extends KomutAdi> = A extends keyof typeof KOMUTLAR ? Parameters<(typeof KOMUTLAR)[A]>[1] : A extends keyof typeof MAGAZALI ? Parameters<(typeof MAGAZALI)[A]>[2] : never;

function tabloAl(d: DosyaIcerik | undefined, tur: string): Sonuc<{ t: TabloIcerik; tablo: Tablo }> {
  if (!d || d.hata) return red(d?.hata ?? "dosya_yok");
  const t = d.tablolar.find((x) => x.sekme.tur === tur);
  if (!t) return red("sekme_yok", { sekme: tur });
  if (t.hata || !t.okuma) return red(t.hata ?? "sekme_yok", { sekme: tur });
  return tamam({ t, tablo: { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) } });
}

/** A retired kayıt stays in its tab (removal copies) but is no longer a live row: no planner sees it, counts leave it out. */
function canli(t: Tablo, emekli: ReadonlySet<string>): Tablo {
  return { ...t, kayitlar: t.kayitlar.filter((k) => !emekli.has(kayitAnahtari(k.kayitNo))) };
}

function emekliKume(d: DosyaIcerik | undefined): Set<string> {
  const t = d?.tablolar.find((x) => x.sekme.tur === TUR.silinen);
  return t?.okuma ? emekliNumaralar(t.okuma) : new Set();
}

/**
 * What the planners read, built from the files as this session holds them. A file or tab that is not readable stops
 * the command with the reason; nothing is planned on a store that is only partly there.
 */
function kaldirilanTaksitler(m: Magaza): NonNullable<DosyaDeposu["taksitKaldirilan"]> {
  const d = m.dosyalar.gelir;
  const emekli = emekliKume(d);
  const log = d?.tablolar.find((x) => x.sekme.tur === TUR.silinen)?.okuma?.kayitlar ?? [];
  const neden = new Map(log.map((k) => [kayitAnahtari(String(k.alanlar.kayit?.ham ?? "")), String(k.alanlar.neden?.ham ?? "")]));
  return (d?.tablolar.find((x) => x.sekme.tur === TUR.taksit)?.okuma?.kayitlar ?? [])
    .filter((k) => emekli.has(kayitAnahtari(k.kayitNo)))
    .map((kayit) => ({ kayit, neden: neden.get(kayitAnahtari(kayit.kayitNo)) ?? "" }));
}

function gelirTablolari(m: Magaza): DosyaDeposu["gelirTablolari"] {
  const d = m.dosyalar.gelir;
  const cikti: { -readonly [K in keyof DosyaDeposu["gelirTablolari"]]: Tablo } = {};
  for (const [ad, tur] of [["tahsilat", TUR.tahsilat], ["anlasma", TUR.anlasma], ["taksit", TUR.taksit]] as const) {
    const t = d?.tablolar.find((x) => x.sekme.tur === tur && x.okuma && x.hata === null);
    const tanim = turTanimiAl("gelir", tur);
    if (!d || !t?.okuma || !tanim) continue;
    const eksik = new Set(t.okuma.eksikAlanlar);
    // a schema with no stamp column (TAKSİTLER) is not stamped
    if (!tanim.alanlar.some((a) => a.alan === "guncelleme")) eksik.add("guncelleme");
    // a removed instalment's row stays in the tab: no plan sees it
    const emekli = ad === "taksit" ? emekliKume(d) : null;
    cikti[ad] = { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: emekli ? t.okuma.kayitlar.filter((k) => !emekli.has(kayitAnahtari(k.kayitNo))) : t.okuma.kayitlar, eksik };
  }
  return cikti;
}

/**
 * The masraf ledgers, newest year first, and what the masraf commands check on them (`defter`, `yil`, `yazilabilir` are the newest's).
 * A live `<year>-MASRAF DEFTERİ` ledger is writable only when `masrafCanliYaz` is on in AYARLAR (Y-30); a copy under any other name is,
 * and so is a ledger the relay opened itself (`programDefteriMi`): it starts empty, there is nothing live in it to guard.
 */
function masrafDeposu(m: Magaza): DosyaDeposu["masraf"] {
  const b = m.baglanti;
  if (!b) return undefined;
  const defterler = Object.keys(m.dosyalar)
    .filter((r) => r.startsWith("masraf:"))
    .sort()
    .reverse()
    .flatMap((rol) => {
      const d = m.dosyalar[rol];
      const t = d?.tablolar.find((x) => x.sekme.tur === TUR.masraf && x.okuma && x.hata === null);
      if (!rol || !d || !t?.okuma) return [];
      const ad = b.tablolar[rol]?.ad ?? "";
      const yazilabilir = !canliMasrafDefteriMi(ad) || b.ayarlar.masrafCanliYaz === true || programDefteriMi(d.id);
      return [{ rol, dosya: d.id, t, okuma: t.okuma, yil: b.tablolar[rol]?.yil ?? null, yazilabilir }];
    });
  const yeni = defterler[0];
  if (!yeni) return undefined;
  // a client whose lines are still in an old tab of its own (in any ledger) cannot be given new lines in the ledger
  const eski = new Set(defterler.flatMap((x) => (b.sekmeler[x.rol] ?? []).filter((s) => !MASRAF_YARDIMCI.has(s.tur)).flatMap((s) => s.muvekkil.map(kayitAnahtari))));
  const tablo = (x: (typeof defterler)[number]) => ({ dosya: x.dosya, sekmeId: x.t.sekme.sheetId, kayitlar: x.okuma.kayitlar, eksik: new Set(x.okuma.eksikAlanlar) });
  return {
    defter: tablo(yeni),
    yazilabilir: yeni.yazilabilir,
    yil: yeni.yil,
    defterler: defterler.map((x) => ({ defter: tablo(x), yil: x.yil, yazilabilir: x.yazilabilir })),
    eskiSekmede: eski,
    odeyenler: masrafOdeyenleri(b),
  };
}

/** Who may be named as having paid an expense: the büro, the client, the other bürolar and each active lawyer personally. */
export function masrafOdeyenleri(b: Pick<NonNullable<Magaza["baglanti"]>, "burolar" | "anaBuro" | "ekip">): string[] {
  return ["Büro", "Müvekkil", ...b.burolar.map((x) => x.kod).filter((k) => k !== b.anaBuro), ...b.ekip.filter((e) => e.aktif).map((e) => `${e.ad} (şahsen)`)];
}

/** The connection file's AYARLAR and EKİP. Neither has a stamp column, so no plan stamps them. */
function baglantiTablolariKur(m: Magaza): DosyaDeposu["baglantiTablolari"] {
  const d = m.baglantiDosyasi;
  if (!d) return undefined;
  const cikti: { -readonly [K in "ayar" | "ekip"]?: Tablo } = {};
  for (const [ad, tur] of [["ayar", TUR.ayar], ["ekip", TUR.ekip]] as const) {
    const t = d.tablolar.find((x) => x.sekme.tur === tur && x.okuma && x.hata === null);
    if (t?.okuma) cikti[ad] = { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set([...t.okuma.eksikAlanlar, "guncelleme"]) };
  }
  return cikti;
}

function kayitTablolari(m: Magaza): DosyaDeposu["kayitTablolari"] {
  const d = m.dosyalar.uygulama;
  // a removed record's row stays in its tab: no planner and no list sees it, and its number is not issued again
  const emekli = emekliKume(d);
  const al = (tur: string): Tablo | undefined => {
    const t = d?.tablolar.find((x) => x.sekme.tur === tur && x.okuma && x.hata === null);
    return d && t?.okuma ? { ...canli({ dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) }, emekli), emekliNo: emekli } : undefined;
  };
  const cikti: { -readonly [K in keyof DosyaDeposu["kayitTablolari"]]: Tablo } = {};
  for (const [ad, tur] of [["yazisma", TUR.yazisma], ["ozet", TUR.ozet], ["emsal", TUR.emsal], ["hata", TUR.hata], ["belge", TUR.belge], ["gorev", TUR.gorev], ["sure", TUR.sure]] as const) {
    const t = al(tur);
    if (t) cikti[ad] = t;
  }
  return cikti;
}

/** The readable tabs the dosya and müvekkil tabs are not: their rows can be rewritten by a merge. */
function digerTablolar(m: Magaza): Tablo[] {
  const cikti: Tablo[] = [];
  for (const [rol, d] of Object.entries(m.dosyalar)) {
    for (const t of d.tablolar) {
      if (!turTanimiAl(rol, t.sekme.tur) || !t.okuma || t.sekme.tur === TUR.silinen) continue;
      if ((rol === "dosya" && DOSYA_TURLERI.some((x) => TUR[x] === t.sekme.tur)) || (rol === "muvekkil" && t.sekme.tur === TUR.muvekkil)) continue;
      cikti.push({ dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) });
    }
  }
  return cikti;
}

/** Every link of every live row of every readable tab of every bound file (retired rows are not live). */
function referanslariTopla(m: Magaza): Referans[] {
  const emekli = new Set<string>();
  for (const d of Object.values(m.dosyalar)) for (const x of emekliKume(d)) emekli.add(x);
  const cikti: Referans[] = [];
  for (const [rol, d] of Object.entries(m.dosyalar)) {
    for (const t of d.tablolar) {
      const tanim = turTanimiAl(rol, t.sekme.tur);
      if (!tanim || !t.okuma || t.sekme.tur === TUR.silinen) continue;
      const canliKayit = t.okuma.kayitlar.filter((k) => !emekli.has(kayitAnahtari(k.kayitNo)));
      cikti.push(...referansCikar(t.sekme.tur, d.id, t.sekme.sheetId, tanim.alanlar, canliKayit));
    }
  }
  return cikti;
}

/** The `BİTEN {yıl}` tabs of the hearing file, the year taken from the tab's title. */
function bitenTablolari(m: Magaza): { yil: number; tablo: Tablo }[] {
  const d = m.dosyalar.durusma;
  if (!d) return [];
  return d.tablolar.flatMap((t) => {
    const yil = /(\d{4})/.exec(t.sekme.ad)?.[1];
    return t.sekme.tur === TUR.biten && t.okuma && yil ? [{ yil: Number(yil), tablo: { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) } }] : [];
  });
}

export function depoKur(m: Magaza, pasif: readonly PasifKayit[] = [], cihazEki = "k1"): Sonuc<DosyaDeposu> {
  const b = m.baglanti;
  if (!b) return red("bagli_degil");
  const dosya = m.dosyalar.dosya;
  const emekli = { dosya: emekliKume(dosya), muvekkil: emekliKume(m.dosyalar.muvekkil) };
  const dosyalar = {} as Record<DosyaTuru, Tablo>;
  for (const tur of DOSYA_TURLERI) {
    const s = tabloAl(dosya, TUR[tur]);
    if (!s.ok) return s;
    dosyalar[tur] = canli(s.deger.tablo, emekli.dosya);
  }
  const muv = tabloAl(m.dosyalar.muvekkil, TUR.muvekkil);
  if (!muv.ok) return muv;
  const dur = tabloAl(m.dosyalar.durusma, TUR.durusma);
  const durEmekli = emekliKume(m.dosyalar.durusma);
  const ekip = b.ekip.filter((e) => e.aktif).map((e) => e.kisa);
  return tamam({
    dosyalar,
    muvekkil: canli(muv.deger.tablo, emekli.muvekkil),
    ...(dur.ok ? { durusma: canli(dur.deger.tablo, durEmekli) } : {}),
    emekli: { ...emekli, durusma: emekliKume(m.dosyalar.durusma) },
    biten: bitenTablolari(m),
    ekipEposta: Object.fromEntries(b.ekip.filter((e) => e.aktif && e.eposta).map((e) => [e.kisa, e.eposta])),
    cihazEki: cihazEki,
    referanslar: referanslariTopla(m),
    eskiMasraf: new Set(Object.values(b.sekmeler).flatMap((l) => l.flatMap((x) => x.muvekkil.map(kayitAnahtari)))),
    pasif,
    kaldirilan: [
      ...DOSYA_TURLERI.flatMap((tur) => {
        const s = tabloAl(dosya, TUR[tur]);
        return s.ok ? s.deger.tablo.kayitlar.filter((k) => emekli.dosya.has(kayitAnahtari(k.kayitNo))).map((kayit) => ({ tur: "dosya" as const, tablo: s.deger.tablo, kayit })) : [];
      }),
      ...muv.deger.tablo.kayitlar.filter((k) => emekli.muvekkil.has(kayitAnahtari(k.kayitNo))).map((kayit) => ({ tur: "muvekkil" as const, tablo: muv.deger.tablo, kayit })),
    ],
    kayitTablolari: kayitTablolari(m),
    gelirTablolari: gelirTablolari(m),
    taksitKaldirilan: kaldirilanTaksitler(m),
    yabanciKlasorler: new Set(b.klasorler.filter((k) => k.buro !== b.anaBuro).map((k) => k.id)),
    ...(m.baglantiDosyasi ? { baglantiTablolari: baglantiTablolariKur(m) as NonNullable<DosyaDeposu["baglantiTablolari"]> } : {}),
    ...(masrafDeposu(m) ? { masraf: masrafDeposu(m) as NonNullable<DosyaDeposu["masraf"]> } : {}),
    seriTavan: { BK: b.numaralar.BK ?? 0, X: b.numaralar.X ?? 0, YZ: b.numaralar.YZ ?? 0, T: b.numaralar.T ?? 0, A: b.numaralar.A ?? 0, EM: b.numaralar.EM ?? 0, HT: b.numaralar.HT ?? 0, OZ: 0 },
    digerTablolar: digerTablolar(m),
    tavan: { D: b.numaralar.D ?? 0, M: b.numaralar.M ?? 0, E: b.numaralar.E ?? 0 },
    burolar: b.burolar.map((x) => x.kod),
    anaBuro: b.anaBuro,
    ekip,
    ekipAdlari: Object.fromEntries(b.ekip.filter((e) => e.aktif).map((e) => [e.kisa, e.ad])),
  });
}

/** The command's own planner, by name. A name that is not a command is refused (never a throw). */
export function komutPlanla(ad: string, ctx: Baglam, girdi: unknown, m: Magaza): KomutSonuc {
  const f = (KOMUTLAR as Record<string, ((c: Baglam, g: never) => KomutSonuc) | undefined>)[ad];
  if (f) return f(ctx, girdi as never);
  const g = (MAGAZALI as Record<string, ((c: Baglam, m: Magaza, g: never) => KomutSonuc) | undefined>)[ad];
  if (g) return g(ctx, m, girdi as never);
  return { durum: "reddedildi", kod: "komut_yok", p: { komut: ad } };
}

/**
 * True when the clashes are a kayıt no already taken: for every new row that clashes, its own number cell already holds
 * that number (the other cells then clash too, with the row someone else started). A new number can be asked for and
 * the command planned again; any other clash is someone's edit and stays a conflict.
 */
export function numaraCakismasi(cakismalar: readonly { ref: { kayitNo: string }; tablodaki: unknown; benimki: unknown }[]): boolean {
  if (cakismalar.length === 0) return false;
  const grup = new Map<string, boolean>();
  for (const c of cakismalar) {
    const no = kayitAnahtari(c.ref.kayitNo);
    const numara = kayitAnahtari(String(c.tablodaki)) === no && kayitAnahtari(String(c.benimki)) === no;
    grup.set(no, (grup.get(no) ?? false) || numara);
  }
  return [...grup.values()].every(Boolean);
}

export type { Red };

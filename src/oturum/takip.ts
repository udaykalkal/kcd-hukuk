import { kayitAnahtari, type RowRef } from "../cekirdek/kayit";
import type { HataKodu } from "../cekirdek/hata";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { takvimHucresiOku } from "../cekirdek/takvimHucresi";
import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../alan/dosya/depo";
import { istenenEtkinlik } from "../alan/durusma/etkinlik";
import { durusmaBul, durusmalar } from "../alan/durusma/ortak";
import { durumKat, emekliMi, gorevBul } from "../alan/kayit/kural";
import { gorevTakvimTuru, istenenKayit, type KayitAyari } from "../alan/kayit/takvimEtkinlik";
import type { KayitDeposu } from "../alan/kayit/tipler";
import { istenenSure } from "../alan/sure/etkinlik";
import type { SureDeposu } from "../alan/sure/depo";
import { buroAdi, isaretSatiri, takvimSec, yazilabilirTakvimler, type Istenen, type IstenenSonuc, type TakvimTuru } from "../alan/takvimOrtak";
import type { TakvimGirdi, TakvimOlay, TakvimPlug } from "../google/takvim";
import { denemeMi } from "../alan/deneme/kural";
import { TUR } from "../sema/tur";
import type { Magaza } from "./baglan";
import { denemeGosteriliyor } from "./deneme";
import { depoKur } from "./komutlar";
import { kayitDeposuKur } from "./kayitDepo";
import { sureDeposuKur } from "./sureDepo";

/** What the Calendar chip says. `kayitlar` are the records still waiting, as `tür:kayıt no`. */
export type TakvimDurumu = { durum: "bos" } | { durum: "esit" } | { durum: "bekliyor"; kod: HataKodu; sayi: number; kayitlar?: string[] };

export type TakipSonucu = "olusturuldu" | "guncellendi" | "silindi" | "esit" | "dokunulmadi";
const SONUCLAR: readonly string[] = ["olusturuldu", "guncellendi", "silindi", "esit", "dokunulmadi"];

export interface TakipBaglami {
  takvim(): Promise<TakvimPlug | null>;
  magaza(): Magaza | null;
  /** Writes the new event's id back to the record's calendar cell, as an ordinary command. */
  kimlikYaz(tur: TakvimTuru, kayitNo: string, takvimKimligi: string): Promise<void>;
  bugun(): string;
}

/** The key a record is dirty under: its kind and its kayıt no. A görev and a toplantı share one key kind (`gorev`): one tab. */
export type KirliTuru = "durusma" | "gorev" | "sure";
export const kirliAnahtari = (tur: KirliTuru, kayitNo: string): string => `${tur}:${kayitNo}`;

/** Where the records of each kind live: the file's role and the tab kinds. */
const KAYIT_SEKMELERI: readonly [KirliTuru, string, readonly string[]][] = [
  ["durusma", "durusma", [TUR.durusma, TUR.biten]],
  ["gorev", "uygulama", [TUR.gorev]],
  ["sure", "uygulama", [TUR.sure]],
];

/** The records a plan marked dirty, by key: refs into the hearing file's tabs, the görev tab and the süre tab. */
export function kirliKayitlar(m: Magaza, kirli: readonly RowRef[]): string[] {
  const cikti = new Set<string>();
  const sekmeler = (rol: string, turler: readonly string[]): Set<number> => new Set((m.dosyalar[rol]?.tablolar ?? []).filter((t) => turler.includes(t.sekme.tur)).map((t) => t.sekme.sheetId));
  for (const [tur, rol, adlar] of KAYIT_SEKMELERI) {
    const d = m.dosyalar[rol];
    if (!d) continue;
    const s = sekmeler(rol, adlar);
    for (const r of kirli) if (r.dosya === d.id && s.has(r.sekmeId)) cikti.add(kirliAnahtari(tur, r.kayitNo as string));
  }
  return [...cikti];
}

/** The hearing kayıt nos a plan marked dirty. */
export const kirliDurusmalar = (m: Magaza, kirli: readonly RowRef[]): string[] => kirliKayitlar(m, kirli).filter((k) => k.startsWith("durusma:")).map((k) => k.slice(8));

/** The test records the screens leave out (none while the setting shows them), by key. */
function gizliAnahtarlar(m: Magaza): Set<string> {
  const cikti = new Set<string>();
  if (denemeGosteriliyor(m)) return cikti;
  for (const [tur, rol, adlar] of KAYIT_SEKMELERI)
    for (const t of m.dosyalar[rol]?.tablolar ?? []) if (adlar.includes(t.sekme.tur)) for (const k of t.okuma?.kayitlar ?? []) if (denemeMi(k)) cikti.add(kirliAnahtari(tur, k.kayitNo));
  return cikti;
}

/**
 * Nobody sees a hidden record, so no entry is made for it; one the program already made is still kept in step and
 * cancelled with it.
 */
function yalnizVarOlan(h: Hedef): Hedef {
  const i = h.istenen;
  if (i === "takvim_yok") return { ...h, istenen: "dokunma" };
  return typeof i === "object" ? { ...h, istenen: { ...i, yalnizVarsa: true } } : h;
}

const ayniMi = (o: TakvimOlay, i: Istenen): boolean =>
  o.baslik === i.baslik &&
  o.yer === i.yer &&
  o.baslangic === i.baslangic &&
  o.bitis === i.bitis &&
  o.tumGun === i.tumGun &&
  o.aciklama === i.aciklama &&
  (o.renk ?? "") === i.renk &&
  [...o.katilimcilar].sort().join() === [...i.katilimcilar].sort().join();

const girdi = (i: Istenen): TakvimGirdi => ({ takvim: i.takvim, baslik: i.baslik, yer: i.yer, baslangic: i.baslangic, bitis: i.bitis, tumGun: i.tumGun, aciklama: i.aciklama, katilimcilar: i.katilimcilar, renk: i.renk });

/** What the reconciler works out about one dirty record. */
interface Hedef {
  istenen: IstenenSonuc;
  /** The record's calendar cell as it stands (empty when the record is gone). */
  hucre: string;
  /** The kind the id is written back for. */
  tur: TakvimTuru;
  /** The marker lines an event of ours may carry, for cancelling it. */
  isaretler: string[];
  /** False when no event of ours can exist (the record never asked for one): nothing is looked for. */
  ara: boolean;
}

interface Depolar {
  m: Magaza;
  d: DosyaDeposu;
  kayit(): KayitDeposu | null;
  sure(): SureDeposu | null;
  bugun: string;
  gizli: ReadonlySet<string>;
}

/** Where a record's calendar entry goes: the büro of its dosya (else the main büro) and the kind. */
function ayarla(dp: Depolar, dosyaNo: string, tur: TakvimTuru): Pick<KayitAyari, "takvim" | "buroAdi" | "dosyaNo" | "dosyaAdi" | "muvekkil" | "arabuluculuk"> {
  const b = dp.m.baglanti;
  const dosya = dosyaNo ? dosyaBul(dp.d, dosyaNo) : null;
  const buro = (dosya ? metin(dosya.kayit, "buro") : "").split(/[+;,]/)[0]?.trim() || b?.anaBuro || "";
  return {
    takvim: takvimSec(b, buro, tur),
    buroAdi: buroAdi(b, buro),
    dosyaNo,
    dosyaAdi: dosya ? metin(dosya.kayit, "konu") || dosya.kayit.kayitNo : dosyaNo,
    muvekkil: dosya ? metin(dosya.kayit, "muvekkil") : "",
    ...(dosya?.tur === "arabuluculuk" ? { arabuluculuk: true } : {}),
  };
}

function durusmaHedefi(dp: Depolar, kayitNo: string): Hedef {
  const h = durusmaBul(dp.d, kayitNo);
  const ayar = ayarla(dp, h ? (baglantilar(h.kayit, "dosya")[0] ?? "") : "", "durusma");
  return { istenen: istenenEtkinlik(dp.d, kayitNo, ayar, dp.bugun), hucre: h ? metin(h.kayit, "takvim") : "", tur: "durusma", isaretler: [isaretSatiri(kayitNo, "durusma")], ara: true };
}

function gorevHedefi(dp: Depolar, kayitNo: string): Hedef | HataKodu {
  const k = dp.kayit();
  if (!k) return "sekme_yok";
  const g = gorevBul(k, kayitNo);
  const isaretler = [isaretSatiri(kayitNo, "gorev"), isaretSatiri(kayitNo, "toplanti")];
  if (!g) return { istenen: "yok", hucre: "", tur: "gorev", isaretler, ara: true };
  const tur = gorevTakvimTuru(g);
  const ayar: KayitAyari = { ...ayarla(dp, g.dosyaNo ?? "", tur), ekipEposta: dp.d.ekipEposta };
  const hucre = g.takvimKimligi ?? "";
  // a record that never asked for a calendar entry has none to look for
  return { istenen: istenenKayit(g, ayar, dp.bugun), hucre, tur, isaretler, ara: takvimHucresiOku(hucre).durum !== "bos" };
}

function sureHedefi(dp: Depolar, kayitNo: string): Hedef | HataKodu {
  const s = dp.sure();
  if (!s) return "sekme_yok";
  const kayit = s.sureler.find((x) => x.kayitNo === kayitNo) ?? null;
  const isaretler = [isaretSatiri(kayitNo, "sure")];
  if (!kayit) return { istenen: "yok", hucre: "", tur: "sure", isaretler, ara: true };
  const ayar = { ...ayarla(dp, kayit.dosya, "sure"), ekipEposta: dp.d.ekipEposta };
  const hucre = kayit.takvim ?? "";
  return { istenen: istenenSure(kayit, s, ayar), hucre, tur: "sure", isaretler, ara: takvimHucresiOku(hucre).durum !== "bos" };
}

function depolar(m: Magaza, d: DosyaDeposu, bugun: string): Depolar {
  let k: KayitDeposu | null | undefined;
  let s: SureDeposu | null | undefined;
  return {
    m,
    d,
    bugun,
    gizli: gizliAnahtarlar(m),
    kayit: () => (k === undefined ? (k = (() => { const r = kayitDeposuKur(m, "", ""); return r.ok ? r.deger : null; })()) : k),
    sure: () => (s === undefined ? (s = (() => { const r = sureDeposuKur(m, ""); return r.ok ? r.deger : null; })()) : s),
  };
}

const hedefHesapla = (dp: Depolar, anahtar: string): { kayitNo: string; hedef: Hedef | HataKodu } => {
  const i = anahtar.indexOf(":");
  const kirliTur = anahtar.slice(0, i) as KirliTuru;
  const kayitNo = anahtar.slice(i + 1);
  const hedef = kirliTur === "durusma" ? durusmaHedefi(dp, kayitNo) : kirliTur === "gorev" ? gorevHedefi(dp, kayitNo) : sureHedefi(dp, kayitNo);
  return { kayitNo, hedef: typeof hedef !== "string" && dp.gizli.has(anahtar) ? yalnizVarOlan(hedef) : hedef };
};

/**
 * The records Onar covers besides what is dirty: upcoming hearings, open görev and toplantı with a day, open süreler
 * that asked for an entry; and the retired ones (SİLİNENLER) that may still have an entry of ours, because its cancel
 * failed: this is read from the data, so it also works after a reload.
 */
function onarAdaylari(m: Magaza, d: DosyaDeposu, bugun: string): string[] {
  const cikti: string[] = [];
  for (const h of durusmalar(d)) if (h.tarih >= bugun) cikti.push(kirliAnahtari("durusma", h.kayit.kayitNo));
  const istek = (ham: string | undefined) => {
    const o = takvimHucresiOku(ham ?? "").durum;
    return o !== "bos" && o !== "yok";
  };
  const k = kayitDeposuKur(m, "", "");
  if (k.ok) for (const g of k.deger.gorevler) if (durumKat(g.durum) === "acik" && g.son && istek(g.takvimKimligi ?? "") && (gorevTakvimTuru(g) === "gorev" || g.son >= bugun) && gorevBul(k.deger, g.kayitNo)) cikti.push(kirliAnahtari("gorev", g.kayitNo));
  const s = sureDeposuKur(m, "");
  if (s.ok) for (const x of s.deger.sureler) if (x.durum.trim() !== "Yapıldı" && x.durum.trim() !== "İptal" && istek(x.takvim)) cikti.push(kirliAnahtari("sure", x.kayitNo));
  // retired records come last, so a full calendar quota is spent on the live ones first
  const istemisti = (ham: string | undefined) => takvimHucresiOku(ham ?? "").durum !== "bos";
  for (const t of m.dosyalar.durusma?.tablolar ?? []) {
    if (t.sekme.tur !== TUR.durusma && t.sekme.tur !== TUR.biten) continue;
    for (const x of t.okuma?.kayitlar ?? []) {
      // a number that is still visible somewhere is not a cancelled hearing
      if (!d.emekli.durusma.has(kayitAnahtari(x.kayitNo)) || durusmaBul(d, x.kayitNo)) continue;
      const tarih = x.alanlar.tarih?.deger;
      // a hearing ahead has an entry by default; a past one is looked for only when its cell holds an entry's id
      if ((typeof tarih === "string" && tarih >= bugun) || takvimHucresiOku(metin(x, "takvim")).durum === "kimlik") cikti.push(kirliAnahtari("durusma", x.kayitNo));
    }
  }
  // so do records cancelled by their status whose cell still holds an entry: that cancel may have failed before a reload
  const girisli = (ham: string | null | undefined) => takvimHucresiOku(ham).durum === "kimlik";
  if (k.ok) for (const g of k.deger.gorevler) if (durumKat(g.durum) === "iptal" && girisli(g.takvimKimligi)) cikti.push(kirliAnahtari("gorev", g.kayitNo));
  if (s.ok) for (const x of s.deger.sureler) if (x.durum.trim() === "İptal" && girisli(x.takvim)) cikti.push(kirliAnahtari("sure", x.kayitNo));
  if (k.ok) for (const g of k.deger.gorevler) if (emekliMi(k.deger, g.kayitNo) && istemisti(g.takvimKimligi ?? "")) cikti.push(kirliAnahtari("gorev", g.kayitNo));
  if (s.ok) for (const x of s.deger.geriAlinan ?? []) if (istemisti(x.takvim)) cikti.push(kirliAnahtari("sure", x.kayitNo));
  return cikti;
}

/** A record `onar` would make an entry for, if the calendars had none of it yet. */
export interface TakvimAdayi {
  anahtar: string;
  kayitNo: string;
  tur: TakvimTuru;
  istenen: Istenen;
  /** The record's calendar cell as it stands. */
  hucre: string;
}

/**
 * Exactly what `onar` would want on the calendars if the store's bindings were these: worked out by the reconciler's own
 * rules, so a preview of a calendar switch can not differ from what happens after it. `yazilmayan` counts the records whose
 * calendar would not be written. Nothing is read from or written to Calendar. A store that can not be read in full is an
 * error: a record that is silently missing here would be added without being asked about.
 */
export function takvimAdaylari(m: Magaza, bugun: string): Sonuc<{ adaylar: TakvimAdayi[]; yazilmayan: number }> {
  const dep = depoKur(m);
  if (!dep.ok) return red(dep.kod);
  const kayit = kayitDeposuKur(m, "", "");
  if (!kayit.ok) return red(kayit.kod);
  const sure = sureDeposuKur(m, "");
  if (!sure.ok) return red(sure.kod);
  const dp = depolar(m, dep.deger, bugun);
  const adaylar: TakvimAdayi[] = [];
  let yazilmayan = 0;
  for (const anahtar of new Set(onarAdaylari(m, dep.deger, bugun))) {
    const { kayitNo, hedef } = hedefHesapla(dp, anahtar);
    if (typeof hedef === "string") return red(hedef);
    const i = hedef.istenen;
    if (i === "takvim_yok") yazilmayan++;
    else if (typeof i === "object" && !i.yalnizVarsa) adaylar.push({ anahtar, kayitNo, tur: hedef.tur, istenen: i, hucre: hedef.hucre });
  }
  return tamam({ adaylar, yazilmayan });
}

/**
 * The reconciler (docs/MIMARI.md §7): for each dirty record, whatever its kind, it works out the wanted event, finds the
 * one there is (by the stored id, else by the marker line), and makes Calendar equal to it. The sheet wins (K-222). A
 * failed Calendar call never touches the sheet; the record stays dirty and is tried again (K-224).
 */
export function takipKur(b: TakipBaglami) {
  const kirli = new Set<string>();
  let son: TakvimDurumu = { durum: "bos" };

  async function bir(plug: TakvimPlug, dp: Depolar, anahtar: string): Promise<TakipSonucu | HataKodu> {
    const { kayitNo, hedef: h } = hedefHesapla(dp, anahtar);
    if (typeof h === "string") return h;
    const istenen = h.istenen;
    if (istenen === "dokunma") return "dokunulmadi";
    if (istenen === "takvim_yok") return "takvim_yok";
    if (istenen === "yok") {
      // the record is gone, cancelled or switched off: our event goes, and only one that carries our marker (K-223)
      if (!h.ara) return "dokunulmadi";
      let silindi = false;
      for (const t of yazilabilirTakvimler(dp.m.baglanti)) {
        for (const isaret of h.isaretler) {
          const o = await plug.bul(t, isaret);
          if (!o.ok) return o.kod;
          if (o.deger) {
            const s = await plug.sil(t, o.deger.id);
            if (!s.ok) return s.kod;
            silindi = true;
          }
        }
      }
      return silindi ? "silindi" : "dokunulmadi";
    }
    const id = takvimHucresiOku(h.hucre).kimlik;
    let var_: TakvimOlay | null = null;
    if (id) {
      const o = await plug.al(istenen.takvim, id);
      if (!o.ok) return o.kod;
      var_ = o.deger;
      // K-223: an entry without our marker is a person's own. It is never changed, and no second one is made beside it.
      const bulunan = o.deger;
      if (bulunan && !h.isaretler.some((x) => bulunan.aciklama.includes(x))) return "dokunulmadi";
    }
    if (!var_) {
      const o = await plug.bul(istenen.takvim, istenen.isaret);
      if (!o.ok) return o.kod;
      var_ = o.deger;
    }
    if (!var_) {
      if (istenen.yalnizVarsa) return "dokunulmadi";
      const s = await plug.olustur(istenen.takvim, girdi(istenen));
      if (!s.ok) return s.kod;
      await b.kimlikYaz(h.tur, kayitNo, s.deger);
      return "olusturuldu";
    }
    if (istenen.yalnizGunuIleride && var_.baslangic.slice(0, 10) < istenen.yalnizGunuIleride) return "dokunulmadi";
    if (ayniMi(var_, istenen)) {
      if (id !== var_.id) await b.kimlikYaz(h.tur, kayitNo, var_.id);
      return "esit";
    }
    const s = await plug.guncelle(istenen.takvim, var_.id, girdi(istenen));
    if (!s.ok) return s.kod;
    if (id !== var_.id) await b.kimlikYaz(h.tur, kayitNo, var_.id);
    return "guncellendi";
  }

  const bekliyor = (kod: HataKodu): TakvimDurumu => ({ durum: "bekliyor", kod, sayi: kirli.size, kayitlar: [...kirli] });

  /** One run at a time: two runs side by side would each find no entry and each make one. */
  let sira: Promise<unknown> = Promise.resolve();
  function isle(anahtarlar: readonly string[]): Promise<TakvimDurumu> {
    for (const n of anahtarlar) kirli.add(n);
    const kos = sira.then(calis);
    sira = kos.catch(() => undefined);
    return kos;
  }

  async function calis(): Promise<TakvimDurumu> {
    const m = b.magaza();
    const plug = await b.takvim();
    if (!m || !plug) return (son = kirli.size ? bekliyor("baglanti_yok") : { durum: "bos" });
    const dep = depoKur(m);
    let sonHata: HataKodu | null = null;
    const dp = dep.ok ? depolar(m, dep.deger, b.bugun()) : null;
    for (const n of [...kirli]) {
      if (!dp) break;
      const s = await bir(plug, dp, n);
      if (SONUCLAR.includes(s)) kirli.delete(n);
      // a calendar that is only switched off for writing never hides a real failure
      else if (!sonHata || s !== "takvim_yok") sonHata = s as HataKodu;
    }
    return (son = sonHata ? bekliyor(sonHata) : { durum: "esit" });
  }

  return {
    isle,
    /** Records that must be reconciled later (the store was not fresh): they only wait. */
    isaretle(anahtarlar: readonly string[]): void {
      for (const n of anahtarlar) kirli.add(n);
    },
    /** "Google Takvim'e yaz" / "Onar" (D-23): everything wanted on the calendar and everything still dirty is made equal again. */
    async onar(): Promise<TakvimDurumu> {
      const m = b.magaza();
      const dep = m ? depoKur(m) : null;
      if (m && dep?.ok) for (const n of onarAdaylari(m, dep.deger, b.bugun())) kirli.add(n);
      return isle([]);
    },
    durum: () => son,
    kirliSayisi: () => kirli.size,
  };
}

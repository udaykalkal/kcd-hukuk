import { dosyaBul, metin, baglantilar } from "../alan/dosya/depo";
import { durusmaBul } from "../alan/durusma/ortak";
import { gorevBul } from "../alan/kayit/kural";
import { gunSonra, type TakvimTuru } from "../alan/takvimOrtak";
import { takvimEslestir, type EslesmeKaydi, type EslesmeNedeni } from "../alan/takvim/eslesme";
import { baglamaPlani, duzenlenebilirSatirlar, takvimBaglamasi, takvimRolu, type BaglamaPlani, type BaglamaSatiri, type BaglamaSecimi } from "../alan/takvim/sorguBaglama";
import type { Deger } from "../cekirdek/kayit";
import { baslikNorm } from "../cekirdek/metin";
import type { HataKodu } from "../cekirdek/hata";
import { takvimHucresiOku } from "../cekirdek/takvimHucresi";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { sekmeAdi } from "../google/a1";
import type { SheetsPlug } from "../google/sheets";
import type { TakvimOlay, TakvimPlug } from "../google/takvim";
import { BAGLANTI_SEKME_AD, TAKVIM_SUTUN } from "../sema/baglanti";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";
import type { KomutYaniti } from "./komutKos";
import { kayitDeposuKur } from "./kayitDepo";
import { sureDeposuKur } from "./sureDepo";
import { takvimAdaylari, type TakvimAdayi, type TakvimDurumu } from "./takip";

/**
 * Switching the office's calendars (Ayarlar › Ofis, yönetici only). The order is what keeps the calendars clean:
 * first every date the person leaves alone is marked "no calendar entry" on its own record, then, only when all of those
 * are written, TAKVİMLER is changed in one write, then the office is read again, then the calendars are made equal.
 * Nothing is written before the confirmation, and a step that fails stops the rest.
 */

export interface TakvimBaglamaDurumu {
  satirlar: BaglamaSatiri[];
  /** The office's own büro codes: their rows are the ones a calendar is chosen for. */
  burolar: string[];
  /** Google's name of each bound calendar that could be read. */
  adlar: Record<string, string>;
}

/** One upcoming record without an entry in the calendars it would go to. */
export interface OnizlemeKaydi {
  anahtar: string;
  tur: TakvimTuru;
  kayitNo: string;
  tarih: string;
  /** Empty for an all-day entry. */
  saat: string;
  dosyaNo: string;
  esas: string;
  baslik: string;
  /** The calendar the entry would be added to. */
  takvim: string;
  /** The entry that already stands for it, if one was found: such a record starts unticked. */
  bulunan: { takvim: string; baslik: string; saat: string; neden: EslesmeNedeni; baskaKayit: boolean } | null;
}

export interface TakvimOnizlemesi {
  secim: BaglamaSecimi[];
  once: BaglamaSatiri[];
  plan: BaglamaPlani;
  adlar: Record<string, string>;
  kayitlar: OnizlemeKaydi[];
  /** Records whose calendar the program will not write: not listed, left as they are. */
  yazilmayan: number;
  /** What TAKVİMLER held, cell by cell: the write is refused if it holds anything else by then. */
  tablo: Deger[][];
}

export type DurmaNedeni = HataKodu | "degisti" | "bekleyen" | "mesgul";

/** Where a switch stands: before anything is written, marking records, writing TAKVİMLER, or reading after it. */
export type Asama = "hazirlik" | "isaretleme" | "baglama" | "yenileme";

export interface Ilerleme {
  asama: Asama;
  /** Records marked "no calendar entry", of how many. */
  isaretlenen: number;
  toplam: number;
  /** TAKVİMLER was changed. */
  baglandi: boolean;
}

export type TakvimUygulama = { durum: "tamam"; eklenecek: number; birakilan: number; takvim: TakvimDurumu } | ({ durum: "durdu"; neden: DurmaNedeni } & Ilerleme);

export interface TakvimBaglaGirdi {
  magaza(): Magaza | null;
  sheets(): Promise<SheetsPlug | null>;
  takvim(): Promise<TakvimPlug | null>;
  /** The whole office read again from the database and shown; every file must be readable. */
  tazeOku(): Promise<Sonuc<Magaza>>;
  yonetici(): Promise<boolean>;
  /** Changes of this device still waiting to be written. */
  bekleyenSayisi(): number;
  komut(ad: "durusmaTakvimSecimiYaz" | "sureTakvimSecimiYaz" | "gorevTakvimSecimiYaz", girdi: Record<string, unknown>): Promise<KomutYaniti>;
  komutNo(): string;
  onar(): Promise<TakvimDurumu>;
  bugun(): string;
}

const OKUMA = `${sekmeAdi(BAGLANTI_SEKME_AD.takvim)}!A1:Z50`;

interface Tablo {
  ham: Deger[][];
  satirlar: BaglamaSatiri[];
  sutun: { takvim: number; yazma: number };
}

const harf = (i: number): string => String.fromCharCode(65 + i);
const yazi = (v: Deger | undefined): string => String(v ?? "").trim();

/** TAKVİMLER as it stands: its rows with their row numbers, and where the two writable columns are. */
async function tabloOku(sheets: SheetsPlug, dosya: string): Promise<Sonuc<Tablo>> {
  const o = await sheets.oku(dosya, OKUMA);
  if (!o.ok) return o;
  const baslik = (o.deger[0] ?? []).map((x) => baslikNorm(yazi(x)));
  const sutun = (alan: string): number => {
    const t = TAKVIM_SUTUN.find((x) => x.alan === alan);
    const adlar = t ? [t.baslik, ...t.takma].map(baslikNorm) : [];
    return baslik.findIndex((x) => adlar.includes(x));
  };
  const buro = sutun("buro"), rol = sutun("rol"), takvim = sutun("takvim"), yazma = sutun("yazma");
  if (buro < 0 || rol < 0 || takvim < 0 || yazma < 0) return red("sutun_yok", { sutun: `${BAGLANTI_SEKME_AD.takvim}: ${TAKVIM_SUTUN.map((x) => x.baslik).join(", ")}` });
  const satirlar = o.deger.slice(1).flatMap((r, i): BaglamaSatiri[] =>
    yazi(r[buro]) && yazi(r[rol]) ? [{ satir: i + 2, buro: yazi(r[buro]), rol: takvimRolu(yazi(r[rol])), takvim: yazi(r[takvim]), yazma: baslikNorm(yazi(r[yazma])) === "VAR" }] : [],
  );
  return tamam({ ham: o.deger, satirlar, sutun: { takvim, yazma } });
}

/** The cells that differ between the tab and the plan: the one write of the switch. */
function yazimlar(once: readonly BaglamaSatiri[], plan: BaglamaPlani, sutun: Tablo["sutun"]): { aralik: string; degerler: Deger[][] }[] {
  const hucre = (satir: number, s: number, v: string) => ({ aralik: `${sekmeAdi(BAGLANTI_SEKME_AD.takvim)}!${harf(s)}${satir}`, degerler: [[v]] });
  return plan.satirlar.flatMap((y) => {
    const e = once.find((x) => x.satir === y.satir);
    if (!e) return [];
    return [...(e.takvim !== y.takvim ? [hucre(y.satir, sutun.takvim, y.takvim)] : []), ...(e.yazma !== y.yazma ? [hucre(y.satir, sutun.yazma, y.yazma ? "VAR" : "YOK")] : [])];
  });
}

/** The words of a record the matching looks for: the file's numbers and the parties. */
function eslesmeKaydi(m: Magaza, a: TakvimAdayi): EslesmeKaydi & { dosyaNo: string; esas: string } {
  const dep = depoKur(m);
  const d = dep.ok ? dep.deger : null;
  const esaslar: string[] = [];
  const taraflar: string[] = [];
  let dosyaNo = "";
  if (d) {
    if (a.tur === "durusma") {
      const h = durusmaBul(d, a.kayitNo);
      if (h) {
        dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
        esaslar.push(metin(h.kayit, "esas"));
        taraflar.push(metin(h.kayit, "davaci"), metin(h.kayit, "davali"));
      }
    } else if (a.tur === "sure") {
      const s = sureDeposuKur(m, "");
      dosyaNo = s.ok ? (s.deger.sureler.find((x) => x.kayitNo === a.kayitNo)?.dosya ?? "") : "";
    } else {
      const k = kayitDeposuKur(m, "", "");
      dosyaNo = (k.ok ? gorevBul(k.deger, a.kayitNo)?.dosyaNo : "") ?? "";
    }
    const dosya = dosyaNo ? dosyaBul(d, dosyaNo) : null;
    if (dosya) {
      esaslar.push(metin(dosya.kayit, "esas"));
      taraflar.push(metin(dosya.kayit, "muvekkil"), metin(dosya.kayit, "karsi"));
    }
  }
  const kimlik = takvimHucresiOku(a.hucre).kimlik;
  return {
    anahtar: a.anahtar,
    gun: a.istenen.baslangic.slice(0, 10),
    saat: a.istenen.tumGun ? "" : a.istenen.baslangic.slice(11, 16),
    esaslar,
    taraflar,
    dosyaNo,
    esas: esaslar.find(Boolean) ?? "",
    ...(kimlik ? { kimlik } : {}),
  };
}

/** Of the candidates, the ones that have no entry in their own target calendar: by the stored id, else by the marker line. */
async function girisiOlmayanlar(plug: TakvimPlug, adaylar: readonly TakvimAdayi[]): Promise<Sonuc<TakvimAdayi[]>> {
  const bak = async (a: TakvimAdayi): Promise<Sonuc<boolean>> => {
    const kimlik = takvimHucresiOku(a.hucre).kimlik;
    if (kimlik) {
      const o = await plug.al(a.istenen.takvim, kimlik);
      if (!o.ok) return o;
      if (o.deger) return tamam(false);
    }
    const o = await plug.bul(a.istenen.takvim, a.istenen.isaret);
    return o.ok ? tamam(!o.deger) : o;
  };
  const cikti: TakvimAdayi[] = [];
  for (let i = 0; i < adaylar.length; i += 4) {
    const grup = adaylar.slice(i, i + 4);
    const s = await Promise.all(grup.map(bak));
    for (const [j, x] of s.entries()) {
      if (!x.ok) return x;
      if (x.deger) cikti.push(grup[j] as TakvimAdayi);
    }
  }
  return tamam(cikti);
}

/** Everything that decides what a confirmation means: if any of it differs, the person must look again. */
const imza = (o: TakvimOnizlemesi): string => JSON.stringify([o.once, o.plan.satirlar, o.kayitlar.map((k) => [k.anahtar, k.tarih, k.saat, k.takvim, k.bulunan !== null]).sort()]);

export function takvimBaglaKur(g: TakvimBaglaGirdi) {
  let uygulaniyor = false;

  const baglantiKimligi = (): string => g.magaza()?.baglantiDosyasi?.id ?? "";

  async function kaynak(): Promise<Sonuc<{ sheets: SheetsPlug; plug: TakvimPlug }>> {
    if (!(await g.yonetici())) return red("db_yonetici_degil");
    const sheets = await g.sheets();
    const plug = await g.takvim();
    if (!sheets || !plug) return red("giris_yok");
    return tamam({ sheets, plug });
  }

  async function durum(): Promise<Sonuc<TakvimBaglamaDurumu>> {
    const k = await kaynak();
    if (!k.ok) return k;
    const t = await tabloOku(k.deger.sheets, baglantiKimligi());
    if (!t.ok) return t;
    const adlar: Record<string, string> = {};
    const bugun = g.bugun();
    for (const id of new Set(t.deger.satirlar.map((s) => s.takvim).filter(Boolean))) {
      const o = await k.deger.plug.gorunenler(id, bugun, gunSonra(bugun));
      if (o.ok && o.deger.ad) adlar[id] = o.deger.ad;
    }
    return tamam({ satirlar: t.deger.satirlar, burolar: (g.magaza()?.baglanti?.burolar ?? []).map((b) => b.kod), adlar });
  }

  async function onizle(secim: readonly BaglamaSecimi[]): Promise<Sonuc<TakvimOnizlemesi>> {
    const k = await kaynak();
    if (!k.ok) return k;
    const { sheets, plug } = k.deger;
    // the records first, then the calendars' table: both as the database holds them now
    const taze = await g.tazeOku();
    if (!taze.ok) return taze;
    const m = taze.deger;
    const bag = m.baglanti;
    if (!bag) return red("bagli_degil");
    const t = await tabloOku(sheets, baglantiKimligi());
    if (!t.ok) return t;
    const burolar = bag.burolar.map((b) => b.kod);
    const p = baglamaPlani(t.deger.satirlar, secim, burolar);
    if (!p.ok) return red("cakisma");
    const plan = p.plan;
    const hedef = takvimBaglamasi(plan.satirlar);
    const a = takvimAdaylari({ ...m, baglanti: { ...bag, takvimler: hedef.takvimler, saltOkunur: [...bag.saltOkunur.filter((x) => bag.klasorler.some((y) => y.id === x)), ...hedef.saltOkunur] } }, g.bugun());
    if (!a.ok) return a;
    const eksik = await girisiOlmayanlar(plug, a.deger.adaylar);
    if (!eksik.ok) return eksik;
    const kayitlar = eksik.deger.map((x) => ({ aday: x, e: eslesmeKaydi(m, x) }));
    // the calendars the office's rows point at after the switch, written or not: all of them must be readable
    const hedefler = [...new Set(duzenlenebilirSatirlar(plan.satirlar, burolar).map((s) => s.takvim).filter(Boolean))];
    const gunler = kayitlar.map((x) => x.e.gun).sort();
    const bas = gunler[0] ?? g.bugun();
    const bit = gunSonra(gunler[gunler.length - 1] ?? g.bugun());
    const olaylar: TakvimOlay[] = [];
    const adlar: Record<string, string> = {};
    for (const id of new Set([...hedefler, ...t.deger.satirlar.map((s) => s.takvim).filter(Boolean)])) {
      const hedefMi = hedefler.includes(id);
      const o = await plug.gorunenler(id, hedefMi ? bas : g.bugun(), hedefMi ? bit : gunSonra(g.bugun()));
      if (!o.ok) {
        if (hedefMi) return o;
        continue;
      }
      if (o.deger.ad) adlar[id] = o.deger.ad;
      if (hedefMi) olaylar.push(...o.deger.olaylar);
    }
    const buroSozleri = [...bag.burolar.flatMap((b) => [b.kod, b.ad]), ...bag.ekip.flatMap((e) => [e.kisa, e.ad])];
    const eslesen = takvimEslestir(kayitlar.map((x) => x.e), olaylar, buroSozleri);
    const kac = new Map<string, number>();
    for (const x of eslesen) if (x.bulunan) kac.set(x.bulunan.olay.id, (kac.get(x.bulunan.olay.id) ?? 0) + 1);
    const liste = kayitlar.map(({ aday, e }, i): OnizlemeKaydi => {
      const b = eslesen[i]?.bulunan ?? null;
      return {
        anahtar: aday.anahtar,
        tur: aday.tur,
        kayitNo: aday.kayitNo,
        tarih: e.gun,
        saat: e.saat,
        dosyaNo: e.dosyaNo,
        esas: e.esas,
        baslik: aday.istenen.baslik,
        takvim: aday.istenen.takvim,
        bulunan: b ? { takvim: b.olay.takvim, baslik: b.olay.baslik, saat: b.olay.tumGun ? "" : b.olay.baslangic.slice(11, 16), neden: b.neden, baskaKayit: (kac.get(b.olay.id) ?? 0) > 1 } : null,
      };
    });
    liste.sort((x, y) => `${x.tarih} ${x.saat} ${x.anahtar}`.localeCompare(`${y.tarih} ${y.saat} ${y.anahtar}`));
    return tamam({ secim: [...secim], once: t.deger.satirlar, plan, adlar, kayitlar: liste, yazilmayan: a.deger.yazilmayan, tablo: t.deger.ham });
  }

  /** The record's calendar cell as the store holds it now; null when the record can not be found. */
  function hucre(m: Magaza, k: OnizlemeKaydi): string | null {
    if (k.tur === "durusma") {
      const dep = depoKur(m);
      const h = dep.ok ? durusmaBul(dep.deger, k.kayitNo) : undefined;
      return h ? metin(h.kayit, "takvim") : null;
    }
    if (k.tur === "sure") {
      const s = sureDeposuKur(m, "");
      const x = s.ok ? s.deger.sureler.find((y) => y.kayitNo === k.kayitNo) : undefined;
      return x ? (x.takvim ?? "") : null;
    }
    const d = kayitDeposuKur(m, "", "");
    const x = d.ok ? gorevBul(d.deger, k.kayitNo) : undefined;
    return x ? (x.takvimKimligi ?? "") : null;
  }

  /** `ilerleme` is what has happened so far; it is what a stop reports. */
  async function adimlar(onizleme: TakvimOnizlemesi, ekle: ReadonlySet<string>, ilerleme: Ilerleme): Promise<TakvimUygulama> {
    const birak = onizleme.kayitlar.filter((k) => !ekle.has(k.anahtar));
    ilerleme.toplam = birak.length;
    const dur = (asama: Asama, neden: DurmaNedeni): TakvimUygulama => ({ durum: "durdu", neden, ...ilerleme, asama });

    if (g.bekleyenSayisi() > 0) return dur("hazirlik", "bekleyen");
    // look again: what the person saw must still be what there is
    const simdi = await onizle(onizleme.secim);
    if (!simdi.ok) return dur("hazirlik", simdi.kod);
    if (imza(simdi.deger) !== imza(onizleme)) return dur("hazirlik", "degisti");

    // (1) every date that is left alone says so on its own record
    ilerleme.asama = "isaretleme";
    for (const k of birak) {
      const m = g.magaza();
      const eski = m ? hucre(m, k) : null;
      if (eski === null) return dur("isaretleme", "degisti");
      const ortak = { komutId: g.komutNo(), durum: "yok", kisiler: takvimHucresiOku(eski).kisiler };
      const r = k.tur === "durusma" ? await g.komut("durusmaTakvimSecimiYaz", { ...ortak, kayitNo: k.kayitNo }) : k.tur === "sure" ? await g.komut("sureTakvimSecimiYaz", { ...ortak, kayitNo: k.kayitNo }) : await g.komut("gorevTakvimSecimiYaz", { ...ortak, gorev: k.kayitNo });
      const y = r.yanit;
      // "nothing to change" means the cell already says it; the read below makes sure
      if (y.durum !== "yazildi" && !(y.durum === "reddedildi" && y.kod === "degisiklik_yok")) return dur("isaretleme", y.durum === "cakisma" ? "cakisma" : y.kod);
      ilerleme.isaretlenen++;
    }
    const sonra = await g.tazeOku();
    if (!sonra.ok) return dur("isaretleme", sonra.kod);
    if (birak.some((k) => takvimHucresiOku(hucre(sonra.deger, k) ?? "").durum !== "yok")) return dur("isaretleme", "degisti");
    // a record that came in meanwhile was not asked about
    const bag = sonra.deger.baglanti;
    if (!bag) return dur("isaretleme", "bagli_degil");
    const hedef = takvimBaglamasi(simdi.deger.plan.satirlar);
    const yeni = takvimAdaylari({ ...sonra.deger, baglanti: { ...bag, takvimler: hedef.takvimler, saltOkunur: hedef.saltOkunur } }, g.bugun());
    if (!yeni.ok) return dur("isaretleme", yeni.kod);
    const bilinen = new Set(onizleme.kayitlar.map((k) => k.anahtar));
    const k2 = await kaynak();
    if (!k2.ok) return dur("isaretleme", k2.kod);
    const eksik = await girisiOlmayanlar(k2.deger.plug, yeni.deger.adaylar.filter((x) => !bilinen.has(x.anahtar)));
    if (!eksik.ok) return dur("isaretleme", eksik.kod);
    if (eksik.deger.length > 0) return dur("isaretleme", "degisti");

    // (2) TAKVİMLER in one write, refused if the tab is no longer as it was shown
    ilerleme.asama = "baglama";
    const t = await tabloOku(k2.deger.sheets, baglantiKimligi());
    if (!t.ok) return dur("baglama", t.kod);
    const hucreler = yazimlar(simdi.deger.once, simdi.deger.plan, t.deger.sutun);
    if (hucreler.length > 0) {
      const y = await k2.deger.sheets.yazCok(baglantiKimligi(), hucreler, { araliklar: [OKUMA], deger: [simdi.deger.tablo] });
      if (!y.ok) return dur("baglama", y.kod);
    }
    ilerleme.baglandi = hucreler.length > 0;

    // (3) the page takes the new calendars, with the records read after them
    ilerleme.asama = "yenileme";
    const son = await g.tazeOku();
    if (!son.ok) return dur("yenileme", son.kod);
    const okunan = await tabloOku(k2.deger.sheets, baglantiKimligi());
    if (!okunan.ok) return dur("yenileme", okunan.kod);
    if (JSON.stringify(okunan.deger.satirlar) !== JSON.stringify(simdi.deger.plan.satirlar)) return dur("yenileme", "degisti");

    // (4) the calendars are made equal to the records
    const takvim = await g.onar();
    return { durum: "tamam", eklenecek: onizleme.kayitlar.length - birak.length, birakilan: birak.length, takvim };
  }

  async function uygula(onizleme: TakvimOnizlemesi, ekle: readonly string[]): Promise<TakvimUygulama> {
    const ilerleme: Ilerleme = { asama: "hazirlik", isaretlenen: 0, toplam: 0, baglandi: false };
    if (uygulaniyor) return { durum: "durdu", neden: "mesgul", ...ilerleme };
    uygulaniyor = true;
    try {
      return await adimlar(onizleme, new Set(ekle), ilerleme);
    } catch {
      return { durum: "durdu", neden: "baglanti_yok", ...ilerleme };
    } finally {
      uygulaniyor = false;
    }
  }

  return { durum, onizle, uygula };
}

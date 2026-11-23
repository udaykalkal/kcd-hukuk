import type { HataKodu } from "../cekirdek/hata";
import type { Deger } from "../cekirdek/kayit";
import { baslikNorm } from "../cekirdek/metin";
import type { Sonuc } from "../cekirdek/yanit";
import { tamam } from "../cekirdek/yanit";
import { sekmeAdi } from "../google/a1";
import type { DosyaYapisi, SekmeYapisi, SheetsPlug } from "../google/sheets";
import { BILINEN_ADIM_IDLERI, BITEN_TUR, DUZEN_ADIMLARI, birimId, sonucTuruKurali, type DuzenAdim, type DuzenDosya } from "../sema/duzen";
import { DUZEN_ANAHTARI, SEKME_ANAHTARI, istek, kaydiOku, kaydiYaz, koruAciklamasi, sekmeIsareti } from "./duzenIstek";

/**
 * The format run (docs/sozlesme/genel.md §10). Plan first, no write; then one step at a time, each step one batch that
 * also carries its `kcd-duzen` record, each proved by a read-back: the effect is there, no existing heading moved and
 * no existing cell changed. A step that cannot be applied is "elle bakılmalı" and blocks only itself. Nothing is deleted.
 */
export interface DuzenSekmeGirdi {
  sekmeId: number;
  /** The tab's title right now. */
  baslik: string;
  /** Folded kind word of the tab (`DAVALAR`, `BITEN`, …). */
  tur: string;
  baslikSatiri: number;
  veriBaslangici: number;
  /** The headings the kayıt-no column may carry (`<büro> NO`, `KAYIT NO`, an alias). */
  kayitBasliklari: readonly string[];
}

export interface DuzenDosyaGirdi {
  dosya: DuzenDosya;
  dosyaId: string;
  sekmeler: readonly DuzenSekmeGirdi[];
  /** The main büro's code, for `<büro> NO` of a new tab. */
  anaBuro: string;
  /** Active team names, for a dropdown that lists them. */
  ekip: readonly string[];
}

export type BirimDurumu = "uygulanmis" | "kaydedilecek" | "uygulanacak" | "elle" | "kosullu";

export interface Birim {
  adim: DuzenAdim;
  sekme: DuzenSekmeGirdi | null;
  /** `<step id>@<tab role>`. */
  birim: string;
  durum: BirimDurumu;
  neden: string | null;
}

export interface DosyaPlani {
  girdi: DuzenDosyaGirdi;
  birimler: Birim[];
  /** Units in `kcd-duzen` whose step this program does not know: written by a newer version, the file stays read-only. */
  yeniSurum: string[];
  /** The file is not tr_TR / Europe/Istanbul: no step is applied (§10.1). */
  dilYanlis: boolean;
}

export type BirimSonuc = { birim: string; sonuc: "uygulandi" | "kaydedildi" | "zatenVar" | "elle" | "hata"; neden: string | null };

const TAB_ARALIK = "BZ";

/** The tab's role in a unit: the kind in lower case; a year tab carries its year (`biten:2026`). */
export function sekmeRolu(s: DuzenSekmeGirdi): string {
  const yil = /(\d{4})/.exec(s.baslik)?.[1];
  return s.tur === BITEN_TUR && yil ? `biten:${yil}` : s.tur.toLowerCase();
}

interface Tab {
  grid: Deger[][];
  basliklar: string[];
  yapi: SekmeYapisi | undefined;
}

function sutunlar(basliklar: readonly string[], aranan: readonly string[]): number[] {
  const hedef = new Set(aranan.map((a) => baslikNorm(a)));
  const bulunan: number[] = [];
  basliklar.forEach((b, i) => {
    if (hedef.has(baslikNorm(b))) bulunan.push(i);
  });
  return bulunan;
}

function sagUc(basliklar: readonly string[]): number {
  for (let i = basliklar.length - 1; i >= 0; i--) if (String(basliklar[i] ?? "").trim() !== "") return i + 1;
  return 0;
}

function doldurulacak(adim: Extract<DuzenAdim, { tur: "geriDoldur" }>, tab: Tab, sekme: DuzenSekmeGirdi): { satir: number; sutun: number; deger: string }[] {
  const hedef = sutunlar(tab.basliklar, [adim.hedef])[0];
  const kaynak = sutunlar(tab.basliklar, [adim.kaynak])[0];
  if (hedef === undefined || kaynak === undefined) return [];
  const cikti: { satir: number; sutun: number; deger: string }[] = [];
  for (let i = sekme.veriBaslangici - sekme.baslikSatiri; i < tab.grid.length; i++) {
    const satir = tab.grid[i] ?? [];
    if (String(satir[hedef] ?? "").trim() !== "") continue;
    const d = sonucTuruKurali(String(satir[kaynak] ?? ""));
    if (d) cikti.push({ satir: sekme.baslikSatiri + i, sutun: hedef, deger: d });
  }
  return cikti;
}

function tani(adim: DuzenAdim, sekme: DuzenSekmeGirdi | null, tab: Tab | null, yapi: DosyaYapisi, kayit: ReadonlySet<string>, girdi: DuzenDosyaGirdi): { durum: BirimDurumu; neden: string | null } {
  const rol = adim.tur === "sekmeEkle" ? adim.sekmeler[0]?.toLowerCase() ?? "" : sekme ? sekmeRolu(sekme) : "";
  const id = birimId(adim.id, rol);
  const kayitli = kayit.has(id);
  const var_ = (): { durum: BirimDurumu; neden: string | null } => ({ durum: kayitli ? "uygulanmis" : "kaydedilecek", neden: null });
  if (adim.kosullu === "probe" || adim.tur === "gizliKimlik") return { durum: "kosullu", neden: "Phase 0 probe sonucu bekleniyor" };
  if (adim.kosullu === "onay") return { durum: "kosullu", neden: "Hukukçu onayı bekleniyor" };

  if (adim.tur === "sekmeEkle") {
    const bagli = girdi.sekmeler.some((s) => s.tur === adim.sekmeler[0]);
    const isaretli = yapi.sekmeler.some((s) => sekmeIsareti(s) === rol);
    if (bagli || isaretli) return var_();
    if (yapi.sekmeler.some((s) => baslikNorm(s.ad) === baslikNorm(adim.sekmeAd))) return { durum: "elle", neden: "Aynı adlı sekme var ama bağlantı dosyasına ve kcd-sekme işaretine bağlı değil" };
    return { durum: "uygulanacak", neden: null };
  }
  if (!sekme || !tab) return { durum: "elle", neden: "Sekme okunamadı" };

  if (adim.tur === "bicim") return tab.yapi && tab.yapi.donukSatir >= sekme.baslikSatiri ? var_() : { durum: "uygulanacak", neden: null };

  if (adim.tur === "sutunEkle") {
    const b = sutunlar(tab.basliklar, [adim.baslik, ...(adim.takma ?? [])]);
    if (b.length > 1) return { durum: "elle", neden: `Başlık iki kez geçiyor: ${adim.baslik}` };
    return b.length === 1 ? var_() : { durum: "uygulanacak", neden: null };
  }
  if (adim.tur === "dogrulamaKur") {
    const b = sutunlar(tab.basliklar, [adim.baslik]);
    if (b.length !== 1) return { durum: "elle", neden: `Sütun yok ya da iki kez var: ${adim.baslik}` };
    return tab.yapi?.dogrulamalar.some((d) => d.sutun === b[0] && d.liste) ? var_() : { durum: "uygulanacak", neden: null };
  }
  if (adim.tur === "korumaKur") {
    const hedefler = adim.basliklar.flatMap((h) => sutunlar(tab.basliklar, h === "<büro> NO" ? sekme.kayitBasliklari : [h]));
    const korunmamis = hedefler.filter((c) => !tab.yapi?.korumalar.some((k) => k.yalnizUyari && k.aciklama.startsWith(`${DUZEN_ANAHTARI}: `) && k.baslangicSutun <= c && c < k.bitisSutun));
    return korunmamis.length === 0 ? var_() : { durum: "uygulanacak", neden: null };
  }
  if (adim.tur === "geriDoldur") return doldurulacak(adim, tab, sekme).length === 0 ? var_() : { durum: "uygulanacak", neden: null };
  return { durum: "elle", neden: "Bilinmeyen adım türü" };
}

async function dosyaOku(sheets: SheetsPlug, g: DuzenDosyaGirdi): Promise<Sonuc<{ yapi: DosyaYapisi; sekmeler: Map<number, Tab>; dilYanlis: boolean }>> {
  const b = await sheets.bilgi(g.dosyaId);
  if (!b.ok) return b;
  const yapi = await sheets.yapi(g.dosyaId);
  if (!yapi.ok) return yapi;
  const okunacak = g.sekmeler.filter((s) => b.deger.sekmeler.some((x) => x.sekmeId === s.sekmeId));
  const o = okunacak.length ? await sheets.okuCok(g.dosyaId, okunacak.map((s) => `${sekmeAdi(s.baslik)}!A${s.baslikSatiri}:${TAB_ARALIK}`)) : null;
  if (o && !o.ok) return o;
  const sekmeler = new Map<number, Tab>();
  okunacak.forEach((s, i) => {
    const grid = o?.ok ? (o.deger[i] ?? []) : [];
    sekmeler.set(s.sekmeId, { grid, basliklar: (grid[0] ?? []).map((h) => String(h ?? "")), yapi: yapi.deger.sekmeler.find((x) => x.sekmeId === s.sekmeId) });
  });
  const dilYanlis = (b.deger.locale !== undefined && b.deger.locale !== "tr_TR") || (b.deger.saatDilimi !== undefined && b.deger.saatDilimi !== "Europe/Istanbul");
  return tamam({ yapi: yapi.deger, sekmeler, dilYanlis });
}

/** What the run would do in one file. Reads, never writes. */
export async function duzenPlanla(sheets: SheetsPlug, g: DuzenDosyaGirdi): Promise<Sonuc<DosyaPlani>> {
  const o = await dosyaOku(sheets, g);
  if (!o.ok) return o;
  const kayit = new Set(kaydiOku(o.deger.yapi.meta[DUZEN_ANAHTARI]));
  const yeniSurum = [...kayit].filter((b) => !BILINEN_ADIM_IDLERI.has(b.split("@")[0] ?? ""));
  const birimler: Birim[] = [];
  for (const adim of DUZEN_ADIMLARI) {
    if (adim.dosya !== g.dosya) continue;
    if (adim.tur === "sekmeEkle") {
      const t = tani(adim, null, null, o.deger.yapi, kayit, g);
      birimler.push({ adim, sekme: null, birim: birimId(adim.id, adim.sekmeler[0]?.toLowerCase() ?? ""), ...t });
      continue;
    }
    for (const s of g.sekmeler.filter((x) => adim.sekmeler.includes(x.tur))) {
      const t = tani(adim, s, o.deger.sekmeler.get(s.sekmeId) ?? null, o.deger.yapi, kayit, g);
      birimler.push({ adim, sekme: s, birim: birimId(adim.id, sekmeRolu(s)), ...t });
    }
  }
  return tamam({ girdi: g, birimler, yeniSurum, dilYanlis: o.deger.dilYanlis });
}

function istekler(b: Birim, tab: Tab | null, g: DuzenDosyaGirdi, yeniSekmeId: number): object[] | string {
  const a = b.adim;
  const s = b.sekme;
  if (a.tur === "sekmeEkle") {
    const basliklar = a.basliklar.map((h) => (h === "<büro> NO" ? `${g.anaBuro} NO` : h));
    return [istek.sekmeEkle(yeniSekmeId, a.sekmeAd), istek.baslikYaz(yeniSekmeId, 1, 0, basliklar), istek.metaOlustur(SEKME_ANAHTARI, JSON.stringify({ rol: a.sekmeler[0]?.toLowerCase() ?? "" }), yeniSekmeId)];
  }
  if (!s || !tab) return "Sekme okunamadı";
  if (a.tur === "bicim") return [istek.sabitle(s.sekmeId, s.baslikSatiri)];
  if (a.tur === "sutunEkle") {
    const sutun = sagUc(tab.basliklar);
    const liste = a.liste === "ekip" ? g.ekip : a.liste;
    const r: object[] = [];
    const sayisi = tab.yapi?.sutunSayisi ?? 0;
    if (sutun >= sayisi) r.push(istek.sutunUzat(s.sekmeId, sutun - sayisi + 1));
    r.push(istek.baslikYaz(s.sekmeId, s.baslikSatiri, sutun, [a.baslik]), istek.bicim(s.sekmeId, s.veriBaslangici, sutun, a.bicim));
    if (liste && liste.length) r.push(istek.acilirListe(s.sekmeId, s.veriBaslangici, sutun, liste, a.sert === true));
    return r;
  }
  if (a.tur === "dogrulamaKur") {
    const c = sutunlar(tab.basliklar, [a.baslik])[0];
    return c === undefined ? "Sütun yok" : [istek.acilirListe(s.sekmeId, s.veriBaslangici, c, a.liste, false)];
  }
  if (a.tur === "korumaKur") {
    const hedefler = [...new Set(a.basliklar.flatMap((h) => sutunlar(tab.basliklar, h === "<büro> NO" ? s.kayitBasliklari : [h])))];
    return hedefler
      .filter((c) => !tab.yapi?.korumalar.some((k) => k.yalnizUyari && k.aciklama.startsWith(`${DUZEN_ANAHTARI}: `) && k.baslangicSutun <= c && c < k.bitisSutun))
      .map((c) => istek.koruma(s.sekmeId, c, koruAciklamasi(a.id)));
  }
  if (a.tur === "geriDoldur") return doldurulacak(a, tab, s).map((h) => istek.hucreYaz(s.sekmeId, h.satir, h.sutun, h.deger));
  return "Bu adım uygulanamaz";
}

function degismediMi(once: Tab, sonra: Tab, izinli: ReadonlySet<string>): boolean {
  for (let i = 0; i < once.grid.length; i++) {
    const a = once.grid[i] ?? [];
    const b = sonra.grid[i] ?? [];
    for (let j = 0; j < a.length; j++) {
      const x = String(a[j] ?? "");
      if (x === "") continue; // an empty cell may be filled by a back-fill step
      if (String(b[j] ?? "") !== x && !izinli.has(`${i}:${j}`)) return false;
    }
  }
  return true;
}

/**
 * Applies the steps of one file, in order, one batch per step, each followed by a read-back. The caller has had a named
 * person confirm the plan. A refused or unproven step stops only itself.
 */
export async function duzenUygula(sheets: SheetsPlug, plan: DosyaPlani, yeniKimlik: () => number): Promise<{ sonuclar: BirimSonuc[]; red?: HataKodu }> {
  const g = plan.girdi;
  const sonuclar: BirimSonuc[] = [];
  if (plan.dilYanlis || plan.yeniSurum.length) return { sonuclar: plan.birimler.map((b) => ({ birim: b.birim, sonuc: "elle" as const, neden: plan.dilYanlis ? "Dosyanın dili tr_TR değil" : "Dosya daha yeni bir sürümle düzenlenmiş" })) };
  const ilk = await dosyaOku(sheets, g);
  if (!ilk.ok) return { sonuclar, red: ilk.kod };
  const kayit = new Set(kaydiOku(ilk.deger.yapi.meta[DUZEN_ANAHTARI]));
  let kayitVar = DUZEN_ANAHTARI in ilk.deger.yapi.meta;
  let yeniSekmeler: DuzenSekmeGirdi[] = [];

  for (const b of plan.birimler) {
    if (b.durum === "kosullu") continue;
    if (b.durum === "elle") {
      sonuclar.push({ birim: b.birim, sonuc: "elle", neden: b.neden });
      continue;
    }
    // look again right before the step: the sheet may have moved since the plan
    const g2 = { ...g, sekmeler: [...g.sekmeler, ...yeniSekmeler] };
    const simdi = await dosyaOku(sheets, g2);
    if (!simdi.ok) return { sonuclar, red: simdi.kod };
    const tab = b.sekme ? (simdi.deger.sekmeler.get(b.sekme.sekmeId) ?? null) : null;
    const t = tani(b.adim, b.sekme, tab, simdi.deger.yapi, kayit, g2);
    if (t.durum === "uygulanmis") {
      sonuclar.push({ birim: b.birim, sonuc: "zatenVar", neden: null });
      continue;
    }
    if (t.durum === "elle" || t.durum === "kosullu") {
      sonuclar.push({ birim: b.birim, sonuc: "elle", neden: t.neden });
      continue;
    }
    const yeniId = yeniKimlik();
    const adimlar = t.durum === "uygulanacak" ? istekler(b, tab, g2, yeniId) : [];
    if (typeof adimlar === "string") {
      sonuclar.push({ birim: b.birim, sonuc: "elle", neden: adimlar });
      continue;
    }
    const yeniKayit = new Set(kayit).add(b.birim);
    const kayitIstegi = kayitVar ? istek.metaGuncelle(DUZEN_ANAHTARI, kaydiYaz(yeniKayit)) : istek.metaOlustur(DUZEN_ANAHTARI, kaydiYaz(yeniKayit));
    const y = await sheets.duzenle(g.dosyaId, [...adimlar, kayitIstegi]);
    if (!y.ok) {
      sonuclar.push({ birim: b.birim, sonuc: "hata", neden: y.kod });
      continue;
    }
    kayit.add(b.birim);
    kayitVar = true;
    if (b.adim.tur === "sekmeEkle" && b.adim.sekmeler[0]) yeniSekmeler = [...yeniSekmeler, { sekmeId: yeniId, baslik: b.adim.sekmeAd, tur: b.adim.sekmeler[0], baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: [`${g.anaBuro} NO`] }];

    // read-back: the effect is there, nothing that existed has moved or changed
    const g3 = { ...g, sekmeler: [...g.sekmeler, ...yeniSekmeler] };
    const sonra = await dosyaOku(sheets, g3);
    if (!sonra.ok) {
      sonuclar.push({ birim: b.birim, sonuc: "hata", neden: sonra.kod });
      continue;
    }
    const tabSonra = b.sekme ? (sonra.deger.sekmeler.get(b.sekme.sekmeId) ?? null) : null;
    const izinli = new Set<string>();
    if (b.adim.tur === "geriDoldur" && b.sekme && tab) for (const h of doldurulacak(b.adim, tab, b.sekme)) izinli.add(`${h.satir - b.sekme.baslikSatiri}:${h.sutun}`);
    const korundu = !tab || !tabSonra || (tabSonra.basliklar.slice(0, tab.basliklar.length).join("\u0001") === tab.basliklar.join("\u0001") && degismediMi(tab, tabSonra, izinli));
    const etki = tani(b.adim, b.sekme, tabSonra, sonra.deger.yapi, kayit, g3).durum === "uygulanmis";
    sonuclar.push(korundu && etki ? { birim: b.birim, sonuc: t.durum === "kaydedilecek" ? "kaydedildi" : "uygulandi", neden: null } : { birim: b.birim, sonuc: "hata", neden: korundu ? "Etki okunamadı" : "Var olan bir hücre ya da başlık değişti" });
  }
  return { sonuclar };
}


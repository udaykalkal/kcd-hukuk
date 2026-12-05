import type { HataKodu } from "../cekirdek/hata";
import type { Deger, RowRef } from "../cekirdek/kayit";
import { kayitAnahtari, numaraParcala, sonrakiNumara } from "../cekirdek/kayit";
import { tamam, type Cakisma, type Red, type Sonuc, type Yanit } from "../cekirdek/yanit";
import { sutunAd } from "../google/a1";
import type { Beklenen, SheetsPlug } from "../google/sheets";
import { GERI_GETIRILDI, SILINEN_ALAN, SILINEN_SEKME_AD } from "../sema/silinen";
import { kanonik, karsilastirilir } from "./hucre";
import type { Adim, Plan } from "./plan";
import { adres, anlikKur, hucre, kimlikParcasi, satirAnahtari, sekmeleriOku, type SekmeAnlik, type SekmeBaglami } from "./sekmeOku";
import { araliklar, type Duzenleme } from "./duzenleme";
import { ozelAdimlar } from "./ozelAdimlar";
import { izgaraYeterli } from "./izgara";
import { istegeBagli, sutunuAc } from "./istegeBagliSutun";

export type { SekmeBaglami };

/** How the executor finds a tab. The session builds it from the connection file. */
export interface YurutucuBaglami {
  sekme(dosya: string, sekmeId: number): SekmeBaglami | null;
  /** The file's SİLİNENLER tab: retired numbers live there, and a removal copies a row into it. */
  silinen(dosya: string): SekmeBaglami | null;
  /** A file that keeps no removal log and never deletes a row (the connection file): a new row needs no SİLİNENLER to check. */
  silinenYok?(dosya: string): boolean;
  /** The cells of a tab as the session read them (from row 1), or null. Asked only for a file named in `YurutucuGirdi.taze`. */
  ham?(dosya: string, sekmeId: number): Deger[][] | null;
}

export interface YurutucuGirdi {
  plan: Plan;
  sheets: SheetsPlug;
  baglam: YurutucuBaglami;
  /**
   * Files the caller read in full a moment ago, for this very command (the number a new record takes comes from that read).
   * The first look at such a file uses that read instead of asking again; the re-read right before the write is never skipped,
   * so a cell changed since is still found there. A second run of the plan (a retry) always reads again.
   */
  taze?: ReadonlySet<string>;
  /**
   * Called with every tab the read-back of a file read (its cells from the heading row down) once that file's write was proved:
   * the caller refreshes its screens from these cells and need not read the file again.
   */
  geriOkuma?: (dosya: string, sekmeId: number, grid: Deger[][]) => void;
}

interface Siniflama {
  /** The tabs as read for this classification; the write step needs their heading map and kayıt column. */
  anlik?: Map<number, SekmeAnlik>;
  duzenlemeler: Duzenleme[];
  cakismalar: Cakisma[];
  red?: Red;
  /** The read failed (quota, network): wait, do not refuse. */
  bekle?: HataKodu;
}

type DosyaSonuc =
  | { durum: "yazildi"; yazilan: number }
  | { durum: "cakisma"; cakismalar: Cakisma[] }
  | { durum: "reddedildi"; red: Red }
  | { durum: "bekliyor"; kod: HataKodu; yazilan: number };

const DENEME = 3;
const hata = (kod: HataKodu, p?: Record<string, string>): Red => (p ? { kod, p } : { kod });

export function dosyaAnahtari(a: Adim): string {
  return a.tur === "yaz" || a.tur === "sil" || a.tur === "tasi" ? a.ref.dosya : a.tur === "ekle" ? a.sekme.dosya : a.dosya;
}

function tarihMetni(at: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(at);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : at;
}

function ozet(a: SekmeAnlik, satir: number): string {
  const parcalar: string[] = [];
  for (const [alan, kol] of [...a.kolon.entries()].sort((x, y) => x[1] - y[1])) {
    const t = a.sb.alanlar.find((x) => x.alan === alan);
    if (t?.yazar === "program" || alan === a.sb.kayitAlani) continue;
    const v = String(hucre(a, satir, kol) ?? "").trim();
    if (!v) continue;
    parcalar.push(`${t?.basliklar[0] ?? alan}: ${v.slice(0, 40)}`);
    if (parcalar.length === 4) break;
  }
  return parcalar.join(" · ");
}

function tanim(sb: SekmeBaglami, alan: string) {
  return sb.alanlar.find((x) => x.alan === alan);
}

/** Folds repeated cells of one row: the first `once` stays, the last `sonra` wins (same field twice → last wins). */
function hucreleriBirlestir(adimlar: readonly Extract<Adim, { tur: "yaz" }>[]): Map<string, { ref: RowRef; alan: string; once: Deger; sonra: Deger }> {
  const m = new Map<string, { ref: RowRef; alan: string; once: Deger; sonra: Deger }>();
  for (const a of adimlar) {
    for (const h of a.hucreler) {
      const k = `${a.ref.dosya}|${a.ref.sekmeId}|${kayitAnahtari(a.ref.kayitNo)}|${h.alan}`;
      const var_ = m.get(k);
      m.set(k, { ref: a.ref, alan: h.alan, once: var_ ? var_.once : h.once, sonra: h.sonra });
    }
  }
  return m;
}

async function siniflandir(sheets: SheetsPlug, baglam: YurutucuBaglami, plan: Plan, dosya: string, adimlar: readonly Adim[], taze = false): Promise<Siniflama> {
  const cikti: Siniflama = { duzenlemeler: [], cakismalar: [] };
  const sekmeler = new Map<number, SekmeBaglami>();
  const gerek = (id: number) => {
    const sb = baglam.sekme(dosya, id);
    if (sb) sekmeler.set(id, sb);
    return sb;
  };
  let silinenGerek = false;
  let silinenSart = false;
  for (const a of adimlar) {
    if (a.tur === "yaz" || a.tur === "sil") {
      if (!gerek(a.ref.sekmeId)) return { ...cikti, red: hata("bagli_degil") };
      if (a.tur === "sil" && a.mod === "silinenler") silinenGerek = silinenSart = true;
    } else if (a.tur === "ekle") {
      if (!gerek(a.sekme.sekmeId)) return { ...cikti, red: hata("bagli_degil") };
      silinenGerek = true;
      if (!baglam.silinenYok?.(dosya)) silinenSart = true;
    } else if (a.tur === "hucre") {
      if (!gerek(a.sekmeId)) return { ...cikti, red: hata("bagli_degil") };
    } else {
      return { ...cikti, red: hata("adim_desteklenmiyor", { adim: a.tur }) };
    }
  }
  const silinenSb = silinenGerek ? baglam.silinen(dosya) : null;
  if (silinenSart && !silinenSb) return { ...cikti, red: hata("salt_okunur", { sekme: SILINEN_SEKME_AD }) };
  const okunacak = [...sekmeler.values(), ...(silinenSb ? [silinenSb] : [])];
  const o = await sekmeleriOkuTaze(sheets, baglam, dosya, okunacak, taze);
  if (!o.ok) return { ...cikti, bekle: o.kod };
  const anlik = new Map(o.deger.map((x) => [x.sb.sekmeId, x] as const));
  cikti.anlik = anlik;
  const silinen = silinenSb ? anlik.get(silinenSb.sekmeId) : undefined;
  for (const x of o.deger) if (x.yinelenen || (x.kayitKol === null && x.sb.izgara !== true)) return { ...cikti, red: hata("salt_okunur", { sekme: x.sb.ad }) };
  const emekli = (no: string): boolean => !!silinen && !no.includes("/") && silinen.satirlar.has(kayitAnahtari(no));
  const eklenenSatir = new Map<number, number>();
  let silinenSatir = silinen ? silinen.sonNumarali : 0;
  if (silinen) {
    // an append-only log: the next free row is after the last row with anything in it
    silinenSatir = silinen.sb.baslikSatiri + Math.max(0, silinen.grid.length - 1);
  }

  const satirBul = (sb: SekmeAnlik, no: string): number | Red => {
    const r = sb.satirlar.get(satirAnahtari(sb.sb, no));
    if (!r) return hata("kayit_yok");
    if (r.length > 1) return hata("salt_okunur", { sekme: sb.sb.ad });
    return r[0] ?? 0;
  };

  // yaz: cells of existing rows
  const yazlar = adimlar.filter((a): a is Extract<Adim, { tur: "yaz" }> => a.tur === "yaz");
  // R-23: a stamp ("son güncelleme") is rewritten with every save; on a retry that has nothing left to write it must not
  // rewind a newer stamp another lawyer left on the row meanwhile. Per row: how many cells were already at their target, and how many still need writing.
  const satirDurumu = new Map<string, { hedefte: number; yazilacak: number }>();
  const bekleyenDamgalar: { e: Duzenleme; anahtar: string; simdiki: Deger; once: Deger }[] = [];
  const satirAnahtariDurum = (r: RowRef): string => `${r.dosya}|${r.sekmeId}|${r.kayitNo}`;
  for (const h of hucreleriBirlestir(yazlar).values()) {
    const a = anlik.get(h.ref.sekmeId);
    if (!a) return { ...cikti, red: hata("bagli_degil") };
    const satir = satirBul(a, h.ref.kayitNo);
    if (typeof satir !== "number") return { ...cikti, red: satir };
    let kol = a.kolon.get(h.alan);
    if (kol === undefined && istegeBagli(a.sb, h.alan)) {
      // an optional column the tab does not have yet: an empty value needs none, a value adds its heading in this very write
      if (kanonik(tanim(a.sb, h.alan)?.tur, h.sonra) === "") continue;
      const bas = sutunuAc(a, h.alan);
      if (bas) cikti.duzenlemeler.push(bas);
      kol = a.kolon.get(h.alan);
    }
    if (kol === undefined) return { ...cikti, red: hata("sutun_yok", { sutun: h.alan }) };
    const t = tanim(a.sb, h.alan);
    const tur = t?.tur;
    const simdiki = hucre(a, satir, kol);
    const sonraK = kanonik(tur, h.sonra);
    const oldu = (e: Duzenleme) => cikti.duzenlemeler.push(e);
    const taban = { tab: a.sb, satir, sutun: kol, alan: h.alan, tur, sonra: h.sonra, beklenen: sonraK, kayitNo: h.ref.kayitNo, kimlik: "numara" as const, yeni: false, ref: h.ref };
    const durum = satirDurumu.get(satirAnahtariDurum(h.ref)) ?? { hedefte: 0, yazilacak: 0 };
    satirDurumu.set(satirAnahtariDurum(h.ref), durum);
    if (karsilastirilir(tur)) {
      const k = kanonik(tur, simdiki);
      if (k === sonraK) {
        durum.hedefte++;
        continue; // already applied: a retry finds the target value and writes nothing
      }
      if (k !== kanonik(tur, h.once)) {
        cikti.cakismalar.push({ ref: h.ref, alan: h.alan, tablodaki: simdiki, benimki: h.sonra });
        continue;
      }
      durum.yazilacak++;
      oldu({ ...taban, eski: k });
    } else if (tur === "damga") {
      bekleyenDamgalar.push({ e: { ...taban, eski: kanonik(tur, simdiki) }, anahtar: satirAnahtariDurum(h.ref), simdiki, once: h.once });
    } else {
      oldu({ ...taban, eski: kanonik(tur, simdiki) });
    }
  }
  for (const b of bekleyenDamgalar) {
    const durum = satirDurumu.get(b.anahtar);
    const yeniDamga = kanonik("damga", b.simdiki) !== "" && kanonik("damga", b.simdiki) !== kanonik("damga", b.once);
    if (durum && durum.hedefte > 0 && durum.yazilacak === 0 && yeniDamga) continue; // a retry with nothing left to write: the newer stamp stays
    cikti.duzenlemeler.push(b.e);
  }

  // ekle: a new row after the last numbered row, never an append
  const gunlukIdleri = new Map<number, string[]>();
  for (const a0 of adimlar) {
    if (a0.tur !== "ekle") continue;
    const t = anlik.get(a0.sekme.sekmeId);
    if (!t || t.kayitKol === null) return { ...cikti, red: hata("bagli_degil") };
    let a = a0;
    let var_ = t.satirlar.get(satirAnahtari(t.sb, a.kayitNo));
    // An activity line never clashes and never blocks the real change: when its id is taken by a row of other content
    // (another command took the same number while this plan waited), it is written under the next free id instead.
    if (a0.gunluk && (var_ || emekli(a0.kayitNo))) {
      const uyumlu = var_?.length === 1 && Object.entries(a0.degerler).every(([alan, v]) => {
        const tur = tanim(t.sb, alan)?.tur;
        const s = kanonik(tur, hucre(t, var_?.[0] ?? 0, t.kolon.get(alan) ?? 0));
        return s === "" || s === kanonik(tur, v);
      });
      const parca = numaraParcala(a0.kayitNo);
      if (!uyumlu && parca) {
        const kimlikAlani = t.sb.kayitAlani;
        // the same line may already stand under another id (an earlier attempt that was not read back)
        const baskaSatirda = [...t.satirlar.values()].some((r) => r.length === 1 && Object.entries(a0.degerler).every(([alan, v]) => alan === kimlikAlani || kanonik(tanim(t.sb, alan)?.tur, hucre(t, r[0] ?? 0, t.kolon.get(alan) ?? 0)) === kanonik(tanim(t.sb, alan)?.tur, v)));
        if (baskaSatirda) continue;
        const yeni = sonrakiNumara([...t.satirlar.keys(), ...(silinen ? silinen.satirlar.keys() : []), ...(gunlukIdleri.get(t.sb.sekmeId) ?? [])], parca.onek, parca.etiket);
        gunlukIdleri.set(t.sb.sekmeId, [...(gunlukIdleri.get(t.sb.sekmeId) ?? []), yeni]);
        a = { ...a0, kayitNo: yeni as typeof a0.kayitNo, degerler: kimlikAlani in a0.degerler ? { ...a0.degerler, [kimlikAlani]: yeni } : a0.degerler };
        var_ = undefined;
      }
    }
    const istenen: [string, Deger][] = [];
    for (const [alan, v] of Object.entries(a.degerler)) {
      if (!t.kolon.has(alan) && istegeBagli(t.sb, alan)) {
        if (kanonik(tanim(t.sb, alan)?.tur, v) === "") continue;
        const bas = sutunuAc(t, alan);
        if (bas) cikti.duzenlemeler.push(bas);
      }
      if (!t.kolon.has(alan)) return { ...cikti, red: hata("sutun_yok", { sutun: alan }) };
      istenen.push([alan, v]);
    }
    if (var_ || emekli(a.kayitNo)) {
      const kayitAlan = t.sb.kayitAlani;
      const kayitClash = () => cikti.cakismalar.push({ ref: { dosya, sekmeId: a.sekme.sekmeId, kayitNo: a.kayitNo }, alan: kayitAlan, tablodaki: a.kayitNo, benimki: a.kayitNo });
      if (!var_ || var_.length !== 1) {
        kayitClash();
        continue;
      }
      // present: the same cells are already applied, an empty cell is what an interrupted earlier attempt did not reach and
      // is filled now, a different value is a clash (never a second row)
      const satirNo = var_[0] ?? 0;
      const eksik: Duzenleme[] = [];
      let fark = false;
      for (const [alan, v] of istenen) {
        const tur = tanim(t.sb, alan)?.tur;
        const kol = t.kolon.get(alan) ?? 0;
        const simdiki = kanonik(tur, hucre(t, satirNo, kol));
        if (simdiki === kanonik(tur, v)) continue;
        if (simdiki !== "") fark = true;
        else eksik.push({ tab: t.sb, satir: satirNo, sutun: kol, alan, tur, sonra: v, beklenen: kanonik(tur, v), eski: "", kayitNo: a.kayitNo, kimlik: "numara", yeni: false, ref: null });
      }
      if (fark) kayitClash();
      else cikti.duzenlemeler.push(...eksik);
      continue;
    }
    const satir = eklenenSatir.get(a.sekme.sekmeId) ?? t.sonNumarali + 1;
    eklenenSatir.set(a.sekme.sekmeId, satir + 1);
    const [kimlik0 = "", kimlik1 = ""] = a.kayitNo.split("/");
    const kimlikler: [string, Deger][] = t.sb.bilesik ? [[t.sb.bilesik[0], kimlik0], [t.sb.bilesik[1], kimlik1]] : [[t.sb.kayitAlani, a.kayitNo]];
    const hucreler: [string, Deger][] = [...kimlikler, ...istenen.filter(([alan]) => !kimlikler.some(([k]) => k === alan))];
    for (const [alan, v] of hucreler) {
      const kol = t.kolon.get(alan);
      if (kol === undefined) return { ...cikti, red: hata("sutun_yok", { sutun: alan }) };
      const tur = tanim(t.sb, alan)?.tur;
      if (String(hucre(t, satir, kol) ?? "").trim() !== "") {
        cikti.cakismalar.push({ ref: { dosya, sekmeId: a.sekme.sekmeId, kayitNo: a.kayitNo }, alan, tablodaki: hucre(t, satir, kol), benimki: v });
        continue;
      }
      cikti.duzenlemeler.push({ tab: t.sb, satir, sutun: kol, alan, tur, sonra: v, beklenen: kanonik(tur, v), eski: "", kayitNo: a.kayitNo, kimlik: "numara", yeni: true, ref: null });
    }
  }

  const ek = ozelAdimlar(adimlar, anlik, satirBul, dosya, cikti);
  if (ek) return { ...cikti, red: ek };

  // sil (silinenler): copy the whole row into SİLİNENLER; the source row stays
  for (const a of adimlar) {
    if (a.tur !== "sil" || a.mod !== "silinenler" || !silinen) continue;
    const src = anlik.get(a.ref.sekmeId);
    if (!src) return { ...cikti, red: hata("bagli_degil") };
    const satir = satirBul(src, a.ref.kayitNo);
    if (typeof satir !== "number") return { ...cikti, red: satir };
    const neden = a.neden ?? "Silindi";
    const baslangic: string[] = [tarihMetni(plan.at), plan.kim, neden, src.sb.ad, String(satir), a.ref.kayitNo];
    const kopya: Deger[] = (src.grid[satir - src.sb.baslikSatiri] ?? []).map((v) => (v === null || v === undefined ? "" : v));
    const yedi = [...baslangic, ozet(src, satir), ...kopya];
    // already applied: a log row of this number, this source row, this reason and this day
    const eski = silinen.satirlar.get(kayitAnahtari(a.ref.kayitNo)) ?? [];
    // only the latest line of this number counts: removed, brought back and removed again is logged each time
    const sonSatir = eski.length ? Math.max(...eski) : null;
    const var_ = sonSatir !== null && baslangic.every((b, i) => kanonik(undefined, hucre(silinen, sonSatir, i)) === kanonik(undefined, b));
    if (var_) continue;
    const satirNo = silinenSatir + 1;
    silinenSatir = satirNo;
    for (let i = 0; i < yedi.length; i++) {
      const alan = SILINEN_ALAN[i]?.alan ?? `kopya${i}`;
      cikti.duzenlemeler.push({ tab: silinen.sb, satir: satirNo, sutun: i, alan, tur: undefined, sonra: yedi[i] ?? "", beklenen: kanonik(undefined, yedi[i]), eski: "", kayitNo: a.ref.kayitNo, kimlik: "sabit", yeni: true, ref: a.ref });
    }
  }
  return cikti;
}

/** The tabs of one file: from the caller's fresh read when it has them all, else one request for them. */
async function sekmeleriOkuTaze(sheets: SheetsPlug, baglam: YurutucuBaglami, dosya: string, sekmeler: readonly SekmeBaglami[], taze: boolean): Promise<Sonuc<SekmeAnlik[]>> {
  if (taze && baglam.ham) {
    const anlikler: SekmeAnlik[] = [];
    for (const sb of sekmeler) {
      const ham = baglam.ham(dosya, sb.sekmeId);
      if (!ham || ham.length < sb.baslikSatiri) break;
      anlikler.push(anlikKur(sb, ham.slice(sb.baslikSatiri - 1)));
    }
    if (anlikler.length === sekmeler.length) return tamam(anlikler);
  }
  return sekmeleriOku(sheets, sekmeler);
}

const refDe = (e: Duzenleme, dosya: string): RowRef => e.ref ?? { dosya, sekmeId: e.tab.sekmeId, kayitNo: e.kayitNo as RowRef["kayitNo"] };

/**
 * Immediately before the write: every touched cell and the number of its row must still be what this attempt read.
 * A row that now carries another number (a sort), a new row that is no longer free, or a cell someone changed all
 * make the whole file refuse to write.
 */
async function bekcisi(sheets: SheetsPlug, dosya: string, d: readonly Duzenleme[], anlik: Map<number, SekmeAnlik>): Promise<Sonuc2> {
  const aralik: string[] = [];
  for (const e of d) {
    const kk = anlik.get(e.tab.sekmeId)?.kayitKol ?? 0;
    aralik.push(adres(e.tab, e.satir, e.sutun), adres(e.tab, e.satir, kk));
  }
  const s = await sheets.okuCok(dosya, aralik);
  if (!s.ok) return { bekle: s.kod };
  const cakismalar: Cakisma[] = [];
  d.forEach((e, i) => {
    const veri: Deger = s.deger[2 * i]?.[0]?.[0] ?? "";
    const kimlik: Deger = s.deger[2 * i + 1]?.[0]?.[0] ?? "";
    const beklenenKimlik = e.yeni ? "" : kayitAnahtari(kimlikParcasi(e.kayitNo));
    const kimlikAyni = e.izgara === true || kayitAnahtari(String(kimlik ?? "")) === beklenenKimlik;
    const veriAyni = !(karsilastirilir(e.tur) || e.yeni) || kanonik(e.tur, veri) === e.eski;
    if (!kimlikAyni || !veriAyni) cakismalar.push({ ref: refDe(e, dosya), alan: e.alan, tablodaki: veri, benimki: e.sonra });
  });
  return cakismalar.length ? { cakismalar } : { okunan: { araliklar: aralik, deger: s.deger } };
}

interface Sonuc2 {
  cakismalar?: Cakisma[];
  bekle?: HataKodu;
  /** What the guard read, handed to the write so the relay can check it again inside its lock. */
  okunan?: Beklenen;
}

async function dogrula(sheets: SheetsPlug, d: readonly Duzenleme[], dosya: string, bildir?: YurutucuGirdi["geriOkuma"]): Promise<boolean | HataKodu> {
  const tablar = new Map<number, SekmeBaglami>();
  for (const e of d) tablar.set(e.tab.sekmeId, e.tab);
  const o = await sekmeleriOku(sheets, [...tablar.values()]);
  if (!o.ok) return o.kod;
  const anlik = new Map(o.deger.map((x) => [x.sb.sekmeId, x] as const));
  for (const e of d) {
    const a = anlik.get(e.tab.sekmeId);
    if (!a) return false;
    let satir = e.satir;
    if (e.kimlik === "numara" && !e.temizle) {
      const r = a.satirlar.get(satirAnahtari(a.sb, e.kayitNo));
      if (!r || r.length !== 1) return false;
      satir = r[0] ?? 0;
    }
    if (kanonik(e.tur, hucre(a, satir, e.sutun)) !== e.beklenen) return false;
  }
  if (bildir) for (const x of o.deger) bildir(dosya, x.sb.sekmeId, x.grid);
  return true;
}

async function dosyaUygula(g: YurutucuGirdi, dosya: string, adimlar: readonly Adim[], ilk: Siniflama): Promise<DosyaSonuc> {
  let yazilan = 0;
  let sin = ilk;
  for (let deneme = 1; deneme <= DENEME; deneme++) {
    if (deneme > 1) sin = await siniflandir(g.sheets, g.baglam, g.plan, dosya, adimlar);
    if (sin.red) return { durum: "reddedildi", red: sin.red };
    if (sin.bekle) return { durum: "bekliyor", kod: sin.bekle, yazilan };
    if (sin.cakismalar.length) return { durum: "cakisma", cakismalar: sin.cakismalar };
    if (sin.duzenlemeler.length === 0) return { durum: "yazildi", yazilan };

    // only a new row or a copy can need more rows or columns: a plain edit saves the request
    const yer = sin.duzenlemeler.some((e) => e.yeni) ? await izgaraYeterli(g.sheets, dosya, sin.duzenlemeler) : null;
    if (yer) return { durum: "bekliyor", kod: yer, yazilan };

    // the heading map and kayıt column of the tabs come from the classification just made: no second read of the same tabs
    const bek = await bekcisi(g.sheets, dosya, sin.duzenlemeler, sin.anlik ?? new Map());
    if (bek.bekle) return { durum: "bekliyor", kod: bek.bekle, yazilan };
    if (bek.cakismalar) return { durum: "cakisma", cakismalar: bek.cakismalar };

    // the emptying half of a move comes last: a stop in between leaves the row in both tabs, never in neither
    const sirali = [...araliklar(sin.duzenlemeler.filter((e) => !e.temizle)), ...araliklar(sin.duzenlemeler.filter((e) => e.temizle))];
    // one request for the whole file: every cell of this command lands or none does
    const y = await g.sheets.yazCok(dosya, sirali.map((r) => ({ aralik: `${adres(r.tab, r.satir, r.baslangic)}:${sutunAd(r.baslangic + r.degerler.length)}${r.satir}`, degerler: [r.degerler] })), bek.okunan);
    // another device wrote a guarded cell since the guard read: decide again from the cells as they are now
    if (!y.ok && y.kod === "cakisma" && deneme < DENEME) continue;
    if (!y.ok) return { durum: "bekliyor", kod: y.kod, yazilan };
    for (const r of sirali) yazilan += r.degerler.length;
    const d = await dogrula(g.sheets, sin.duzenlemeler, dosya, g.geriOkuma);
    if (d === true) return { durum: "yazildi", yazilan };
    if (typeof d === "string") return { durum: "bekliyor", kod: d, yazilan };
    // read-back did not match: the next attempt decides by cell state (target → done, old → write again, other → conflict)
  }
  return { durum: "bekliyor", kod: "dogrulanamadi", yazilan };
}

/**
 * The one executor (docs/MIMARI.md §4). Per spreadsheet file: read, check every `once`, re-read the touched cells
 * right before writing, write those cells only, read back, and say `yazildi` only when the read-back matches. A
 * conflict in a file writes nothing in that file, and a conflict found before the first write stops every file. A step this executor does not know yet refuses the whole plan
 * before anything is written. Running a plan again is safe: a cell that already holds `sonra` is left alone.
 */
export async function yurut(g: YurutucuGirdi): Promise<Yanit> {
  const komutId = g.plan.komutId;
  if (g.plan.adimlar.length === 0) return { durum: "reddedildi", kod: "degisiklik_yok" };
  const dosyalar = new Map<string, Adim[]>();
  for (const a of g.plan.adimlar) dosyalar.set(dosyaAnahtari(a), [...(dosyalar.get(dosyaAnahtari(a)) ?? []), a]);

  // Refuse before any write: the whole plan must be understood in every file.
  const ilkler = new Map<string, Siniflama>();
  for (const [dosya, adimlar] of dosyalar) {
    const s = await siniflandir(g.sheets, g.baglam, g.plan, dosya, adimlar, g.taze?.has(dosya) === true);
    if (s.red) return { durum: "reddedildi", kod: s.red.kod, ...(s.red.p ? { p: s.red.p } : {}) };
    ilkler.set(dosya, s);
  }
  // A conflict or a failed read in ANY file stops the whole plan before the first write: a new dosya and its client's
  // counts are never left half done.
  const onlar = [...ilkler.values()];
  if (onlar.some((x) => x.cakismalar.length)) return { durum: "cakisma", komutId, cakismalar: onlar.flatMap((x) => x.cakismalar) };
  const onBekle = onlar.find((x) => x.bekle)?.bekle;
  if (onBekle) return { durum: "bekliyor", komutId, kod: onBekle };

  // Files that create records go first; a file is written only after every file before it was written and
  // verified, so a number taken at the last moment cannot leave a client's count changed without its dosya.
  const yeniKayit = (l: readonly Adim[]) => Number(l.some((x) => x.tur === "ekle" && !x.gunluk));
  const sadeceGunluk = (l: readonly Adim[]) => Number(l.every((x) => x.tur === "ekle" && x.gunluk === true));
  const sirali = [...dosyalar].sort(([, a], [, b]) => sadeceGunluk(a) - sadeceGunluk(b) || yeniKayit(b) - yeniKayit(a));
  const sonuclar: [string, DosyaSonuc][] = [];
  for (const [dosya, adimlar] of sirali) {
    const x = await dosyaUygula(g, dosya, adimlar, ilkler.get(dosya) ?? { duzenlemeler: [], cakismalar: [] });
    sonuclar.push([dosya, x]);
    if (x.durum !== "yazildi") break;
  }

  const reddi = sonuclar.find(([, x]) => x.durum === "reddedildi");
  if (reddi && reddi[1].durum === "reddedildi") return { durum: "reddedildi", kod: reddi[1].red.kod, ...(reddi[1].red.p ? { p: reddi[1].red.p } : {}) };
  if (sonuclar.every(([, x]) => x.durum === "yazildi")) return { durum: "yazildi", komutId };
  const bekleyen = sonuclar.map(([, x]) => x).find((x): x is Extract<DosyaSonuc, { durum: "bekliyor" }> => x.durum === "bekliyor");
  const cakisan = sonuclar.flatMap(([, x]) => (x.durum === "cakisma" ? x.cakismalar : []));
  // another file is already written and verified: the answer is "partly written", and the whole plan can be run again safely
  const yazilmis = sonuclar.some(([, x]) => x.durum === "yazildi" && x.yazilan > 0);
  if (yazilmis) return { durum: "kismen", komutId, kod: bekleyen ? bekleyen.kod : "cakisma", yazilanDosyalar: sonuclar.filter(([, x]) => x.durum === "yazildi" && x.yazilan > 0).map(([d]) => d) };
  if (cakisan.length) return { durum: "cakisma", komutId, cakismalar: cakisan };
  return { durum: "bekliyor", komutId, kod: bekleyen ? bekleyen.kod : "dogrulanamadi" };
}

/** The inverse plan, to run as a normal command: every `yaz` swapped, a new record retired, a removal marked `geriAlinir` brought back. `null` when a step has no inverse. */
export function geriPlan(plan: Plan, at: string): Plan | null {
  const adimlar: Adim[] = [];
  for (const a of [...plan.adimlar].reverse()) {
    if (a.tur === "yaz") adimlar.push({ tur: "yaz", ref: a.ref, hucreler: a.hucreler.map((h) => ({ alan: h.alan, once: h.sonra, sonra: h.once })).reverse() });
    else if (a.tur === "ekle" && a.gunluk) continue;
    else if (a.tur === "ekle") adimlar.push({ tur: "sil", ref: { dosya: a.sekme.dosya, sekmeId: a.sekme.sekmeId, kayitNo: a.kayitNo }, mod: "silinenler", neden: "Geri alındı" });
    else if (a.tur === "sil" && a.mod === "silinenler" && a.geriAlinir) adimlar.push({ tur: "sil", ref: a.ref, mod: "silinenler", neden: GERI_GETIRILDI });
    else return null;
  }
  return { komutId: `${plan.komutId}~geri`, ad: "geriAl", kim: plan.kim, at, adimlar, kirli: plan.kirli };
}


import { beklemeSuresi } from "../veri/bekleme";
import type { HataKodu } from "../cekirdek/hata";
import { hataMetni } from "../cekirdek/hata";
import { kayitAnahtari } from "../cekirdek/kayit";
import type { Deger } from "../cekirdek/kayit";
import type { Cakisma, Yanit } from "../cekirdek/yanit";
import type { Depo } from "../google/depo";
import type { Adim, Plan } from "../veri/plan";

/**
 * The waiting list: changes the person made that did not reach the sheet yet (, K-039…K-043,
 * docs/MIMARI.md §8). It lives in the app database under this device's own name, and in memory when that fails (D-65).
 * It is replayed only after a connection, and each plan carries the intent id (`komutId`) so the same press is never
 * written twice: running a plan again is safe by the executor's cell-state rule.
 */
/** `reddedildi`: refused when it was tried again. It stays until the person retries it or gives it up. */
export type BekleyenDurum = "bekliyor" | "kismen" | "cakisma" | "reddedildi";

export interface BekleyenOge {
  /** The command id: one press, one item. */
  id: string;
  cihaz: string;
  kim: string;
  /** When the person made the change (the plan's time). */
  at: string;
  plan: Plan;
  durum: BekleyenDurum;
  neden: HataKodu;
  cakismalar: Cakisma[];
  deneme: number;
  /** Epoch ms before which a retry is not due (quota back-off). Null: due now. */
  sonraki: number | null;
  /** True for an item found in the database at open: it belongs to an earlier session (K-041). */
  oncekiOturum: boolean;
}

const KOLEKSIYON = "bekleyenler";

/**
 * A single answer of the executor, in the form the list keeps. A refusal of a first try is shown to the person and is
 * not a waiting item; a refusal of a change that was already waiting keeps it, marked, so it never vanishes unseen.
 */
export function ogeYap(plan: Plan, y: Yanit, onceki: BekleyenOge | undefined, cihaz: string, simdi: number, bekleSn?: number | null): BekleyenOge | null {
  if (y.durum === "yazildi") return null;
  if (y.durum === "reddedildi") return onceki ? { ...onceki, durum: "reddedildi", neden: y.kod, cakismalar: [], deneme: onceki.deneme + 1, sonraki: null } : null;
  const deneme = (onceki?.deneme ?? 0) + 1;
  const kod: HataKodu = y.durum === "cakisma" ? "cakisma" : y.kod;
  const gecici = y.durum !== "cakisma";
  return {
    id: plan.komutId,
    cihaz,
    kim: plan.kim,
    at: plan.at,
    plan,
    durum: y.durum,
    neden: kod,
    cakismalar: y.durum === "cakisma" ? y.cakismalar : [],
    deneme,
    sonraki: gecici ? simdi + beklemeSuresi(deneme, bekleSn ?? undefined) * 1000 : null,
    oncekiOturum: false,
  };
}

/** A retry is due unless the person has to decide (a conflict, a refusal) or the quota back-off has not passed. */
export function yenidenDenenebilir(o: BekleyenOge, simdi: number): boolean {
  if (o.durum === "cakisma" || o.durum === "reddedildi") return false;
  return o.sonraki === null || simdi >= o.sonraki;
}

/** Plain Turkish reason; a quota wait counts down in seconds. */
export function nedenMetni(o: BekleyenOge, simdi: number): string {
  if (o.durum === "cakisma") return hataMetni("cakisma");
  if (o.durum === "reddedildi") return `Kaydedilmedi · ${hataMetni(o.neden)}`;
  if (o.neden === "kota") {
    const sn = o.sonraki === null ? 0 : Math.max(0, Math.ceil((o.sonraki - simdi) / 1000));
    return `Dakikalık sınır — ${sn} sn sonra denenecek`;
  }
  if (o.durum === "kismen") return `Kısmen yazıldı · ${hataMetni(o.neden)}`;
  return hataMetni(o.neden);
}

export type BekleyenEylem = "simdiYaz" | "yenidenDene" | "vazgec" | "benimkiniYaz" | "tablodakiniKoru";

export interface BekleyenSatir {
  id: string;
  kayitNo: string;
  alan: string;
  yeniDeger: string | null;
  at: string;
  kim: string;
  neden: HataKodu;
  nedenMetni: string;
  eylemler: BekleyenEylem[];
  /** Several cells of one command: its name and how many remain. */
  grup?: { ad: string; kalan: number };
}

function degerMetni(d: Deger): string {
  return d === null ? "" : String(d);
}

function eylemler(o: BekleyenOge, benimki: boolean, simdi: number): BekleyenEylem[] {
  if (!benimki) return [];
  if (o.durum === "cakisma") return ["benimkiniYaz", "tablodakiniKoru", "vazgec"];
  if (o.durum === "reddedildi") return ["yenidenDene", "vazgec"];
  return yenidenDenenebilir(o, simdi) ? ["simdiYaz", "yenidenDene", "vazgec"] : ["vazgec"];
}

/** Rows for the list: one per cell. Only this person's items on this device are actionable; the rest are read-only (K-043). */
export function bekleyenListesi(liste: readonly BekleyenOge[], kim: string, cihaz: string, simdi: number): BekleyenSatir[] {
  const cikti: BekleyenSatir[] = [];
  for (const o of liste) {
    const benimki = o.kim === kim && o.cihaz === cihaz;
    const hucreler: { kayitNo: string; alan: string; yeni: string | null }[] = [];
    const cakisan = (kayitNo: string, alan: string): boolean => o.cakismalar.some((c) => kayitAnahtari(c.ref.kayitNo) === kayitAnahtari(kayitNo) && (c.alan === alan || alan.startsWith("(")));
    for (const a of o.plan.adimlar) {
      if (a.tur === "yaz") for (const h of a.hucreler) hucreler.push({ kayitNo: a.ref.kayitNo, alan: h.alan, yeni: degerMetni(h.sonra) });
      // the activity line the program writes beside a change is not a change of the lawyer's
      else if (a.tur === "ekle") { if (!a.gunluk) hucreler.push({ kayitNo: a.kayitNo, alan: "(yeni kayıt)", yeni: null }); }
      else if (a.tur === "sil") hucreler.push({ kayitNo: a.ref.kayitNo, alan: "(silme)", yeni: null });
    }
    for (const h of hucreler) {
      cikti.push({
        id: o.id,
        kayitNo: h.kayitNo,
        alan: h.alan,
        yeniDeger: h.yeni,
        at: o.at,
        kim: o.kim,
        neden: o.neden,
        nedenMetni: o.durum === "cakisma" && !cakisan(h.kayitNo, h.alan) ? hataMetni("cakisma_baska_hucre") : nedenMetni(o, simdi),
        eylemler: eylemler(o, benimki, simdi),
        ...(o.durum === "kismen" || hucreler.length > 1 ? { grup: { ad: o.plan.ad, kalan: hucreler.length } } : {}),
      });
    }
  }
  return cikti;
}

/** The mark a row carries while a change to it is not saved: "" when nothing waits on that record. */
export function kayitBekleme(liste: readonly BekleyenOge[], kayitNo: string): "" | "Bekliyor" | "Kaydedilmedi" {
  const aranan = kayitAnahtari(kayitNo);
  const bunun = liste.filter((o) => o.plan.adimlar.some((a) => (a.tur === "ekle" ? !a.gunluk && kayitAnahtari(a.kayitNo) === aranan : "ref" in a && kayitAnahtari(a.ref.kayitNo) === aranan)));
  if (bunun.length === 0) return "";
  return bunun.some((o) => o.durum === "cakisma" || o.durum === "reddedildi") ? "Kaydedilmedi" : "Bekliyor";
}

/** The copy for support or a message: where and why, never a value (a value may be a name or an amount). */
export function bekleyenMetni(liste: readonly BekleyenOge[], simdi: number): string {
  const s: string[] = [`${liste.length} değişiklik kayıtlara yazılamadı.`];
  for (const o of liste) {
    const yerler = o.plan.adimlar.flatMap((a) => (a.tur === "yaz" ? a.hucreler.map((h) => `${a.ref.kayitNo} · ${h.alan}`) : a.tur === "ekle" ? [`${a.kayitNo} · yeni kayıt`] : a.tur === "sil" ? [`${a.ref.kayitNo} · silme`] : []));
    s.push(`- ${o.plan.ad}: ${yerler.join(", ")} — ${nedenMetni(o, simdi)}`);
  }
  return s.join("\n");
}

export interface OturumSonuOzeti {
  n: number;
  satirlar: BekleyenSatir[];
  /** Open, unsaved forms count as one item each ("Forma dön"). */
  formlar: { ad: string }[];
}

/** For "Kayıtlara yazılmamış N değişiklik var": this person's items on this device, and the forms still open. */
export function oturumSonuOzeti(liste: readonly BekleyenOge[], kirliFormlar: readonly string[], kim: string, cihaz: string, simdi: number): OturumSonuOzeti {
  const benim = liste.filter((o) => o.kim === kim && o.cihaz === cihaz);
  return { n: benim.length + kirliFormlar.length, satirlar: bekleyenListesi(benim, kim, cihaz, simdi), formlar: kirliFormlar.map((ad) => ({ ad })) };
}

export interface Cip {
  metin: string;
  ton: "uyari";
  bekleyen: number;
  /** The oldest item has waited more than two minutes (K-039): a banner line appears. */
  bant: boolean;
  digerCihazlar: { kim: string; n: number }[];
}

/** The amber chip when anything waits, whatever the connection says (K-039). Null when nothing waits. */
export function bekleyenCip(liste: readonly BekleyenOge[], cihaz: string, simdi: number): Cip | null {
  const benim = liste.filter((o) => o.cihaz === cihaz);
  if (benim.length === 0) return null;
  const digerleri = new Map<string, number>();
  for (const o of liste) if (o.cihaz !== cihaz) digerleri.set(o.kim, (digerleri.get(o.kim) ?? 0) + 1);
  const enEski = Math.min(...benim.map((o) => Date.parse(o.at) || simdi));
  return {
    metin: `${benim.length} değişiklik kayıtlara yazılamadı`,
    ton: "uyari",
    bekleyen: benim.length,
    bant: simdi - enEski > 120_000 || benim.some((o) => o.durum === "reddedildi"),
    digerCihazlar: [...digerleri].map(([k, n]) => ({ kim: k, n })),
  };
}

export type Red2 = { kod: HataKodu };

/** "Vazgeç" / "Vazgeç ve kapat": the second deliberate click is `onay` (K-040). Pure: validates, never removes. */
export function vazgecKontrol(liste: readonly BekleyenOge[], idler: readonly string[], onay: boolean, kim: string, cihaz: string): Red2 | { ok: true; ogeler: BekleyenOge[] } {
  if (idler.length === 0) return { kod: "zorunlu_alan" };
  if (!onay) return { kod: "onay_gerekli" };
  const ogeler: BekleyenOge[] = [];
  for (const id of idler) {
    const o = liste.find((x) => x.id === id);
    if (!o) return { kod: "kayit_yok" };
    if (o.kim !== kim || o.cihaz !== cihaz) return { kod: "baskasinin" };
    ogeler.push(o);
  }
  return { ok: true, ogeler };
}

/** "Benimkini yaz": the conflict answered with my value; the new `once` is what the sheet holds now, so a third change is a conflict again. */
export function benimkiniYazPlani(o: BekleyenOge | undefined, kim: string, cihaz: string, komutId: string, at: string): Red2 | { ok: true; plan: Plan } {
  if (!o) return { kod: "kayit_yok" };
  if (o.kim !== kim || o.cihaz !== cihaz) return { kod: "baskasinin" };
  if (o.durum !== "cakisma" || o.cakismalar.length === 0) return { kod: "cakisma_degil" };
  // an id clash of a new record (the id cell holds my own id): there is no value of mine to write over it
  const adi = (x: Cakisma) => `${kayitAnahtari(x.ref.kayitNo)}|${x.alan}`;
  const kimlikCakismasi = (c: Cakisma): boolean =>
    kayitAnahtari(String(c.tablodaki)) === kayitAnahtari(String(c.benimki)) &&
    o.plan.adimlar.some((a) => a.tur === "ekle" && !a.gunluk && kayitAnahtari(a.kayitNo) === kayitAnahtari(c.ref.kayitNo));
  if (o.cakismalar.some(kimlikCakismasi)) return { kod: "numara_baska_kayitta" };
  const tablodaki = new Map(o.cakismalar.map((c) => [adi(c), c.tablodaki] as const));
  // the whole original plan stays; only the `once` of a conflicting cell becomes what the sheet holds now
  const adimlar: Adim[] = o.plan.adimlar.map((a) =>
    a.tur !== "yaz" ? a : { ...a, hucreler: a.hucreler.map((h) => (tablodaki.has(`${kayitAnahtari(a.ref.kayitNo)}|${h.alan}`) ? { ...h, once: tablodaki.get(`${kayitAnahtari(a.ref.kayitNo)}|${h.alan}`) ?? null } : h)) },
  );
  const plan: Plan = { komutId, ad: "Benimkini yaz", kim, at, adimlar, kirli: o.plan.kirli };
  return { ok: true, plan };
}

export interface BekleyenDeposu {
  liste(): readonly BekleyenOge[];
  abone(f: () => void): () => void;
  /** Reads the database: items found there are marked as earlier sessions' (K-041). */
  yukle(): Promise<void>;
  /** Stores or removes an item after the executor answered. */
  kaydet(plan: Plan, y: Yanit, simdi: number, bekleSn?: number | null): Promise<void>;
  sil(id: string): Promise<void>;
  /** False when the last database write failed: the list is then only in memory and closing the page must warn (D-65). */
  kalici(): boolean;
}

export function bekleyenKur(depo: Depo, cihaz: string): BekleyenDeposu {
  const bellek = new Map<string, BekleyenOge>();
  const aboneler = new Set<() => void>();
  let kalici = true;
  let anlik: readonly BekleyenOge[] = [];
  const yay = () => {
    anlik = [...bellek.values()].sort((a, b) => a.at.localeCompare(b.at));
    for (const f of aboneler) f();
  };
  return {
    liste: () => anlik,
    kalici: () => kalici,
    abone(f) {
      aboneler.add(f);
      return () => void aboneler.delete(f);
    },
    async yukle() {
      const s = await depo.liste(KOLEKSIYON);
      if (!s.ok) {
        kalici = false;
        return;
      }
      for (const x of s.deger) {
        const o = x.deger as BekleyenOge | null;
        if (o && typeof o.id === "string" && o.plan && !bellek.has(o.id)) bellek.set(o.id, { ...o, oncekiOturum: true });
      }
      yay();
    },
    async kaydet(plan, y, simdi, bekleSn) {
      const yeni = ogeYap(plan, y, bellek.get(plan.komutId), cihaz, simdi, bekleSn);
      if (!yeni) {
        if (!bellek.has(plan.komutId)) return;
        bellek.delete(plan.komutId);
        yay();
        const s = await depo.sil(`${KOLEKSIYON}/${plan.komutId}`);
        if (!s.ok) {
          kalici = false;
          yay();
        }
        return;
      }
      bellek.set(yeni.id, yeni);
      yay();
      const s = await depo.yaz(`${KOLEKSIYON}/${yeni.id}`, yeni);
      if (s.ok !== kalici) {
        kalici = s.ok;
        yay();
      }
    },
    async sil(id) {
      if (!bellek.delete(id)) return;
      yay();
      const s = await depo.sil(`${KOLEKSIYON}/${id}`);
      if (!s.ok) {
        kalici = false;
        yay();
      }
    },
  };
}

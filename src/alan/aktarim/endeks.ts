import { donemYili } from "../../cekirdek/donem";
import type { Kayit } from "./tip";

/** The müvekkil numbers a record is tied to: a list, or the one number of a single link. */
export function muvekkilleriOku(r: Kayit): string[] {
  if (Array.isArray(r.muvekkiller)) return (r.muvekkiller as unknown[]).filter((x): x is string => typeof x === "string");
  return typeof r.muvekkil === "string" && r.muvekkil !== "" ? [r.muvekkil] : [];
}

type Para = Record<string, number>;

/** The id of the one extra document that holds the sums of the rows that are not tied to a müvekkil. */
export const ESLESMEMIS = "eslesmemis";
const ekle = (p: Para, birim: string, kurus: number): void => {
  p[birim] = (p[birim] ?? 0) + kurus;
};
const sayiMi = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const gun = (x: unknown): string | null => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 10) : null);

/** The amounts of a tahsilat row by currency: the lira part (net) and the foreign part (döviz) under its own currency. */
export function tahsilatTutarlari(r: Kayit): [string, number][] {
  const cikti: [string, number][] = [];
  if (sayiMi(r.net)) cikti.push([typeof r.paraBirimi === "string" ? r.paraBirimi : "TRY", r.net]);
  if (sayiMi(r.doviz) && typeof r.dovizBirimi === "string") cikti.push([r.dovizBirimi, r.doviz]);
  return cikti;
}

interface Birikim {
  dosyalar: { acik: number; kapali: number; liste: string[] };
  durusmalar: { gecmis: number; yaklasan: number };
  sayac: Record<string, number>;
  tahsilat: { toplam: Para; yilaGore: Record<string, Para> };
  masraf: { toplam: Para; yansitilan: Para; tahsilEdilen: Para; yilaGore: Record<string, { gider: Para; gelir: Para }> };
  tarihler: string[];
  sorumlular: string[];
}

const YENI = (): Birikim => ({
  dosyalar: { acik: 0, kapali: 0, liste: [] },
  durusmalar: { gecmis: 0, yaklasan: 0 },
  sayac: {},
  tahsilat: { toplam: {}, yilaGore: {} },
  masraf: { toplam: {}, yansitilan: {}, tahsilEdilen: {}, yilaGore: {} },
  tarihler: [],
  sorumlular: [],
});

const SAYILAN: readonly (readonly [string, string])[] = [
  ["sureler", "sureler"],
  ["gorevler", "gorevler"],
  ["notlar", "notlar"],
  ["belgeKayitlari", "belgeler"],
  ["anlasmalar", "anlasmalar"],
  ["taksitler", "taksitler"],
  ["tebligatlar", "tebligatlar"],
  ["ozetler", "ozetler"],
  ["emsaller", "emsaller"],
  ["yazismalar", "yazismalar"],
];
const TARIH_ALANI: Readonly<Record<string, string>> = { durusmalar: "tarih", gorevler: "son", sureler: "son", notlar: "tarih", tahsilatlar: "tarih", masraflar: "tarih", dosyalar: "acilis", tebligatlar: "teblig", yazismalar: "tarih" };

/**
 * The whole picture of every müvekkil (docs/VERITABANI.md §8.2d): its dosyalar (open, closed), hearings (past, upcoming), the
 * counts of süre, görev, not, belge, anlaşma, taksit, the tahsilat (total and by year) and masraf (total, passed on, collected)
 * in kuruş per currency, the balance (money received minus money spent), the first and last day with anything on it, and its
 * sorumlu. One record per müvekkil, the id its number; a müvekkil with nothing at all is kept and marked `kayitYok`.
 */
export function muvekkilEndeksi(k: Readonly<Record<string, readonly Kayit[]>>): Kayit[] {
  const b = new Map<string, Birikim>();
  const varlar = new Set([...(k.muvekkiller ?? []).map((m) => m.id), ESLESMEMIS]);
  /** The müvekkil numbers a row counts under; a money row that is "Eşleşmemiş" counts under the document of that name. */
  const hedefler = (r: Kayit): string[] => {
    const ids = muvekkilleriOku(r);
    return ids.length === 0 && r.muvekkilEslesme === "yok" ? [ESLESMEMIS] : ids;
  };
  const al = (id: string): Birikim => {
    // a link to a müvekkil that does not exist adds to nobody: the checks see the difference
    if (!varlar.has(id)) return YENI();
    const x = b.get(id) ?? YENI();
    b.set(id, x);
    return x;
  };
  for (const m of k.muvekkiller ?? []) {
    const x = al(m.id);
    if (typeof m.sorumlu === "string") x.sorumlular.push(m.sorumlu);
  }
  for (const [kol, alan] of Object.entries(TARIH_ALANI)) {
    for (const r of k[kol] ?? []) {
      const g = gun(r[alan]);
      if (g) for (const id of muvekkilleriOku(r)) al(id).tarihler.push(g);
    }
  }
  for (const d of k.dosyalar ?? []) {
    for (const id of hedefler(d)) {
      const x = al(id);
      if (d.durum === "Kapandı" || typeof d.kapanis === "string") x.dosyalar.kapali++;
      else x.dosyalar.acik++;
      x.dosyalar.liste.push(d.id);
      if (typeof d.sorumlu === "string") x.sorumlular.push(d.sorumlu);
    }
  }
  for (const d of k.durusmalar ?? []) for (const id of muvekkilleriOku(d)) al(id).durusmalar[d.devir === "devirOncesi" ? "gecmis" : "yaklasan"]++;
  for (const [kol, ad] of SAYILAN) for (const r of k[kol] ?? []) for (const id of ["anlasmalar", "taksitler"].includes(kol) ? hedefler(r) : muvekkilleriOku(r)) al(id).sayac[ad] = (al(id).sayac[ad] ?? 0) + 1;
  for (const r of k.tahsilatlar ?? []) {
    const yil = donemYili(r);
    for (const id of hedefler(r)) {
      const x = al(id);
      for (const [birim, kurus] of tahsilatTutarlari(r)) {
        ekle(x.tahsilat.toplam, birim, kurus);
        ekle((x.tahsilat.yilaGore[yil] ??= {}), birim, kurus);
      }
    }
  }
  for (const r of k.masraflar ?? []) {
    const yil = gun(r.tarih)?.slice(0, 4) ?? "tarihsiz";
    for (const id of hedefler(r)) {
      const x = al(id);
      const y = (x.masraf.yilaGore[yil] ??= { gider: {}, gelir: {} });
      if (sayiMi(r.gider)) ekle(y.gider, "TRY", r.gider);
      if (sayiMi(r.gelir)) ekle(y.gelir, "TRY", r.gelir);
      if (sayiMi(r.gider)) {
        ekle(x.masraf.toplam, "TRY", r.gider);
        if (r.tahsil === "Müvekkil") ekle(x.masraf.yansitilan, "TRY", r.gider);
      }
      if (sayiMi(r.gelir)) ekle(x.masraf.tahsilEdilen, "TRY", r.gelir);
    }
  }
  const cikti: Kayit[] = [];
  for (const [id, x] of [...b.entries()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0))) {
    const bos = x.dosyalar.liste.length === 0 && x.tarihler.length === 0 && Object.keys(x.sayac).length === 0 && x.durusmalar.gecmis + x.durusmalar.yaklasan === 0;
    const bakiye: Para = {};
    for (const [birim, n] of Object.entries(x.masraf.tahsilEdilen)) ekle(bakiye, birim, n);
    for (const [birim, n] of Object.entries(x.masraf.toplam)) ekle(bakiye, birim, -n);
    const tarihler = [...x.tarihler].sort();
    const sayim = new Map<string, number>();
    for (const s of x.sorumlular) sayim.set(s, (sayim.get(s) ?? 0) + 1);
    const sorumlu = [...sayim.entries()].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0]?.[0];
    const o: Kayit = {
      id,
      dosyalar: x.dosyalar,
      durusmalar: x.durusmalar,
      sureler: x.sayac.sureler ?? 0,
      gorevler: x.sayac.gorevler ?? 0,
      notlar: x.sayac.notlar ?? 0,
      belgeler: x.sayac.belgeler ?? 0,
      anlasmalar: x.sayac.anlasmalar ?? 0,
      taksitler: x.sayac.taksitler ?? 0,
      tebligatlar: x.sayac.tebligatlar ?? 0,
      ozetler: x.sayac.ozetler ?? 0,
      emsaller: x.sayac.emsaller ?? 0,
      yazismalar: x.sayac.yazismalar ?? 0,
      tahsilat: x.tahsilat,
      masraf: x.masraf,
      bakiye,
    };
    if (tarihler[0]) o.ilkIslem = tarihler[0];
    if (tarihler.length) o.sonIslem = tarihler[tarihler.length - 1];
    if (sorumlu) o.sorumlu = sorumlu;
    if (bos && id !== ESLESMEMIS) o.kayitYok = true;
    cikti.push(o);
  }
  return cikti;
}

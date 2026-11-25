import { muvekkilleriOku, tahsilatTutarlari } from "./endeks";
import { paraBirimiTipla, tarihTipla } from "./hucre";
import { donemBul, donemYili } from "../../cekirdek/donem";
import { SPECLER } from "./spec";
import type { AktarimGirdisi, AtlananSatir, Baglanamayan, Denetim, Kayit, KaynakTablo, Rapor, TarihOnarilan } from "./tip";
import type { Okunan } from "../../veri/deger";
import { TUR } from "../../sema/tur";

/** The kinds whose every record must reach a müvekkil. */
/** The money kinds: a row is tied, or "Eşleşmemiş", and nothing else. */
export const PARA_KOLEKSIYONLARI: readonly string[] = ["anlasmalar", "taksitler", "tahsilatlar", "masraflar"];

export const MUVEKKILE_BAGLI: readonly string[] = ["dosyalar", "durusmalar", "sureler", "tebligatlar", "gorevler", "notlar", "ozetler", "emsaller", "belgeKayitlari", "yazismalar", "anlasmalar", "taksitler", "tahsilatlar", "masraflar"];

const topla = (m: ReadonlyMap<string, number>): number => [...m.values()].reduce((t, n) => t + n, 0);
const ekle = (m: Map<string, number>, k: string, n: number): void => void m.set(k, (m.get(k) ?? 0) + n);
const gun = (x: unknown): string => (typeof x === "string" && /^\d{4}-/.test(x) ? x.slice(0, 4) : "tarihsiz");


/** The year a table cell counts in: read by the import's own rule (`tarihTipla`), so both sides of a sum attribute years the same way. */
const tabloYili = (o: Okunan | undefined): string => {
  if (!o) return "tarihsiz";
  const t = tarihTipla(o);
  return t.durum === "deger" ? gun(t.deger) : "tarihsiz";
};

/** The year a tahsilat row counts in on the table side: its date, else its AY column, by the same rule as the import. */
const tabloDonemYili = (a: Record<string, Okunan | undefined>): string => {
  const t = a.tarih ? tarihTipla(a.tarih) : null;
  const d = donemBul(t && t.durum === "deger" ? t.deger : undefined, a.ay?.ham ?? "");
  return gun(d.donem);
};

/** A money cell read by the table: whole kuruş, or null. */
const kurusOku = (o: Okunan | undefined): number | null => (o?.ok && typeof o.deger === "number" ? o.deger : null);

/** The money rows whose date cell was only readable by the naming rule: they changed year against the plain reading. Listed, with their total. */
export function tarihiOnarilanRapor(g: AktarimGirdisi): Rapor["tarihiOnarilan"] {
  const liste: TarihOnarilan[] = [];
  const toplam: Record<string, number> = {};
  for (const [tur, koleksiyon] of [[TUR.tahsilat, "tahsilatlar"], [TUR.masraf, "masraflar"]] as const) {
    for (const r of satirlar(g, tur)) {
      const o = r.alanlar.tarih;
      if (!o || o.ham.trim() === "" || (o.ok && typeof o.deger === "string")) continue;
      const t = tarihTipla(o);
      if (t.durum !== "deger") continue;
      const tutar: Record<string, number> = {};
      if (tur === TUR.tahsilat) {
        const net = kurusOku(r.alanlar.net);
        if (net !== null) tutar.TRY = net;
        const doviz = kurusOku(r.alanlar.doviz);
        const birim = paraBirimiTipla(r.alanlar.paraBirimi?.ham ?? "");
        if (doviz !== null && birim.durum === "deger" && birim.deger !== "TRY") tutar[birim.deger] = doviz;
      } else {
        const t2 = (kurusOku(r.alanlar.gider) ?? 0) + (kurusOku(r.alanlar.gelir) ?? 0);
        if (t2 !== 0) tutar.TRY = t2;
      }
      liste.push({ koleksiyon, id: r.kayitNo, eski: o.ham, yeni: t.deger, tutar });
      for (const [b, n] of Object.entries(tutar)) toplam[b] = (toplam[b] ?? 0) + n;
    }
  }
  return { satirlar: liste, toplam };
}

/** Per kind: records tied to a müvekkil that exists, and all records. */
export function baglantiSayilari(k: Readonly<Record<string, readonly Kayit[]>>): Record<string, { bagli: number; toplam: number; eslesmemis?: number }> {
  const var_ = new Set((k.muvekkiller ?? []).map((m) => m.id));
  const cikti: Record<string, { bagli: number; toplam: number; eslesmemis?: number }> = {};
  for (const kol of MUVEKKILE_BAGLI) {
    const l = k[kol] ?? [];
    if (!l.length) continue;
    const eslesmemis = l.filter((r) => r.muvekkilEslesme === "yok").length;
    cikti[kol] = { bagli: l.filter((r) => muvekkilleriOku(r).some((id) => var_.has(id))).length, toplam: l.length, ...(eslesmemis ? { eslesmemis } : {}) };
  }
  return cikti;
}

/** The rows of every tab of a kind, including the ones that had no number. */
const satirlar = (g: AktarimGirdisi, tur: string) => g.tablolar.filter((t: KaynakTablo) => t.tur === tur).flatMap((t) => [...t.kayitlar, ...(t.numarasizlar ?? [])]);

function fark(ad: string, ...haritalar: ReadonlyMap<string, number>[]): { gecti: boolean; ayrinti?: string; sayilar: number[] } {
  const anahtarlar = [...new Set(haritalar.flatMap((h) => [...h.keys()]))].sort();
  const farklar = anahtarlar.filter((a) => new Set(haritalar.map((h) => h.get(a) ?? 0)).size > 1);
  const sayilar = haritalar.map(topla);
  void ad;
  return farklar.length === 0 ? { gecti: true, sayilar } : { gecti: false, sayilar, ayrinti: farklar.slice(0, 20).map((a) => `${a.replace("|", " ")}: ${haritalar.map((h) => h.get(a) ?? 0).join(" / ")}`).join("; ") };
}

/**
 * The checks the first load must pass (docs/VERITABANI.md §8.2d): rows in the tables = records out, per kind; records reachable
 * from a müvekkil = records, per kind; tahsilat and masraf sums per year and currency are the same in the tables, in the
 * records and over the müvekkil index; no müvekkil number twice; no link to a müvekkil that does not exist.
 */
export function denetimleriKos(g: AktarimGirdisi, k: Readonly<Record<string, readonly Kayit[]>>, ozetler: readonly Kayit[], atlananlar: readonly AtlananSatir[], baglanamayanlar: readonly Baglanamayan[] = []): Denetim[] {
  const cikti: (Omit<Denetim, "tur"> & { tur?: Denetim["tur"] })[] = [];
  const olusturan = (r: Kayit): boolean => typeof r.kaynak === "object" && r.kaynak !== null && (r.kaynak as { olusturan?: unknown }).olusturan === "aktarım";
  for (const spec of SPECLER) {
    const beklenen = spec.kaynaklar.reduce((t, s) => t + satirlar(g, s.tur).length, 0);
    const kayitlar = (k[spec.koleksiyon] ?? []).filter((r) => !olusturan(r)).length;
    const atlanan = atlananlar.filter((a) => a.koleksiyon === spec.koleksiyon && a.kaynak.satir > 0).length;
    if (beklenen === 0 && kayitlar === 0) continue;
    cikti.push({ ad: `Tablodaki satır = veritabanındaki kayıt: ${spec.koleksiyon}`, gecti: kayitlar + atlanan === beklenen, beklenen, bulunan: kayitlar + atlanan, ...(atlanan ? { ayrinti: `${atlanan} satır atlandı (yinelenen numara)` } : {}) });
  }
  const muvekkiller = new Set((k.muvekkiller ?? []).map((m) => m.id));
  const listelenen = new Set(baglanamayanlar.map((x) => `${x.koleksiyon}|${x.id}`));
  const eslesmemisDosyalar = new Set((k.dosyalar ?? []).filter((d) => d.muvekkilEslesme === "yok").map((d) => d.id));
  for (const kol of MUVEKKILE_BAGLI) {
    const l = k[kol] ?? [];
    if (l.length === 0) continue;
    const bagli = l.filter((r) => muvekkilleriOku(r).some((id) => muvekkiller.has(id))).length;
    if (PARA_KOLEKSIYONLARI.includes(kol)) {
      const yok = l.filter((r) => r.muvekkilEslesme === "yok").length;
      cikti.push({ ad: `Bağlı + eşleşmemiş = bütün satırlar: ${kol}`, gecti: bagli + yok === l.length, beklenen: l.length, bulunan: bagli + yok, ...(yok ? { ayrinti: `${yok} satır eşleşmemiş (sayıldı, gösteriliyor)` } : {}) });
    } else if (kol === "dosyalar") {
      const yok = eslesmemisDosyalar.size;
      cikti.push({ ad: "Eşleşmemiş dosya (müvekkili belli olmayan)", gecti: yok === 0, tur: "bilgi", beklenen: 0, bulunan: yok, ...(yok ? { ayrinti: `${yok} dosyanın müvekkili tek bir kesin yolla bulunamadı; Mali › Eşleşmemiş sekmesinden bağlanır` } : {}) });
    } else {
      // a record on a dosya that is tied must reach its müvekkil; those on an unmatched dosya or with nothing to go by are listed, not lost
      const dosyaEslesmemis = l.filter((r) => typeof r.dosya === "string" && eslesmemisDosyalar.has(r.dosya)).length;
      const listede = l.filter((r) => listelenen.has(`${kol}|${r.id}`)).length;
      const beklenen = l.length - dosyaEslesmemis - listede;
      const bulunan = bagli;
      cikti.push({ ad: `Müvekkilden ulaşılan kayıt: ${kol}`, gecti: bulunan === beklenen, beklenen, bulunan });
      const nedenle = (sebep: Baglanamayan["sebep"]) => baglanamayanlar.filter((x) => x.koleksiyon === kol && x.sebep === sebep);
      const idler = (l: readonly Baglanamayan[]) => l.slice(0, 20).map((x) => (x.not ? `${x.id} (${x.not})` : x.id)).join("; ");
      const dosyasiz = nedenle("dosyasiz");
      const kirik = nedenle("kirik");
      const dosyaMuvekkilsiz = nedenle("dosyaMuvekkilsiz");
      // (a) its dosya is eşleşmemiş: it follows the dosya when that is tied; (b) no dosya and none named: listed; (c) its dosya number points to no dosya: broken
      if (dosyaEslesmemis + dosyaMuvekkilsiz.length > 0) cikti.push({ ad: `Müvekkile bağlanamayan kayıt, dosyası eşleşmemiş: ${kol}`, gecti: false, tur: "bilgi", beklenen: 0, bulunan: dosyaEslesmemis + dosyaMuvekkilsiz.length, ayrinti: "Dosyası bir müvekkile bağlanınca kendiliğinden ona bağlanır" });
      if (dosyasiz.length > 0) cikti.push({ ad: `Dosyasız kayıt: ${kol}`, gecti: false, tur: "bilgi", beklenen: 0, bulunan: dosyasiz.length, ayrinti: idler(dosyasiz) });
      if (kirik.length > 0) cikti.push({ ad: `Kopuk dosya bağlantısı: ${kol}`, gecti: false, tur: "engel", beklenen: 0, bulunan: kirik.length, ayrinti: idler(kirik) });
    }
  }
  // sums per year and currency
  const tabloT = new Map<string, number>();
  for (const r of satirlar(g, TUR.tahsilat)) {
    const yil = tabloDonemYili(r.alanlar);
    const net = r.alanlar.net;
    if (net?.ok && typeof net.deger === "number") ekle(tabloT, `${yil}|TRY`, net.deger);
    const doviz = r.alanlar.doviz;
    const birim = paraBirimiTipla(r.alanlar.paraBirimi?.ham ?? "");
    if (doviz?.ok && typeof doviz.deger === "number" && birim.durum === "deger" && birim.deger !== "TRY") ekle(tabloT, `${yil}|${birim.deger}`, doviz.deger);
  }
  const kayitT = new Map<string, number>();
  for (const r of k.tahsilatlar ?? []) for (const [birim, kurus] of tahsilatTutarlari(r)) ekle(kayitT, `${donemYili(r)}|${birim}`, kurus);
  const ozetT = new Map<string, number>();
  for (const o of ozetler) {
    const yil = ((o.tahsilat as { yilaGore?: Record<string, Record<string, number>> } | undefined)?.yilaGore) ?? {};
    for (const [y, p] of Object.entries(yil)) for (const [birim, n] of Object.entries(p)) ekle(ozetT, `${y}|${birim}`, n);
  }

  // a check that uses no dates at all: the grand total per currency, table = records
  const tabloG = new Map<string, number>();
  for (const [b, n] of tabloT) ekle(tabloG, b.split("|")[1] ?? "", n);
  const kayitG = new Map<string, number>();
  for (const [b, n] of kayitT) ekle(kayitG, b.split("|")[1] ?? "", n);
  for (const b of [...new Set([...tabloG.keys(), ...kayitG.keys()])].sort()) {
    const a = tabloG.get(b) ?? 0;
    const c = kayitG.get(b) ?? 0;
    cikti.push({ ad: `Genel toplam: tablo = kayıt (${b})`, gecti: a === c, beklenen: a, bulunan: c, ...(a === c ? {} : { ayrinti: `fark ${c - a} kuruş` }) });
  }
  const t3 = fark("tahsilat", tabloT, kayitT, ozetT);
  cikti.push({ ad: "Tahsilat toplamı: tablo = kayıt = müvekkil özetleri", gecti: t3.gecti, beklenen: t3.sayilar[0] ?? 0, bulunan: t3.sayilar[2] ?? 0, ...(t3.ayrinti ? { ayrinti: t3.ayrinti } : {}) });

  const tabloM = new Map<string, number>();
  for (const r of satirlar(g, TUR.masraf)) {
    const yil = tabloYili(r.alanlar.tarih);
    for (const [alan, ad] of [["gider", "gider"], ["gelir", "gelir"]] as const) {
      const o = r.alanlar[alan];
      if (o?.ok && typeof o.deger === "number") ekle(tabloM, `${yil}|${ad}`, o.deger);
    }
  }
  const kayitM = new Map<string, number>();
  for (const r of k.masraflar ?? []) {
    if (typeof r.gider === "number") ekle(kayitM, `${gun(r.tarih)}|gider`, r.gider);
    if (typeof r.gelir === "number") ekle(kayitM, `${gun(r.tarih)}|gelir`, r.gelir);
  }
  const ozetM = new Map<string, number>();
  for (const o of ozetler) {
    const yil = ((o.masraf as { yilaGore?: Record<string, { gider: Record<string, number>; gelir: Record<string, number> }> } | undefined)?.yilaGore) ?? {};
    for (const [y, p] of Object.entries(yil)) {
      for (const n of Object.values(p.gider)) ekle(ozetM, `${y}|gider`, n);
      for (const n of Object.values(p.gelir)) ekle(ozetM, `${y}|gelir`, n);
    }
  }

  for (const alan of ["gider", "gelir"]) {
    const a = [...tabloM].filter(([b]) => b.endsWith(`|${alan}`)).reduce((t, [, n]) => t + n, 0);
    const c = [...kayitM].filter(([b]) => b.endsWith(`|${alan}`)).reduce((t, [, n]) => t + n, 0);
    cikti.push({ ad: `Genel toplam masraf: tablo = kayıt (${alan})`, gecti: a === c, beklenen: a, bulunan: c, ...(a === c ? {} : { ayrinti: `fark ${c - a} kuruş` }) });
  }
  const m3 = fark("masraf", tabloM, kayitM, ozetM);
  cikti.push({ ad: "Masraf toplamı: tablo = kayıt = müvekkil özetleri", gecti: m3.gecti, beklenen: m3.sayilar[0] ?? 0, bulunan: m3.sayilar[2] ?? 0, ...(m3.ayrinti ? { ayrinti: m3.ayrinti } : {}) });

  const sayim = new Map<string, number>();
  for (const m of k.muvekkiller ?? []) sayim.set(m.id, (sayim.get(m.id) ?? 0) + 1);
  const cift = [...sayim.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  cikti.push({ ad: "Müvekkil numarası tek", gecti: cift.length === 0, beklenen: 0, bulunan: cift.length, ...(cift.length ? { ayrinti: cift.slice(0, 20).join(", ") } : {}) });

  const eksik: string[] = [];
  for (const kol of MUVEKKILE_BAGLI) for (const r of k[kol] ?? []) for (const id of muvekkilleriOku(r)) if (!muvekkiller.has(id)) eksik.push(`${kol} ${r.id} → ${id}`);
  cikti.push({ ad: "Var olmayan müvekkile bağlantı yok", gecti: eksik.length === 0, beklenen: 0, bulunan: eksik.length, ...(eksik.length ? { ayrinti: eksik.slice(0, 20).join("; ") } : {}) });
  return cikti.map((c) => ({ ...c, tur: c.tur ?? "engel" }));
}

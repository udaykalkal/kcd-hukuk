import { OFIS_ORTAMI } from "./ortamAdi";
import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { araligiOku, type Aralik } from "./a1";
import { bakimYaz } from "../cekirdek/bakim";
import { beklenenOzeti } from "./beklenen";
import type { Getir, GetirYanit } from "./oauth";
import type { DosyaBilgi, DosyaYapisi, SheetsPlug } from "./sheets";

/**
 * The program's data source (docs/VERITABANI.md §8.6, stage 3a): the table calls, answered by the relay from the office
 * database where the tables are kept as they are. A write that meets another writer is refused whole by the relay and
 * tried once more there; if it still meets one the answer is `yeniden_dene`.
 */
const DB_TABLO = "/aktarici/db/tablo";

export type TabloOrtami = typeof OFIS_ORTAMI;

export interface OfisSekmesi {
  sekmeId: number;
  ad: string;
  satir: number;
  sutun: number;
  degerler: Deger[][];
}
export interface OfisDosyasi {
  ad: string;
  locale: string;
  saatDilimi: string;
  sekmeler: OfisSekmesi[];
}
/** Every tab of the asked workbooks, read in one request. */
export interface OfisAnlik {
  surum: number;
  dosyalar: Record<string, OfisDosyasi>;
  /** Asked workbooks that are not in the database (not copied in yet). */
  yok: string[];
}
export interface SheetsDb extends SheetsPlug {
  /** The start-up read: every tab of the workbooks in one answer; the last answer is kept while nothing changed. */
  ofis(dosyalar: readonly string[]): Promise<Sonuc<OfisAnlik>>;
  /** Takes `adet` new record numbers of a series; the answer is the highest one taken, or null when none could be taken. */
  numaraAyir(dosya: string, onek: string, etiket: string, adet: number, en: number): Promise<number | null>;
  /**
   * Opens the expense ledger of a year (task 1.19): the relay makes one empty workbook with the newest ledger's headings and
   * registers it in the office settings; asked again for the same year it answers the same ledger (`acildi: false`).
   */
  masrafDefteriAc(yil: number): Promise<Sonuc<{ id: string; ad: string; acildi: boolean }>>;
}

/** The relay's words for what went wrong, as the program's own error codes. */
export function hataCevir(durum: number, g: { kod?: unknown; sekme?: unknown; aralik?: unknown; kalan?: unknown } | null): Sonuc<never> {
  const kod = String(g?.kod ?? "");
  if (durum === 401) return red("giris_yok");
  switch (kod) {
    case "yonetici_degil":
      return red("db_yonetici_degil");
    case "silme_yasak":
      return red("silme_yasak");
    case "tablo_izinli_degil":
      return red("yetki_yok");
    case "masraf_yili_gecersiz":
      return red("masraf_yili_gecersiz");
    case "masraf_defteri_kaynak_yok":
    case "masraf_defteri_baglanti_yok":
      return red("masraf_defteri_acilamadi");
    case "sekme_yok":
      return red("sekme_yok", { sekme: String(g?.sekme ?? "") });
    case "aralik_gecersiz":
      return red("aralik_gecersiz", { aralik: String(g?.aralik ?? "") });
    case "dosya_yok":
      return red("db_tablo_yok");
    case "cakisma":
      return red("cakisma");
    case "yeniden_dene":
      return red("yeniden_dene");
    case "canli_kapali":
      return red("db_canli_kapali");
    case "ortam_yok":
      return red("db_ortam_yok");
    case "gunluk_sinir":
      return typeof g?.kalan === "number" ? red("db_gunluk_sinir", { kalan: String(g.kalan) }) : red("db_gunluk_sinir");
    case "db_kota":
      return red("db_kota");
    case "db_yok":
      return red("db_yok");
    case "db_yetki_yok":
      return red("db_yetki_yok");
    case "db_hata":
      return red("db_hata");
    case "tablo_bozuk":
      return red("db_tablo_bozuk");
    case "kopya_okunamadi":
      return red("kopya_okunamadi");
    case "kota":
      return red("kota");
    case "bakimda":
      return red("bakimda");
    case "sayfa_eski":
      return red("sayfa_eski");
    default:
      return red("baglanti_yok");
  }
}

const dizi = (v: unknown): Deger[][][] => (Array.isArray(v) ? (v as Deger[][][]) : []);

/** What the service returns for a read: trailing empty cells and trailing empty rows dropped. */
function kes(satirlar: Deger[][]): Deger[][] {
  const s = satirlar.map((r) => {
    const k = [...r];
    while (k.length && (k[k.length - 1] === "" || k[k.length - 1] === null)) k.pop();
    return k;
  });
  while (s.length && s[s.length - 1]?.length === 0) s.pop();
  return s;
}

/** The asked rectangle of a tab's cells, exactly as the relay cuts it: a missing cell is empty, trailing empties dropped. */
function dilimle(hucre: Deger[][], a: Aralik): Deger[][] {
  const son = a.satir2 ?? Math.max(hucre.length, a.satir1);
  let sutun2 = a.sutun2;
  if (sutun2 === null) {
    sutun2 = a.sutun1;
    for (const r of hucre) if (r.length > sutun2) sutun2 = r.length;
  }
  const cikti: Deger[][] = [];
  for (let r = a.satir1; r <= son; r++) {
    const kaynak = hucre[r - 1];
    const satir: Deger[] = [];
    for (let c = a.sutun1; c <= sutun2; c++) satir.push(kaynak?.[c - 1] ?? "");
    cikti.push(satir);
  }
  return kes(cikti);
}

/**
 * A read-only view over the tabs one start-up request returned. A file or tab it does not hold, a range it cannot cut,
 * and every write and `yapi` go to the plug itself, so the view never answers anything the plug would answer differently.
 */
function gorunum(plug: SheetsDb, dosyalar: ReadonlyMap<string, OfisDosyasi>): SheetsPlug {
  const kes1 = (dosya: string, aralik: string): Deger[][] | null => {
    const d = dosyalar.get(dosya);
    const a = araligiOku(aralik);
    if (!d || !a || a.sekme === null) return null;
    const s = d.sekmeler.find((x) => x.ad === a.sekme);
    return s ? dilimle(s.degerler, a) : null;
  };
  const cok = async (dosya: string, araliklar: readonly string[]): Promise<Sonuc<Deger[][][]>> => {
    const k = araliklar.map((a) => kes1(dosya, a));
    return k.every((x) => x !== null) ? tamam(k as Deger[][][]) : plug.okuCok(dosya, araliklar);
  };
  return {
    oku: async (dosya, aralik) => {
      const k = kes1(dosya, aralik);
      return k ? tamam(k) : plug.oku(dosya, aralik);
    },
    okuCok: cok,
    yaz: (d, a, v) => plug.yaz(d, a, v),
    yazCok: (d, y, b) => plug.yazCok(d, y, b),
    duzenle: (d, i) => plug.duzenle(d, i),
    yapi: (d) => plug.yapi(d),
    bilgi: async (dosya) => {
      const d = dosyalar.get(dosya);
      if (!d) return plug.bilgi(dosya);
      return tamam({ ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satir, sutun: s.sutun })) });
    },
    async onYukle(yeni) {
      const s = await plug.ofis(yeni);
      if (!s.ok) return s;
      return tamam(gorunum(plug, new Map([...dosyalar, ...Object.entries(structuredClone(s.deger.dosyalar))])));
    },
  };
}

export function sheetsDb(getir: Getir, ortam: TabloOrtami = OFIS_ORTAMI, kok = ""): SheetsDb {
  /** Answers of earlier reads by what was asked, each with the counter it was read at; sent back to the relay to ask "unchanged?". */
  const onbellek = new Map<string, { surum: number; degerler: Deger[][][] }>();
  let anlik: { anahtar: string; deger: OfisAnlik } | null = null;

  async function cagir(yol: string, yontem: "get" | "post", govde?: unknown): Promise<Sonuc<Record<string, unknown>>> {
    let y: GetirYanit;
    try {
      y = await getir(`${kok}${DB_TABLO}/${yol}`, { method: yontem, headers: govde === undefined ? {} : { "content-type": "application/json" }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }) });
    } catch {
      return red("baglanti_yok");
    }
    let g: Record<string, unknown> | null = null;
    try {
      g = (await y.json()) as Record<string, unknown> | null;
    } catch {
      /* an answer without a body is a failure below */
    }
    if (y.status >= 200 && y.status < 300 && g) {
      // the reads carry the maintenance mark; a write that went through says there is none
      if (yol === "oku" || yol === "ofis" || yol === "yaz" || yol === "duzenle") bakimYaz(g.bakim === true);
      return tamam(g);
    }
    if (g?.kod === "bakimda") bakimYaz(true);
    return hataCevir(y.status, g);
  }

  const bosalt = (dosya: string) => {
    for (const k of [...onbellek.keys()]) if (k.startsWith(`${dosya}\u0001`)) onbellek.set(k, { surum: -1, degerler: [] });
    anlik = null;
  };

  async function okuIc(dosya: string, araliklar: readonly string[]): Promise<Sonuc<Deger[][][]>> {
    if (araliklar.length === 0) return tamam([]);
    const anahtar = `${dosya}\u0001${araliklar.join("\u0002")}`;
    const eski = onbellek.get(anahtar);
    const s = await cagir("oku", "post", { ortam, dosya, araliklar, ...(eski && eski.surum >= 0 ? { surum: eski.surum } : {}) });
    if (!s.ok) return s;
    if (s.deger.degismedi === true && eski && eski.surum >= 0) return tamam(structuredClone(eski.degerler));
    const d = dizi(s.deger.degerler);
    if (d.length !== araliklar.length) return red("baglanti_yok");
    if (onbellek.size > 300) onbellek.clear();
    if (typeof s.deger.surum === "number") onbellek.set(anahtar, { surum: s.deger.surum, degerler: structuredClone(d) });
    return tamam(d);
  }

  async function yazIc(yol: "yaz" | "duzenle", dosya: string, govde: Record<string, unknown>): Promise<Sonuc<void>> {
    const s = await cagir(yol, "post", { ortam, dosya, ...govde });
    bosalt(dosya); // after our own write the counter has moved: nothing read before it may be answered from memory
    return s.ok ? tamam(undefined) : s;
  }

  const plug: SheetsDb = {
    async oku(dosya, aralik) {
      const s = await okuIc(dosya, [aralik]);
      return s.ok ? tamam(s.deger[0] ?? []) : s;
    },
    okuCok: (dosya, araliklar) => okuIc(dosya, araliklar),
    yaz: (dosya, aralik, degerler) => yazIc("yaz", dosya, { yazimlar: [{ aralik, degerler }] }),
    // the relay looks at the guard's cells again inside its write turn, so a save made in between is never overwritten
    yazCok: (dosya, yazimlar, beklenen) => (yazimlar.length === 0 ? Promise.resolve(tamam(undefined)) : yazIc("yaz", dosya, { yazimlar, ...(beklenen ? { beklenen: { r: beklenen.araliklar, h: beklenenOzeti(beklenen.deger) } } : {}) })),
    duzenle: (dosya, istekler) => yazIc("duzenle", dosya, { istekler }),

    async bilgi(dosya) {
      const s = await cagir(`bilgi?ortam=${ortam}&dosya=${encodeURIComponent(dosya)}`, "get");
      if (!s.ok) return s;
      const b = s.deger.bilgi as DosyaBilgi | undefined;
      return b && Array.isArray(b.sekmeler) ? tamam(b) : red("baglanti_yok");
    },
    async yapi(dosya) {
      const s = await cagir(`yapi?ortam=${ortam}&dosya=${encodeURIComponent(dosya)}`, "get");
      if (!s.ok) return s;
      const y = s.deger.yapi as DosyaYapisi | undefined;
      return y && Array.isArray(y.sekmeler) ? tamam(y) : red("baglanti_yok");
    },

    async numaraAyir(dosya, onek, _etiket, adet, en) {
      const s = await cagir("numara", "post", { ortam, dosya, onek, adet, en });
      bosalt(dosya);
      const son = s.ok ? s.deger.son : null;
      return typeof son === "number" && Number.isInteger(son) && son >= adet ? son : null;
    },

    async masrafDefteriAc(yil) {
      const s = await cagir("masraf-defteri-ac", "post", { ortam, yil });
      // the settings file and the ledger list moved: nothing read before may be answered from memory
      onbellek.clear();
      anlik = null;
      if (!s.ok) return s.kod === "masraf_yili_gecersiz" ? red("masraf_yili_gecersiz", { yil: String(yil) }) : s;
      const { id, ad, acildi } = s.deger;
      return typeof id === "string" && id !== "" && typeof ad === "string" && typeof acildi === "boolean" ? tamam({ id, ad, acildi }) : red("baglanti_yok");
    },

    async ofis(dosyalar) {
      const anahtar = [...dosyalar].join("\u0002");
      const bilinen = anlik && anlik.anahtar === anahtar ? anlik.deger : null;
      const s = await cagir("ofis", "post", { ortam, dosyalar, ...(bilinen ? { surum: bilinen.surum } : {}) });
      if (!s.ok) return s;
      if (s.deger.degismedi === true && bilinen) return tamam(structuredClone(bilinen));
      if (typeof s.deger.surum !== "number" || typeof s.deger.dosyalar !== "object" || s.deger.dosyalar === null) return red("baglanti_yok");
      const yeni: OfisAnlik = { surum: s.deger.surum, dosyalar: s.deger.dosyalar as Record<string, OfisDosyasi>, yok: Array.isArray(s.deger.yok) ? (s.deger.yok as string[]) : [] };
      anlik = { anahtar, deger: structuredClone(yeni) };
      return tamam(yeni);
    },


    async onYukle(dosyalar) {
      const s = await plug.ofis(dosyalar);
      if (!s.ok) return s;
      return tamam(gorunum(plug, new Map(Object.entries(structuredClone(s.deger.dosyalar)))));
    },
  };
  return plug;
}

import type { Deger } from "../cekirdek/kayit";
import { red, tamam } from "../cekirdek/yanit";
import { araligiOku } from "./a1";
import type { DosyaBilgi, DosyaYapisi, SheetsPlug } from "./sheets";

interface SahteSekme {
  sekmeId: number;
  ad: string;
  hucre: Deger[][];
  /** Like Google: a write beyond the grid fails until the grid is extended. */
  satirLimit: number;
  sutunLimit: number;
  donuk: number;
  korumalar: { aciklama: string; yalnizUyari: boolean; baslangicSutun: number; bitisSutun: number }[];
  dogrulama: Map<number, { liste: string[]; sert: boolean; tur: string }>;
  bicim: Map<number, string>;
  meta: Map<string, string>;
}

interface SahteDosya {
  ad: string;
  meta: Map<string, string>;
  locale: string;
  saatDilimi: string;
  sekmeler: SahteSekme[];
}

export interface SahteSheets extends SheetsPlug {
  /** Test set-up: a file with tabs and cells. */
  dosyaKur(dosya: string, ad: string, sekmeler: Record<string, Deger[][]>, ayar?: { locale?: string; saatDilimi?: string; sekmeIdleri?: Record<string, number> }): void;
  /** Test peek at the stored cells, as the sheet really holds them. */
  hucreler(dosya: string, sekme: string): Deger[][];
  /** The next `n` calls fail with this code (a quota or network failure). */
  hataVer(kod: "kota" | "baglanti_yok", n?: number): void;
  /** A hand edit by another person between our reads. */
  elleYaz(dosya: string, sekme: string, satir: number, sutun: number, deger: Deger): void;
  /** Test peek: the structure the service would report. */
  yapiOku(dosya: string): DosyaYapisi;
  /** Test set-up: a spreadsheet-level developer metadata entry (for example `kcd-duzen`). */
  metaKoy(dosya: string, anahtar: string, deger: string): void;
  cagriSayisi(): number;
}

/** What the service returns for a read: the asked rectangle, trailing empty cells and rows dropped, text kept as is. */
const bosYapi = () => ({ donuk: 0, korumalar: [], dogrulama: new Map<number, { liste: string[]; sert: boolean; tur: string }>(), bicim: new Map<number, string>(), meta: new Map<string, string>() });

function kes(satirlar: Deger[][]): Deger[][] {
  const s = satirlar.map((r) => {
    const k = [...r];
    while (k.length && (k[k.length - 1] === "" || k[k.length - 1] === null)) k.pop();
    return k;
  });
  while (s.length && s[s.length - 1]?.length === 0) s.pop();
  return s;
}

export function sheetsSahte(): SahteSheets {
  const dosyalar = new Map<string, SahteDosya>();
  let sonrakiId = 1;
  let hata: { kod: "kota" | "baglanti_yok"; kalan: number } | null = null;
  let cagri = 0;

  const al = (dosya: string, ad: string) => {
    const d = dosyalar.get(dosya);
    const s = d?.sekmeler.find((x) => x.ad === ad);
    return { d, s };
  };
  const hataMi = () => {
    cagri++;
    if (hata && hata.kalan > 0) {
      hata.kalan--;
      return hata.kod;
    }
    return null;
  };
  const hucreOku = (s: SahteSekme, satir: number, sutun: number): Deger => s.hucre[satir - 1]?.[sutun - 1] ?? "";

  return {
    dosyaKur(dosya, ad, sekmeler, ayar) {
      dosyalar.set(dosya, {
        ad,
        meta: new Map(),
        locale: ayar?.locale ?? "tr_TR",
        saatDilimi: ayar?.saatDilimi ?? "Europe/Istanbul",
        sekmeler: Object.entries(sekmeler).map(([sekmeAd, hucre]) => ({ sekmeId: ayar?.sekmeIdleri?.[sekmeAd] ?? sonrakiId++, ad: sekmeAd, hucre: hucre.map((r) => [...r]), satirLimit: Math.max(1000, hucre.length), sutunLimit: Math.max(26, ...hucre.map((r) => r.length)), ...bosYapi() })),
      });
    },
    hucreler: (dosya, sekme) => al(dosya, sekme).s?.hucre.map((r) => [...r]) ?? [],
    hataVer(kod, n = 1) {
      hata = { kod, kalan: n };
    },
    elleYaz(dosya, sekme, satir, sutun, deger) {
      const { s } = al(dosya, sekme);
      if (!s) throw new Error("sekme yok");
      while (s.hucre.length < satir) s.hucre.push([]);
      const r = s.hucre[satir - 1] as Deger[];
      while (r.length < sutun) r.push("");
      r[sutun - 1] = deger;
    },
    cagriSayisi: () => cagri,

    async oku(dosya, aralik) {
      const k = hataMi();
      if (k) return red(k);
      const a = araligiOku(aralik);
      if (!a || a.sekme === null) return red("aralik_gecersiz", { aralik });
      const { d, s } = al(dosya, a.sekme);
      if (!d) return red("baglanti_yok");
      if (!s) return red("sekme_yok", { sekme: a.sekme });
      const son = a.satir2 ?? Math.max(s.hucre.length, a.satir1);
      const sutun2 = a.sutun2 ?? Math.max(a.sutun1, ...s.hucre.map((r) => r.length));
      const cikti: Deger[][] = [];
      for (let r = a.satir1; r <= son; r++) {
        const satir: Deger[] = [];
        for (let c = a.sutun1; c <= sutun2; c++) satir.push(hucreOku(s, r, c));
        cikti.push(satir);
      }
      return tamam(kes(cikti));
    },

    async okuCok(dosya, araliklar) {
      const cikti: Deger[][][] = [];
      for (const a of araliklar) {
        const s = await this.oku(dosya, a);
        if (!s.ok) return s;
        cikti.push(s.deger);
      }
      return tamam(cikti);
    },

    async yaz(dosya, aralik, degerler) {
      const k = hataMi();
      if (k) return red(k);
      const a = araligiOku(aralik);
      if (!a || a.sekme === null) return red("aralik_gecersiz", { aralik });
      const { s } = al(dosya, a.sekme);
      if (!s) return red("sekme_yok", { sekme: a.sekme });
      const sonSatir = a.satir1 + degerler.length - 1;
      const sonSutun = a.sutun1 + Math.max(0, ...degerler.map((r) => r.length)) - 1;
      if (sonSatir > s.satirLimit || sonSutun > s.sutunLimit) return red("aralik_gecersiz", { aralik });
      degerler.forEach((satir, i) =>
        satir.forEach((v, j) => {
          if (v === null) return; // the service skips null
          while (s.hucre.length < a.satir1 + i) s.hucre.push([]);
          const r = s.hucre[a.satir1 + i - 1] as Deger[];
          while (r.length < a.sutun1 + j) r.push("");
          // like the sheet: a leading apostrophe forces text and is not stored
          r[a.sutun1 + j - 1] = typeof v === "string" && v.startsWith("'") ? v.slice(1) : v;
        }),
      );
      return tamam(undefined);
    },

    /** All or nothing, like the service's batched value write: every range is checked before the first cell changes. */
    async yazCok(dosya, yazimlar) {
      const k = hataMi();
      if (k) return red(k);
      for (const y of yazimlar) {
        const a = araligiOku(y.aralik);
        if (!a || a.sekme === null) return red("aralik_gecersiz", { aralik: y.aralik });
        const { s } = al(dosya, a.sekme);
        if (!s) return red("sekme_yok", { sekme: a.sekme });
        const sonSatir = a.satir1 + y.degerler.length - 1;
        const sonSutun = a.sutun1 + Math.max(0, ...y.degerler.map((r) => r.length)) - 1;
        if (sonSatir > s.satirLimit || sonSutun > s.sutunLimit) return red("aralik_gecersiz", { aralik: y.aralik });
      }
      for (const y of yazimlar) {
        const s = await this.yaz(dosya, y.aralik, y.degerler);
        if (!s.ok) return s;
      }
      return tamam(undefined);
    },

    async bilgi(dosya) {
      const k = hataMi();
      if (k) return red(k);
      const d = dosyalar.get(dosya);
      if (!d) return red("baglanti_yok");
      const b: DosyaBilgi = {
        ad: d.ad,
        locale: d.locale,
        saatDilimi: d.saatDilimi,
        sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satirLimit, sutun: s.sutunLimit })),
      };
      return tamam(b);
    },

    async duzenle(dosya, istekler) {
      const k = hataMi();
      if (k) return red(k);
      const d = dosyalar.get(dosya);
      if (!d) return red("baglanti_yok");
      // all or nothing, like batchUpdate: work on a copy, keep it only when every request is valid
      const taslak = structuredClone(d);
      for (const i of istekler) if (!istekUygula(taslak, i as Record<string, unknown>, () => sonrakiId++)) return red("baglanti_yok");
      dosyalar.set(dosya, taslak);
      return tamam(undefined);
    },

    async yapi(dosya) {
      const k = hataMi();
      if (k) return red(k);
      const d = dosyalar.get(dosya);
      return d ? tamam(yapiOlustur(d)) : red("baglanti_yok");
    },
    yapiOku(dosya) {
      const d = dosyalar.get(dosya);
      if (!d) throw new Error("dosya yok");
      return yapiOlustur(d);
    },
    metaKoy(dosya, anahtar, deger) {
      dosyalar.get(dosya)?.meta.set(anahtar, deger);
    },
  };
}

type Istek = Record<string, unknown>;
type Aralik = { sheetId?: number; startRowIndex?: number; endRowIndex?: number; startColumnIndex?: number; endColumnIndex?: number };

function yapiOlustur(d: SahteDosya): DosyaYapisi {
  return {
    meta: Object.fromEntries(d.meta),
    sekmeler: d.sekmeler.map((s) => ({
      sekmeId: s.sekmeId,
      ad: s.ad,
      donukSatir: s.donuk,
      sutunSayisi: s.sutunLimit,
      korumalar: s.korumalar.map((x) => ({ ...x })),
      dogrulamalar: [...s.dogrulama].map(([sutun, v]) => ({ sutun, liste: v.tur === "liste", sert: v.sert })),
      bicimler: Object.fromEntries(s.bicim),
      meta: Object.fromEntries(s.meta),
    })),
  };
}

/** One batchUpdate request on a copy of the file. Returns false for a request the service would refuse. */
function istekUygula(d: SahteDosya, i: Istek, yeniId: () => number): boolean {
  const sek = (id: unknown) => d.sekmeler.find((x) => x.sekmeId === id);
  const [tur] = Object.keys(i);
  const g = (tur ? i[tur] : undefined) as Istek | undefined;
  if (!tur || !g) return false;
  switch (tur) {
    case "appendDimension": {
      const hedef = sek(g.sheetId);
      const uzunluk = g.length as number | undefined;
      if (!hedef || !uzunluk || uzunluk < 1) return false;
      if (g.dimension === "ROWS") hedef.satirLimit += uzunluk; // katman: baslik-degil
      else hedef.sutunLimit += uzunluk;
      return true;
    }
    case "addSheet": {
      const o = (g.properties ?? {}) as { title?: string; sheetId?: number; gridProperties?: { frozenRowCount?: number } };
      if (!o.title || d.sekmeler.some((x) => x.ad === o.title)) return false;
      d.sekmeler.push({ sekmeId: o.sheetId ?? yeniId(), ad: o.title, hucre: [], satirLimit: 1000, sutunLimit: 26, ...bosYapi(), donuk: o.gridProperties?.frozenRowCount ?? 0 });
      return true;
    }
    case "updateCells": {
      const bas = g.start as { sheetId?: number; rowIndex?: number; columnIndex?: number } | undefined;
      const hedef = sek(bas?.sheetId);
      if (!bas || !hedef) return false;
      const satirlar = (g.rows ?? []) as { values?: { userEnteredValue?: { stringValue?: string; numberValue?: number; formulaValue?: string } }[] }[];
      for (let r = 0; r < satirlar.length; r++) {
        const hucreler = satirlar[r]?.values ?? [];
        for (let c = 0; c < hucreler.length; c++) {
          const v = hucreler[c]?.userEnteredValue;
          const deger = v?.stringValue ?? v?.numberValue ?? v?.formulaValue;
          if (deger === undefined) continue;
          const satir = (bas.rowIndex ?? 0) + r;
          const sutun = (bas.columnIndex ?? 0) + c;
          if (satir >= hedef.satirLimit || sutun >= hedef.sutunLimit) return false;
          while (hedef.hucre.length <= satir) hedef.hucre.push([]);
          const sat = hedef.hucre[satir] as Deger[];
          while (sat.length <= sutun) sat.push("");
          sat[sutun] = deger;
        }
      }
      return true;
    }
    case "repeatCell": {
      const a = (g.range ?? {}) as Aralik;
      const hedef = sek(a.sheetId);
      if (!hedef) return false;
      const desen = (((g.cell as Istek | undefined)?.userEnteredFormat as Istek | undefined)?.numberFormat as { pattern?: string } | undefined)?.pattern;
      if (desen && (a.startRowIndex ?? 0) <= 1) for (let c = a.startColumnIndex ?? 0; c < (a.endColumnIndex ?? (a.startColumnIndex ?? 0) + 1); c++) hedef.bicim.set(c, desen);
      return true;
    }
    case "setDataValidation": {
      const a = (g.range ?? {}) as Aralik;
      const hedef = sek(a.sheetId);
      if (!hedef) return false;
      const kural = g.rule as { condition?: { type?: string; values?: { userEnteredValue?: string }[] }; strict?: boolean } | undefined;
      for (let c = a.startColumnIndex ?? 0; c < (a.endColumnIndex ?? (a.startColumnIndex ?? 0) + 1); c++) {
        if (!kural) hedef.dogrulama.delete(c);
        else hedef.dogrulama.set(c, { liste: (kural.condition?.values ?? []).map((x) => x.userEnteredValue ?? ""), sert: kural.strict === true, tur: kural.condition?.type === "ONE_OF_LIST" ? "liste" : "diger" }); // katman: baslik-degil
      }
      return true;
    }
    case "addProtectedRange": {
      const r = (g.protectedRange ?? {}) as { range?: Aralik; description?: string; warningOnly?: boolean };
      const hedef = sek(r.range?.sheetId);
      if (!hedef || !r.range) return false;
      hedef.korumalar.push({ aciklama: r.description ?? "", yalnizUyari: r.warningOnly === true, baslangicSutun: r.range.startColumnIndex ?? 0, bitisSutun: r.range.endColumnIndex ?? (r.range.startColumnIndex ?? 0) + 1 });
      return true;
    }
    case "updateSheetProperties": {
      const o = (g.properties ?? {}) as { sheetId?: number; title?: string; gridProperties?: { frozenRowCount?: number } };
      const hedef = sek(o.sheetId);
      if (!hedef) return false;
      if (o.gridProperties?.frozenRowCount !== undefined) hedef.donuk = o.gridProperties.frozenRowCount;
      if (o.title) hedef.ad = o.title;
      return true;
    }
    case "createDeveloperMetadata": {
      const m = (g.developerMetadata ?? {}) as { metadataKey?: string; metadataValue?: string; location?: { spreadsheet?: boolean; sheetId?: number } };
      if (!m.metadataKey) return false;
      const harita = m.location?.spreadsheet ? d.meta : sek(m.location?.sheetId)?.meta;
      if (!harita || harita.has(m.metadataKey)) return false;
      harita.set(m.metadataKey, m.metadataValue ?? "");
      return true;
    }
    case "updateDeveloperMetadata": {
      const f = (g.dataFilters as { developerMetadataLookup?: { metadataKey?: string; locationType?: string } }[] | undefined)?.[0]?.developerMetadataLookup;
      const deger = (g.developerMetadata as { metadataValue?: string } | undefined)?.metadataValue;
      if (!f?.metadataKey || deger === undefined || !d.meta.has(f.metadataKey)) return false;
      d.meta.set(f.metadataKey, deger);
      return true;
    }
    default:
      return false;
  }
}

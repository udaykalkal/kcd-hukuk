import type { Deger } from "../cekirdek/kayit";
import { red, tamam } from "../cekirdek/yanit";
import { araligiOku } from "./a1";
import type { DosyaBilgi, SheetsPlug } from "./sheets";

interface SahteSekme {
  sekmeId: number;
  ad: string;
  hucre: Deger[][];
  /** Like Google: a write beyond the grid fails until the grid is extended. */
  satirLimit: number;
  sutunLimit: number;
}

interface SahteDosya {
  ad: string;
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
  cagriSayisi(): number;
}

/** What the service returns for a read: the asked rectangle, trailing empty cells and rows dropped, text kept as is. */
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
        locale: ayar?.locale ?? "tr_TR",
        saatDilimi: ayar?.saatDilimi ?? "Europe/Istanbul",
        sekmeler: Object.entries(sekmeler).map(([sekmeAd, hucre]) => ({ sekmeId: ayar?.sekmeIdleri?.[sekmeAd] ?? sonrakiId++, ad: sekmeAd, hucre: hucre.map((r) => [...r]), satirLimit: Math.max(1000, hucre.length), sutunLimit: Math.max(26, ...hucre.map((r) => r.length)) })),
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
      for (const i of istekler) {
        const uzat = (i as { appendDimension?: { sheetId?: number; dimension?: string; length?: number } }).appendDimension;
        if (uzat) {
          const hedef = d.sekmeler.find((x) => x.sekmeId === uzat.sheetId);
          if (!hedef || !uzat.length || uzat.length < 1) return red("baglanti_yok");
          if (uzat.dimension === "ROWS") hedef.satirLimit += uzat.length; // katman: baslik-degil
          else hedef.sutunLimit += uzat.length;
          continue;
        }
        const ekle = (i as { addSheet?: { properties?: { title?: string } } }).addSheet;
        if (ekle) {
          const ad = ekle.properties?.title ?? "";
          if (!ad || d.sekmeler.some((s) => s.ad === ad)) return red("baglanti_yok");
          d.sekmeler.push({ sekmeId: sonrakiId++, ad, hucre: [], satirLimit: 1000, sutunLimit: 26 });
        }
      }
      return tamam(undefined);
    },
  };
}

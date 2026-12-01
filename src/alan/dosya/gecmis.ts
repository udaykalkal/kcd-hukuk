import { kayitAnahtari } from "../../cekirdek/kayit";
import { tarihOku } from "../../cekirdek/tarih";
import type { AlanBaslik } from "../../sema/baslik";
import { BELGE_ALAN, GOREV_ALAN, NOT_ALAN, SURE_ALAN, TEBLIGAT_ALAN } from "../../sema/kayitlar";
import { DURUSMA_ALAN } from "../../sema/listeler";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { tabloOku } from "../../sema/oku";
import type { OfisFotografi } from "./sorgular";

/** One line of a file's history (contract C-3.3). `tarih` is `YYYY-AA-GG`, or empty when the row has no readable day. */
export interface GecmisSatiri {
  tarih: string;
  tur: "durusma" | "sure" | "teblig" | "gorev" | "not" | "belge" | "odeme";
  baslik: string;
  ayrinti?: string;
  durum?: string;
}

type Satir = Record<string, string>;

/** The rows of a grid under its heading row; an unreadable grid (repeated heading) gives none. */
function satirlar(grid: string[][] | undefined, alanlar: readonly AlanBaslik[]): Satir[] {
  if (!grid || grid.length < 2) return [];
  const o = tabloOku(grid[0] ?? [], grid.slice(1), alanlar);
  return o.ok ? o.deger.satirlar : [];
}

/** The day of a cell ("GG.AA.YYYY", "YYYY-AA-GG", with or without a time after it) as `YYYY-AA-GG`; empty when unreadable. */
function gun(ham: string | undefined): string {
  const t = (ham ?? "").trim().split(/\s+/)[0] ?? "";
  const o = tarihOku(t);
  return o.ok ? o.deger : "";
}

const dolu = (s: string | undefined): string => (s ?? "").trim();
/** "Süre açıldı: Cevap"; with no name just "Süre açıldı" (no colon, no dangling dot). */
const baslikla = (on: string, ad: string | undefined): string => (dolu(ad) ? `${on}: ${dolu(ad)}` : on);
const parcala = (...p: (string | undefined)[]): string => p.map(dolu).filter(Boolean).join(" · ");

/** Everything the office recorded on one file, newest first (a line without a day goes last). */
export function dosyaGecmisi(f: OfisFotografi | null, kayitNo: string): GecmisSatiri[] {
  if (!f || !kayitNo) return [];
  const anahtar = kayitAnahtari(kayitNo);
  const bu = (no: string | undefined): boolean => kayitAnahtari(no ?? "") === anahtar;
  const canli = (no: string | undefined): boolean => !f.emekli.has(kayitAnahtari(no ?? ""));
  const cikti: GecmisSatiri[] = [];
  const ekle = (s: Omit<GecmisSatiri, "ayrinti" | "durum"> & { ayrinti?: string | undefined; durum?: string | undefined }): void => {
    const { ayrinti, durum, ...o } = s;
    cikti.push({ ...o, ...(dolu(ayrinti) ? { ayrinti: dolu(ayrinti) } : {}), ...(dolu(durum) ? { durum: dolu(durum) } : {}) });
  };

  for (const [grid, durum] of [[f.durusmalar, "Bekliyor"], [f.bitenDurusmalar, "Bitti"]] as const) {
    for (const s of satirlar(grid, DURUSMA_ALAN)) {
      if (!bu(s.dosya) || !canli(s.kayit)) continue;
      ekle({ tarih: gun(s.tarih), tur: "durusma", baslik: parcala("Duruşma", s.mahkeme), ayrinti: parcala(s.saat, s.sonuc), durum: durum });
    }
  }

  for (const s of satirlar(f.sureler, SURE_ALAN)) {
    if (!bu(s.dosyaNo) || !canli(s.kayit)) continue;
    const ad = dolu(s.tur);
    const son = gun(s.son);
    const iptal = /iptal/i.test(s.durum ?? "");
    ekle({ tarih: gun(s.baslangic) || gun(s.neZaman) || son, tur: "sure", baslik: baslikla("Süre açıldı", ad), ayrinti: son ? `Son gün ${s.son}` : "", durum: s.durum });
    if (dolu(s.tamamlanma)) ekle({ tarih: gun(s.tamamlanma), tur: "sure", baslik: baslikla("Süre tamamlandı", ad), ayrinti: s.tamamlayan, durum: "Tamamlandı" });
    if (iptal) ekle({ tarih: gun(s.neZaman) || son, tur: "sure", baslik: baslikla("Süre iptal edildi", ad), ayrinti: s.neden, durum: "İptal" });
  }
  // undone (retired) deadlines travel apart; they are the "cancelled" lines
  for (const s of satirlar(f.geriAlinanSureler, SURE_ALAN)) {
    if (!bu(s.dosyaNo)) continue;
    ekle({ tarih: gun(s.neZaman) || gun(s.baslangic) || gun(s.son), tur: "sure", baslik: baslikla("Süre iptal edildi", s.tur), ayrinti: s.neden, durum: "İptal" });
  }

  for (const s of satirlar(f.tebligatlar, TEBLIGAT_ALAN)) {
    if (!bu(s.dosyaNo) || !canli(s.kayit)) continue;
    ekle({ tarih: gun(s.teblig), tur: "teblig", baslik: baslikla("Tebliğ", s.konu), ayrinti: s.kaynak, durum: s.durum });
  }

  for (const s of satirlar(f.gorevler, GOREV_ALAN)) {
    if (!bu(s.dosyaNo) || !canli(s.kayit)) continue;
    ekle({ tarih: gun(s.olusturma) || gun(s.son), tur: "gorev", baslik: dolu(s.gorev) || "Görev", ayrinti: s.son ? `Son tarih ${s.son}` : "", durum: dolu(s.tamamlanma) ? "Tamamlandı" : s.durum });
  }

  for (const s of satirlar(f.notlar, NOT_ALAN)) {
    if (!bu(s.kayit) || !canli(s.no)) continue;
    ekle({ tarih: gun(s.tarih), tur: "not", baslik: dolu(s.not) || "Not", ayrinti: s.kim });
  }

  for (const s of satirlar(f.belgeKayitlari, BELGE_ALAN)) {
    if (!bu(s.dosyaNo) || !canli(s.kayit)) continue;
    ekle({ tarih: gun(s.gonderim) || gun(s.neZaman), tur: "belge", baslik: dolu(s.ad) || "Belge", ayrinti: parcala(s.tur, s.kanal), durum: s.durum });
  }

  for (const s of satirlar(f.masraf, MASRAF_DEFTER_ALAN)) {
    if (!bu(s.dosyaNo) || !canli(s.kayit)) continue;
    const tutar = dolu(s.gider) ? `Gider ${dolu(s.gider)}` : dolu(s.gelir) ? `Gelir ${dolu(s.gelir)}` : "";
    ekle({ tarih: gun(s.tarih), tur: "odeme", baslik: dolu(s.nevi) || "Ödeme", ayrinti: parcala(s.aciklama, tutar), durum: s.durum });
  }

  // newest first; a stable sort keeps the order above for lines of the same day, and lines without a day go last
  return cikti
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (a.s.tarih === b.s.tarih ? a.i - b.i : a.s.tarih === "" ? 1 : b.s.tarih === "" ? -1 : b.s.tarih.localeCompare(a.s.tarih)))
    .map((x) => x.s);
}

/** The newest events of a file (eight by default), for a short list on a card. */
export function sonOlaylar(f: OfisFotografi | null, kayitNo: string, adet = 8): GecmisSatiri[] {
  return dosyaGecmisi(f, kayitNo).slice(0, adet);
}

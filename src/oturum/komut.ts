import { TUR, turTanimiAl } from "../sema/tur";

/** The tab kind word of a year grid (docs/sozlesme/gelir.md). */
const TUR_IZGARA = "AY_TABLOSU";
import type { SekmeBaglami, YurutucuBaglami } from "../veri/yurutucu";
import type { DosyaIcerik, Magaza, TabloIcerik } from "./baglan";

function baglamlaSekme(d: DosyaIcerik, t: TabloIcerik): SekmeBaglami | null {
  if (t.baslik === null || t.hata !== null) return null;
  // a year grid of month blocks: cells by position, no kayıt no
  if (t.sekme.tur === TUR_IZGARA) return { dosyaId: d.id, sekmeId: t.sekme.sheetId, ad: t.baslik, baslikSatiri: 1, veriBaslangici: 2, alanlar: [], kayitAlani: "", izgara: true };
  const tanim = turTanimiAl(d.rol, t.sekme.tur);
  if (!tanim) return null;
  const kayitAlani = tanim.alanlar.find((a) => a.tur === "kayitNo")?.alan ?? tanim.bilesik?.[0];
  if (!kayitAlani) return null;
  return { dosyaId: d.id, sekmeId: t.sekme.sheetId, ad: t.baslik, baslikSatiri: t.sekme.baslikSatiri, veriBaslangici: t.sekme.veriBaslangici, alanlar: tanim.alanlar, kayitAlani, ...(tanim.bilesik ? { bilesik: tanim.bilesik } : {}) };
}

/**
 * How the executor finds a tab in this session's store: by the file's Drive id and the tab's numeric sheet id, with the
 * tab's present title for the ranges. Nothing here reads a sheet.
 */
export function baglamKur(m: Magaza): YurutucuBaglami {
  const dosyaBul = (id: string): DosyaIcerik | undefined => [...Object.values(m.dosyalar), ...(m.baglantiDosyasi ? [m.baglantiDosyasi] : [])].find((d) => d.id === id);
  return {
    sekme(dosya, sekmeId) {
      const d = dosyaBul(dosya);
      const t = d?.tablolar.find((x) => x.sekme.sheetId === sekmeId);
      return d && t ? baglamlaSekme(d, t) : null;
    },
    silinenYok: (dosya) => m.baglantiDosyasi?.id === dosya,
    ham(dosya, sekmeId) {
      const t = dosyaBul(dosya)?.tablolar.find((x) => x.sekme.sheetId === sekmeId);
      return t?.ham ?? null;
    },
    silinen(dosya) {
      const d = dosyaBul(dosya);
      const t = d?.tablolar.find((x) => x.sekme.tur === TUR.silinen);
      return d && t ? baglamlaSekme(d, t) : null;
    },
  };
}

import { TUR, turTanimiAl } from "../sema/tur";
import type { SekmeBaglami, YurutucuBaglami } from "../veri/yurutucu";
import type { DosyaIcerik, Magaza, TabloIcerik } from "./baglan";

function baglamlaSekme(d: DosyaIcerik, t: TabloIcerik): SekmeBaglami | null {
  const tanim = turTanimiAl(d.rol, t.sekme.tur);
  const kayitAlani = tanim?.alanlar.find((a) => a.tur === "kayitNo")?.alan;
  // a tab with no kayıt no of its own (TAKSİTLER) and a tab that was not found cannot be written by number
  if (!tanim || !kayitAlani || t.baslik === null || t.hata !== null) return null;
  return { dosyaId: d.id, sekmeId: t.sekme.sheetId, ad: t.baslik, baslikSatiri: t.sekme.baslikSatiri, veriBaslangici: t.sekme.veriBaslangici, alanlar: tanim.alanlar, kayitAlani };
}

/**
 * How the executor finds a tab in this session's store: by the file's Drive id and the tab's numeric sheet id, with the
 * tab's present title for the ranges. Nothing here reads a sheet.
 */
export function baglamKur(m: Magaza): YurutucuBaglami {
  const dosyaBul = (id: string): DosyaIcerik | undefined => Object.values(m.dosyalar).find((d) => d.id === id);
  return {
    sekme(dosya, sekmeId) {
      const d = dosyaBul(dosya);
      const t = d?.tablolar.find((x) => x.sekme.sheetId === sekmeId);
      return d && t ? baglamlaSekme(d, t) : null;
    },
    silinen(dosya) {
      const d = dosyaBul(dosya);
      const t = d?.tablolar.find((x) => x.sekme.tur === TUR.silinen);
      return d && t ? baglamlaSekme(d, t) : null;
    },
  };
}

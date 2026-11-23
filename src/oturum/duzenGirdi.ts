import { TUR_TANIMI } from "../sema/tur";
import type { DuzenDosyaGirdi, DuzenSekmeGirdi } from "../veri/duzen";
import type { Magaza } from "./baglan";

const DOSYA_ROLU: Record<string, DuzenDosyaGirdi["dosya"]> = { muvekkil: "muvekkil", dosya: "dosya", durusma: "durusma", uygulama: "uygulama", gelir: "gelir" };

/** What the format run needs of each bound office file, from this session's store. Nothing is read from a sheet here. */
export function duzenGirdileri(m: Magaza): DuzenDosyaGirdi[] {
  const b = m.baglanti;
  if (!b) return [];
  const ekip = b.ekip.filter((u) => u.aktif).map((u) => u.kisa);
  const cikti: DuzenDosyaGirdi[] = [];
  for (const d of Object.values(m.dosyalar)) {
    const dosya = DOSYA_ROLU[d.rol];
    if (!dosya || d.hata) continue;
    const sekmeler: DuzenSekmeGirdi[] = [];
    for (const t of d.tablolar) {
      if (t.baslik === null || t.hata !== null) continue;
      const tanim = TUR_TANIMI[t.sekme.tur];
      const kayit = tanim?.alanlar.find((a) => a.tur === "kayitNo");
      sekmeler.push({ sekmeId: t.sekme.sheetId, baslik: t.baslik, tur: t.sekme.tur, baslikSatiri: t.sekme.baslikSatiri, veriBaslangici: t.sekme.veriBaslangici, kayitBasliklari: kayit ? [...kayit.basliklar, ...(kayit.takma ?? [])] : [] });
    }
    cikti.push({ dosya, dosyaId: d.id, sekmeler, anaBuro: b.anaBuro, ekip });
  }
  return cikti;
}

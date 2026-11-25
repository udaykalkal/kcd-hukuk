import type { AktarimGirdisi, KaynakTablo } from "../alan/aktarim/tip";
import type { Magaza } from "./baglan";

/**
 * The data the session already holds, in the shape the conversion reads: every table of every bound file with its records and
 * the reader's findings, and the connection file's offices, settings, counters, folders, calendars and team. Nothing is read from
 * Google and nothing is kept; the PIN hashes of the team are not carried.
 */
export function aktarimGirdisi(m: Magaza, devirGunu: string): AktarimGirdisi {
  const tablolar: KaynakTablo[] = [];
  for (const [rol, d] of Object.entries(m.dosyalar)) {
    if (d.hata) {
      tablolar.push({ dosya: rol, sekme: rol, tur: "dosya", kayitlar: [], sorunlar: [], okunamadi: d.hata });
      continue;
    }
    for (const t of d.tablolar) {
      if (t.hata !== null) {
        tablolar.push({ dosya: rol, sekme: t.baslik ?? t.sekme.ad, tur: t.sekme.tur, kayitlar: [], sorunlar: [], okunamadi: t.hata });
        continue;
      }
      tablolar.push({ dosya: rol, sekme: t.baslik ?? t.sekme.ad, tur: t.sekme.tur, kayitlar: t.okuma?.kayitlar ?? [], numarasizlar: t.okuma?.numarasizKayitlar ?? [], sorunlar: t.okuma?.sorunlar ?? [] });
    }
  }
  const b = m.baglanti;
  return {
    tablolar,
    baglanti: {
      burolar: (b?.burolar ?? []).map((x) => ({ kod: x.kod, ad: x.ad, renk: x.renk, ana: x.ana })),
      ayarlar: b?.ayarlar ?? {},
      numaralar: b?.numaralar ?? {},
      klasorler: (b?.klasorler ?? []).map((k) => ({ rol: k.rol, buro: k.buro, id: k.id, ad: k.ad, yazma: k.yazma })),
      takvimler: b?.takvimler ?? {},
      eposta: b?.eposta ?? {},
    },
    devirGunu,
    ekip: (b?.ekip ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad, gelir: e.gelir, rol: e.rol, buro: e.buro, eposta: e.eposta, aktif: e.aktif })),
  };
}

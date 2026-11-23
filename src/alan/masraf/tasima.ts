import type { KayitNo } from "../../cekirdek/kayit";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { damgala, metin, muvekkilBul, type Baglam } from "../dosya/depo";
import { paraHucre, reddet, trTarih, type KomutSonuc } from "../ortak";
import { onayKontrol, type EskiSekme, type SatirNedeni, type SekmeAnalizi } from "./donusum";
import { baslikNorm } from "../../cekirdek/metin";

const UYARI: Record<SatirNedeni, string> = {
  baslik_tekrari: "Başlık tekrarı",
  ara_toplam: "Ara toplam",
  tarih_degil: "Tarih değil",
  tarih_yok: "Tarih yok",
  tutar_metin: "Tutar metin olarak yazılmış",
  iki_tutar: "İki tutar",
  tutar_yok: "Tutar yok",
  muvekkil_no_yok: "Müvekkil no yok",
  muvekkil_bilinmiyor: "Müvekkil bilinmiyor",
  bakiye_elle: "Bakiye elle yazılmış",
};

const hucre = (v: unknown): string => (v === null || v === undefined ? "" : String(v)).trim();

/**
 * One old tab moves into the ledger as one plan (docs/spec/masraf.md §5.3): a new row per line with content, at the end,
 * values as read (a text amount stays text and the line is marked İncelenecek). The old tab is not touched. The
 * confirmation word and a ledger that is open for writing are checked first; the one-time tool runs on a copy.
 */
export function masrafSekmesiTasi(ctx: Baglam, g: { komutId: string; sekme: EskiSekme; analiz: SekmeAnalizi; onay: { kelime: string } }): KomutSonuc {
  const m = ctx.depo.masraf;
  if (!m) return reddet("sekme_yok", undefined, { sekme: TUR.masraf });
  const o = onayKontrol(g.onay, ctx.kim, ctx.depo.ekip);
  if (o) return o;
  if (!m.yazilabilir) return reddet("masraf_canli_yazilmaz");
  if (g.analiz.durum !== "uygulanacak") return reddet("sekme_tasinamaz", undefined, { neden: g.analiz.neden ?? g.analiz.durum });
  const baslik = (g.sekme.grid[3] ?? []).map((h) => baslikNorm(hucre(h)));
  const sutun = (ad: string) => baslik.indexOf(baslikNorm(ad));
  const c = { tarih: sutun("TARİH"), nevi: sutun("NEVİ"), aciklama: sutun("AÇIKLAMA"), gelir: sutun("GELİR"), gider: sutun("GİDER") }; // katman: baslik-degil
  let en = ctx.depo.seriTavan.X ?? 0;
  for (const k of m.defter.kayitlar) en = Math.max(en, Number(/^X-(\d+)/i.exec(k.kayitNo)?.[1] ?? 0));
  const adimlar: Adim[] = [];
  for (const s of g.analiz.satirlar) {
    const h = g.sekme.grid[s.satir - 1] ?? [];
    const no = `X-${String(++en).padStart(4, "0")}-${ctx.depo.cihazEki}`;
    const muv = s.muvekkilNo ? muvekkilBul(ctx.depo, s.muvekkilNo) : null;
    const tarih = hucre(h[c.tarih]);
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(tarih) ? trTarih(tarih) : tarih;
    const degerler: Record<string, string> = { kayit: no, kaynakSekme: g.sekme.ad, kaynakSatir: String(s.satir), durum: s.tur === "anlasilmayan" ? "İncelenecek" : "" };
    const koy = (alan: string, v: string) => {
      if (v !== "") degerler[alan] = v;
    };
    koy("tarih", iso);
    koy("nevi", c.nevi >= 0 ? hucre(h[c.nevi]) : "");
    koy("aciklama", c.aciklama >= 0 ? hucre(h[c.aciklama]) : "");
    koy("gelir", s.gelir ? paraHucre(s.gelir) : c.gelir >= 0 && s.nedenler.includes("tutar_metin") ? hucre(h[c.gelir]) : "");
    koy("gider", s.gider ? paraHucre(s.gider) : c.gider >= 0 && s.nedenler.includes("tutar_metin") ? hucre(h[c.gider]) : "");
    koy("muvekkilNo", s.muvekkilNo);
    if (muv) koy("muvekkil", metin(muv, "ad"));
    koy("uyari", s.nedenler.map((n) => UYARI[n]).join("; "));
    adimlar.push({ tur: "ekle", sekme: { dosya: m.defter.dosya, sekmeId: m.defter.sekmeId }, kayitNo: no as KayitNo, degerler });
  }
  return { durum: "plan", plan: { komutId: g.komutId, ad: "Masraf sekmesi deftere taşındı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [m.defter], ctx), kirli: [] }, uyarilar: [], etkinlik: `Masraf sekmesi deftere taşındı · ${adimlar.length} satır` };
}

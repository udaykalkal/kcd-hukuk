import { kayitAnahtari } from "../cekirdek/kayit";
import { damgala, refOf, type Baglam } from "../alan/dosya/depo";
import { reddet, type KomutSonuc } from "../alan/ortak";
import { YAZIM_TURLERI, alanYaz, ekDuzeltmeler, yazimAlanlari, type YazimTuru } from "../alan/yazim";
import type { Adim, Hucre } from "../veri/plan";
import type { Magaza } from "./baglan";
import { yazimBaglami, yazimKayitlari } from "./yazimSatir";

export interface YazimDuzeltGirdi {
  komutId: string;
  tur: YazimTuru;
  kayitNo: string;
  /** The fields of the record to write in their corrected form. */
  alanlar: readonly string[];
}

/**
 * "Yazım düzeltme": one record's fields are written in the form the writing rules give. The corrected form is worked out
 * again here from what the cell holds now, never taken from the list the person saw, so a cell changed in the meantime
 * is judged on its present text. A field the rules cannot decide, or that is already right, is left alone.
 */
export function yazimDuzelt(ctx: Baglam, m: Magaza, g: YazimDuzeltGirdi): KomutSonuc {
  if (!YAZIM_TURLERI.includes(g.tur)) return reddet("gecersiz_secim", ["tur"]);
  const k = yazimKayitlari(m).find((x) => x.satir.tur === g.tur && kayitAnahtari(x.satir.kayitNo) === kayitAnahtari(g.kayitNo));
  if (!k) return reddet("kayit_yok");
  const izinli = yazimAlanlari(g.tur);
  const yasak = g.alanlar.filter((a) => !izinli.includes(a));
  if (yasak.length) return reddet("alan_salt_okunur", yasak, { alan: yasak.join(", ") });
  const b = yazimBaglami(m);
  const hucreler: Hucre[] = [];
  for (const alan of g.alanlar) {
    const eski = k.satir.alanlar[alan] ?? "";
    if (eski === "") continue;
    const r = alanYaz(g.tur, alan, eski, b, k.satir.dosyaTuru);
    if (!r || r.soru || r.birakildi) continue;
    if (r.degisti) hucreler.push({ alan, once: eski, sonra: r.deger });
    for (const e of ekDuzeltmeler(g.tur, alan, r, k.satir.alanlar)) {
      if (!izinli.includes(e.alan) || hucreler.some((h) => h.alan === e.alan)) continue;
      hucreler.push({ alan: e.alan, once: k.satir.alanlar[e.alan] ?? "", sonra: e.yeni });
    }
  }
  if (hucreler.length === 0) return reddet("degisiklik_yok");
  const adim: Adim = { tur: "yaz", ref: refOf(k.tablo, k.kayit.kayitNo), hucreler };
  // a hearing's court shapes its Calendar entry; a görev or toplantı with a day shows there too
  const takvimde = (g.tur === "durusma" && hucreler.some((h) => h.alan === "mahkeme")) || ((g.tur === "gorev" || g.tur === "toplanti") && (k.kayit.alanlar.son?.ham ?? "").trim() !== "");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Yazım düzeltildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala([adim], [k.tablo], ctx), kirli: takvimde ? [refOf(k.tablo, k.kayit.kayitNo)] : [] },
    uyarilar: [],
    etkinlik: `Yazım düzeltildi · ${k.kayit.kayitNo}`,
  };
}

import type { KayitNo } from "../../cekirdek/kayit";
import type { Adim } from "../../veri/plan";
import { reddet, type KomutSonuc } from "../ortak";
import { damgala, dosyaBul, kapaliMi, metin, type Baglam, type DosyaTuru } from "./depo";
import { SECILIR_DURUMLAR } from "./durum";
import { refOf } from "./depo";
import { turAktarimi } from "./sorguTur";

/**
 * "Türünü değiştir" (publish 1.39): the file moves to the other kind's list under the same number, so everything linked
 * to it stays linked. Cells the new kind has no place for are written into its note. One plan: the new row first, then
 * the old one is emptied, so a stop between them leaves the file twice and a second run finishes it. Changing the type
 * back is the way back; the toast's "Geri al" does not offer itself for a move.
 */
export function dosyaTuruDegistir(ctx: Baglam, g: { komutId: string; dosya: string; tur: DosyaTuru; /** The words with no place in the new list are already noted on the file. */ aktarildi?: boolean }): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.dosya);
  if (!b) return reddet("kayit_yok");
  const hedef = ctx.depo.dosyalar[g.tur];
  if (!hedef) return reddet("gecersiz_secim", ["tur"]);
  if (b.tur === g.tur) return reddet("degisiklik_yok");
  if (kapaliMi(b.kayit)) return reddet("dosya_kapali");
  const satir = Object.fromEntries(Object.keys(b.kayit.alanlar).map((alan) => [alan, metin(b.kayit, alan)]));
  // the client's link must have a place in the new list
  for (const alan of ["muvekkil", "muvekkilNo"]) if (satir[alan] && hedef.eksik.has(alan)) return reddet("sutun_yok", [alan], { sutun: alan });
  const { hucreler, nota } = turAktarimi(satir, b.tur, g.tur, SECILIR_DURUMLAR[g.tur], hedef.eksik);
  if (hedef.eksik.has("not") && nota.length > 0 && !g.aktarildi) return reddet("not_sutunu_yok");
  const no = b.kayit.kayitNo;
  const adimlar: Adim[] = [
    { tur: "ekle", sekme: { dosya: hedef.dosya, sekmeId: hedef.sekmeId }, kayitNo: no as KayitNo, degerler: hucreler },
    { tur: "sil", ref: refOf(b.tablo, no), mod: "temizle" },
  ];
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Dosya türü değişti", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [hedef], ctx), kirli: [refOf(hedef, no)] },
    uyarilar: [],
    etkinlik: `Dosya türü değişti · ${no} · ${b.tur} → ${g.tur}`,
  };
}

import type { DosyaDeposu } from "../alan/dosya/depo";
import { giydirilmisAlani, giydirilmisEkle } from "../alan/hesap/giydirilmisEkle";
import { hesapBasligi, hesapNotu, hesapNotunuCoz, notuGoster } from "../alan/hesap/kayitNotu";
import { eskiOnayNedeni, onaylandiMi } from "../alan/hesap/ofisOnay";
import { PAKET_IDLERI, paketMi } from "../alan/hesap/paketler";
import { hesapSonucu } from "../alan/hesap/sonuc";
import { tabloOkumaci, type HesapOkumaci } from "../alan/hesap/tabloOkumaci";
import { tarifeGunu, tarifeGunuSatiri } from "../alan/hukuk/tarifeGunu";
import type { Magaza } from "../oturum/baglan";
import { hesapOkumaciKur } from "./hesapModul";

/**
 * The door of the calculator screens (20-K-16): everything a screen needs to make the one result shape, the one saved note, the
 * approval words and the temporary figure, without importing `src/alan` itself. Re-exports only, and the reader below.
 */
export { eskiOnayNedeni, giydirilmisAlani, giydirilmisEkle, hesapBasligi, hesapNotu, hesapNotunuCoz, notuGoster, hesapSonucu, onaylandiMi, PAKET_IDLERI, paketMi, tarifeGunu, tarifeGunuSatiri };
export type { HesapOkumaci };
export type { HesapSonucu, HesapReddi, HesapAdimi, HesapKalemi } from "../alan/hesap/sonuc";
export type { HesapGirdisi } from "../alan/hesap/hesapYurut";
export type { KayitNotu } from "../alan/hesap/kayitNotu";
export type { PaketParcasi } from "../alan/hesap/paketler";
export type { TarifeGunuSonucu } from "../alan/hukuk/tarifeGunu";

/**
 * The reader of the office tables for ONE calculation on `gun`: the connected office's, or, on a page that is not connected, an
 * empty one in which every table is "missing" (a calculator then says so; it never shows a figure).
 */
export function hesapOkumaciHazirla(m: Magaza | null, gun: string): HesapOkumaci {
  return hesapOkumaciKur(m, gun) ?? tabloOkumaci({} as DosyaDeposu, gun);
}

import type { HataKodu } from "../cekirdek/hata";
import type { RowRef } from "../cekirdek/kayit";
import type { Cakisma, Red } from "../cekirdek/yanit";
import { sutunNo } from "../google/a1";
import type { Duzenleme } from "./duzenleme";
import { kanonik } from "./hucre";
import type { Adim } from "./plan";
import { hucre, satirAnahtari, type SekmeAnlik } from "./sekmeOku";

const hata = (kod: HataKodu, p?: Record<string, string>): Red => (p ? { kod, p } : { kod });

function tanim(sb: SekmeAnlik["sb"], alan: string) {
  return sb.alanlar.find((x) => x.alan === alan);
}

/**
 * The steps that edit cells of a row or a grid without adding a record: the second half of a move (`temizle`), a
 * removal that keeps the row (`durum`), and one cell of a year grid by its address (`hucre`). Each is decided by the
 * cell state read now: already at the target is done, at the old value is written, anything else is a clash. Answers a
 * refusal or nothing.
 */
export function ozelAdimlar(
  adimlar: readonly Adim[],
  anlik: Map<number, SekmeAnlik>,
  satirBul: (sb: SekmeAnlik, no: string) => number | Red,
  dosya: string,
  cikti: { duzenlemeler: Duzenleme[]; cakismalar: Cakisma[] },
): Red | null {
  // sil (temizle): the second half of a move. A row that is already gone was moved on an earlier attempt.
  for (const a of adimlar) {
    if (a.tur !== "sil" || a.mod !== "temizle") continue;
    const src = anlik.get(a.ref.sekmeId);
    if (!src) return hata("bagli_degil");
    const r = src.satirlar.get(satirAnahtari(src.sb, a.ref.kayitNo));
    if (!r) continue;
    if (r.length > 1) return hata("salt_okunur", { sekme: src.sb.ad });
    const satir = r[0] ?? 0;
    const alanlar = [...src.kolon.entries()];
    (src.grid[satir - src.sb.baslikSatiri] ?? []).forEach((v, i) => {
      const alan = alanlar.find(([, k]) => k === i)?.[0] ?? `kolon${i}`;
      const tur = tanim(src.sb, alan)?.tur;
      if (kanonik(tur, v) === "") return;
      cikti.duzenlemeler.push({ tab: src.sb, satir, sutun: i, alan, tur, sonra: "", beklenen: "", eski: kanonik(tur, v), kayitNo: a.ref.kayitNo, kimlik: "numara", yeni: false, ref: a.ref, temizle: true });
    });
  }

  // hucre: one cell of a year grid by its address; already at `sonra` was done, at `once` is written, anything else is a clash
  for (const a of adimlar) {
    if (a.tur !== "hucre") continue;
    const g = anlik.get(a.sekmeId);
    const m = /^([A-Z]+)(\d+)$/.exec(a.adres);
    if (!g || !m) return hata("aralik_gecersiz", { aralik: a.adres });
    const sutun = sutunNo(m[1] ?? "") - 1;
    const satir = Number(m[2]);
    const tur = a.turu;
    const simdiki = kanonik(tur, hucre(g, satir, sutun));
    const sonraK = kanonik(tur, a.sonra);
    if (simdiki === sonraK) continue;
    if (simdiki !== kanonik(tur, a.once)) {
      cikti.cakismalar.push({ ref: { dosya, sekmeId: a.sekmeId, kayitNo: a.adres as RowRef["kayitNo"] }, alan: a.adres, tablodaki: hucre(g, satir, sutun), benimki: a.sonra });
      continue;
    }
    cikti.duzenlemeler.push({ tab: g.sb, satir, sutun, alan: a.adres, tur, sonra: a.sonra, beklenen: sonraK, eski: simdiki, kayitNo: a.adres, kimlik: "sabit", yeni: false, ref: null, izgara: true });
  }

  // sil (durum): the row stays and its DURUM becomes Silindi (K-107); a row already Silindi was done on an earlier attempt
  for (const a of adimlar) {
    if (a.tur !== "sil" || a.mod !== "durum") continue;
    const src = anlik.get(a.ref.sekmeId);
    if (!src) return hata("bagli_degil");
    const satir = satirBul(src, a.ref.kayitNo);
    if (typeof satir !== "number") return satir;
    const kol = src.kolon.get("durum");
    if (kol === undefined) return hata("sutun_yok", { sutun: "durum" });
    const simdiki = kanonik("secim", hucre(src, satir, kol));
    if (simdiki === kanonik("secim", "Silindi")) continue;
    cikti.duzenlemeler.push({ tab: src.sb, satir, sutun: kol, alan: "durum", tur: "secim", sonra: "Silindi", beklenen: kanonik("secim", "Silindi"), eski: simdiki, kayitNo: a.ref.kayitNo, kimlik: "numara", yeni: false, ref: a.ref });
  }
  return null;
}

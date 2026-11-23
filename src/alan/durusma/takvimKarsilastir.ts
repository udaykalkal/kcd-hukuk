import type { TakvimOlay } from "../../cekirdek/takvim";
import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../dosya/depo";
import { katla, trTarih } from "../ortak";
import { istenenEtkinlik, type TakvimAyari } from "./etkinlik";
import { durusmalar, type Durusma } from "./ortak";

export type Fark =
  | { tur: "takvim_saati_farkli"; kayitNo: string; tablo: string; takvim: string }
  | { tur: "takvim_silinmis"; kayitNo: string }
  | { tur: "takvim_dosyasiz"; olayId: string; baslik: string; tarih: string }
  | { tur: "takvim_cift"; kayitNo: string; olayId: string };

const metinTarih = (s: string): string => `${trTarih(s.slice(0, 10))}${s.length > 10 ? ` ${s.slice(11, 16)}` : ""}`;

/**
 * Compares the office calendars' events (read for a range of days) with the hearing records (K-221, K-222, K-225). It
 * never changes a record: each difference is an inbox item the lawyer answers. Recurring events, all-day events and
 * events outside the range are never hearings. A hearing is judged only when its day is inside the range.
 */
export function takvimKarsilastir(d: DosyaDeposu, olaylar: readonly TakvimOlay[], ayar: TakvimAyari, bas: string, bit: string, bugun: string): Fark[] {
  const farklar: Fark[] = [];
  const adaylar = olaylar.filter((o) => !o.tekrarli);
  const eslesen = new Set<string>();
  const hepsi = durusmalar(d).filter((h) => h.tarih !== "" && h.tarih >= bugun && h.tarih >= bas && h.tarih < bit);

  const eslestir = (h: Durusma): TakvimOlay | undefined => {
    const id = metin(h.kayit, "takvim");
    const isaret = `KCD-ID: ${h.kayit.kayitNo}/m-durusma`;
    return adaylar.find((o) => (id !== "" && o.id === id) || o.aciklama.includes(isaret));
  };

  for (const h of hepsi) {
    const olay = eslestir(h);
    const istenen = istenenEtkinlik(d, h.kayit.kayitNo, ayar, bugun);
    if (olay) {
      eslesen.add(olay.id);
      if (typeof istenen === "object" && (olay.baslangic !== istenen.baslangic || olay.bitis !== istenen.bitis)) {
        farklar.push({ tur: "takvim_saati_farkli", kayitNo: h.kayit.kayitNo, tablo: metinTarih(istenen.baslangic), takvim: metinTarih(olay.baslangic) });
      }
    } else if (metin(h.kayit, "takvim") !== "") {
      farklar.push({ tur: "takvim_silinmis", kayitNo: h.kayit.kayitNo });
    }
  }

  for (const o of adaylar) {
    if (eslesen.has(o.id) || o.tumGun || o.aciklama.includes("/m-durusma") || o.baslangic.length < 16) continue;
    const gun = o.baslangic.slice(0, 10);
    if (gun < bas || gun >= bit) continue;
    const ikiz = hepsi.find((h) => {
      if (eslestir(h) || h.tarih !== gun || h.saat !== o.baslangic.slice(11, 16)) return false;
      const dosya = dosyaBul(d, baglantilar(h.kayit, "dosya")[0] ?? "");
      const ara = katla(o.baslik);
      return [dosya ? metin(dosya.kayit, "konu") : "", metin(h.kayit, "esas"), metin(h.kayit, "konu")].some((x) => x !== "" && ara.includes(katla(x)));
    });
    farklar.push(ikiz ? { tur: "takvim_cift", kayitNo: ikiz.kayit.kayitNo, olayId: o.id } : { tur: "takvim_dosyasiz", olayId: o.id, baslik: o.baslik, tarih: metinTarih(o.baslangic) });
  }
  return farklar;
}

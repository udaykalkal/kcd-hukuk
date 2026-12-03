import { ticariTemerrutDonemleri, yasalFaizDonemleri } from "../../hukuk/ticariFaiz";
import { type FaizSatiri } from "../../hukuk/faiz";
import { dayanakSatiri, yuzdeMetni, type HesapDonus, type TabloOkuma } from "../ortak";

export type FaizTuru = "yasal" | "ticari" | "ttk" | "sozlesme";

export const FAIZ_TURLERI: readonly { id: FaizTuru; ad: string }[] = [
  { id: "yasal", ad: "Yasal faiz" },
  { id: "ticari", ad: "Ticari avans faizi" },
  { id: "ttk", ad: "TTK m. 1530 · ticari temerrüt" },
  { id: "sozlesme", ad: "Sözleşme faizi (elle yıllık oran)" },
];

const TABLO: Record<Exclude<FaizTuru, "sozlesme">, { tablo: string; baslik: string; kural: string }> = {
  yasal: { tablo: "yasal-faiz", baslik: "Yasal faiz", kural: "3095 s. Kanun m. 1" },
  ticari: { tablo: "ticari-avans", baslik: "Ticari avans faizi", kural: "3095 s. Kanun m. 2" },
  ttk: { tablo: "ttk-1530", baslik: "TTK 1530 faizi", kural: "TTK m. 1530" },
};

export interface SecilenOran {
  oranlar: FaizSatiri[];
  ad: string;
  kural: string;
  dayanak: string;
}

/**
 * The yearly rate rows a faiz is worked with: the office's dated table for yasal, ticari avans and TTK 1530, or one
 * typed rate (yüzde binde) for a contract rate that starts on `baslangic`. A missing table is the plain sentence.
 */
export function oranSec(tur: FaizTuru, elle: number | null, baslangic: string, okuma: TabloOkuma, yil: string, bitis = baslangic): SecilenOran | HesapDonus {
  if (tur === "sozlesme") {
    if (elle === null) return { ok: false, metin: "Sözleşmedeki yıllık faiz oranını yazın.", bekle: false };
    return { oranlar: [{ a: baslangic, b: elle }], ad: "Sözleşme faizi", kural: `Sözleşme · yıllık ${yuzdeMetni(elle)}`, dayanak: `Sözleşme faizi yıllık ${yuzdeMetni(elle)}` };
  }
  const t = TABLO[tur];
  const satirlar = okuma.oranlar(t.tablo);
  if (satirlar.length === 0) return { ok: false, metin: `${t.baslik} ${yil} girilmedi · yönetici girer`, eksikTablo: true };
  if (tur === "ticari") {
    const sonuc = ticariTemerrutDonemleri(baslangic, bitis, satirlar, okuma.oranlar("yasal-faiz"));
    if ("hata" in sonuc) return { ok: false, metin: sonuc.hata, eksikTablo: true };
    return { ...sonuc, ad: t.baslik, kural: t.kural, dayanak: [dayanakSatiri(okuma, t.tablo, t.baslik), dayanakSatiri(okuma, "yasal-faiz", "Yasal faiz")].join(" · ") };
  }
  if (tur === "yasal") {
    const sonuc = yasalFaizDonemleri(baslangic, bitis, satirlar);
    if ("hata" in sonuc) return { ok: false, metin: sonuc.hata, eksikTablo: true };
    return { ...sonuc, ad: t.baslik, kural: t.kural, dayanak: dayanakSatiri(okuma, t.tablo, t.baslik) };
  }
  return { oranlar: satirlar.map((s) => ({ a: s.a, b: s.b })), ad: t.baslik, kural: t.kural, dayanak: dayanakSatiri(okuma, t.tablo, t.baslik) };
}

export const oranSecimiMi = (x: SecilenOran | HesapDonus): x is SecilenOran => "oranlar" in x;

/** A warning line when the stretch contains a 29 February: the engine counts every day as 1/365 of the yearly rate. */
export function artikYilUyarisi(bas: string, bit: string): string | null {
  for (let y = Number(bas.slice(0, 4)); y <= Number(bit.slice(0, 4)); y++) {
    if (!((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) continue;
    const g = `${y}-02-29`;
    // the interest counts the days [bas, bit): the end day is not charged, so a period that ends on 29 February holds no leap day
    if (g >= bas && g < bit) return "Hesap artık yılın 29 Şubat gününü içeriyor; her gün yıllık oranın 1/365'i alındı (366'ya bölen uygulamalarda sonuç biraz düşer). Hangi yöntemin kullanılacağını ofis teyit etmelidir.";
  }
  return null;
}

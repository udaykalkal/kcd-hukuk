export const HATA_METNI = {
  zorunlu_alan: "Bu alan boş bırakılamaz.",
  para_gecersiz: "Tutar okunamadı. Örnek: 1.250,50",
  para_ondalik: "Tutar en çok iki ondalık olabilir.",
  gecersiz_tarih: "Tarih okunamadı.",
  kayit_yok: "Kayıt bulunamadı.",
  sutun_yok: "Tabloda gereken sütun yok: {sutun}.",
  cakisma: "Bu hücre siz okuduktan sonra değişti.",
  kota: "Google istek sınırına ulaşıldı; biraz sonra yeniden denenecek.",
  baglanti_yok: "Google'a ulaşılamıyor.",
} as const satisfies Record<string, string>;

export type HataKodu = keyof typeof HATA_METNI;

export function hataMetni(kod: HataKodu, p: Record<string, string> = {}): string {
  return HATA_METNI[kod].replace(/\{(\w+)\}/g, (_, ad: string) => p[ad] ?? `{${ad}}`);
}

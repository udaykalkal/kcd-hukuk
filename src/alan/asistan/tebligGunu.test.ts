import { describe, expect, it } from "vitest";
import { tebligGunuMu } from "./tebligGunu";

describe("2.35 Y6: tebligGunuMu strictly identifies a stated day of service", () => {
  it("returns true when the single date is explicitly stated as the day of service", () => {
    const evetler = [
      "04.12.2026 günü tebliğ edildi",
      "Tebliğ tarihi: 04.12.2026",
      "Ödeme emri 04.12.2026 tarihinde tebliğ edilmiştir",
      "10 Aralık'ta tebliğ edildi süre ekle",
    ];
    for (const s of evetler) expect(tebligGunuMu(s), s).toBe(true);
  });

  it("returns false for last days, hearings, two dates, future/failed service, or plain deadline commands", () => {
    const hayirlar = [
      "28.12.2026 cevap süresinin son günü",
      "Duruşma 15.12.2026 saat 10.00",
      "01.12.2026 tarihli karar 04.12.2026 günü tebliğ edildi",
      "Tebliğden itibaren iki hafta: son gün 28.12.2026",
      "28.12.2026 tarihine kadar tebliğ edilecek",
      "04.12.2026 günü tebliğ edilemedi",
      "28 Aralık cevap süresi ekle",
      "Tebliğ edildi ama tarih yok",
    ];
    for (const s of hayirlar) expect(tebligGunuMu(s), s).toBe(false);
  });

  it("returns true however the day and the service are tied together", () => {
    for (const s of [
      "04.12.2026: Ödeme emri borçluya tebliğ edildi",
      "4 Aralık 2026 günü tebliğ edildi",
      "Gerekçeli karar bize 04.12.2026 günü tebliğ edildi",
      "04.12.2026 tarihinde, ödeme emri borçluya usulüne uygun olarak tebliğ edilmiştir",
      "UETS: 04.12.2026 tarihinde tebliğ edildi",
      "04.12.2026 - Bilirkişi raporu tarafımıza tebliğ edildi",
    ]) expect(tebligGunuMu(s), s).toBe(true);
  });

  it("returns false when the line speaks of service but the date is another day", () => {
    for (const s of [
      "Ödeme emri tebliğ edildi, itiraz süresi 11.12.2026 günü doluyor",
      "28.12.2026 tarihinde sona erer; ödeme emri tebliğ edildi",
      "28.12.2026 tarihinde sona erer, ödeme emri tebliğ edildi süre ekle",
      "Duruşma 15.12.2026; davetiye tebliğ edildi",
      "Tebliğ tarihi esas alınır; son tarih 28.12.2026",
      "Tebliğ tarihi belli değil, duruşma 15.12.2026",
      "Karar tebliğ edildi; istinaf için son tarih 28.12.2026",
      "Gerekçeli karar tebliğ edildi, istinaf süresi 21.12.2026 tarihinde bitiyor",
      "Bilirkişi raporu tebliğ edildi; itiraz için 18.12.2026 son gündür",
      "15.12.2026 tarihli ödeme emri tebliğ edildi",
      "Duruşma günü 15.12.2026 tebliğ edildi",
      "15.12.2026 tarihinde yapılacak duruşma için davetiye tebliğ edildi",
      "15.12.2026 tarihinde verilen karar tebliğ edildi",
      "04.12.2026 günü tebliğ edildi mi",
      "Tebliğ günü 15.12.2026 olacak",
    ]) expect(tebligGunuMu(s), s).toBe(false);
  });
});

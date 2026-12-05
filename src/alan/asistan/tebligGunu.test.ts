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
});

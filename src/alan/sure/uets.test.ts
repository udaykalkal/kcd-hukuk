import { describe, expect, it } from "vitest";
import { uetsUlasmaGunu } from "./uets";

describe("uetsUlasmaGunu", () => {
  it("reads the arrival day only from the receipt sentence", () => {
    expect(uetsUlasmaGunu("02.11.2026 tarihinde alıcının adresine ulaşmıştır. Tebligat evrakı ektedir.")).toBe("2026-11-02");
    expect(uetsUlasmaGunu("Evrak 01.11.2026 tarihinde düzenlendi. 2/11/2026 tarihinde adrese ulaştı.")).toBe("2026-11-02");
  });

  it("does not treat an e-Tebligat footer or an opening sentence as UETS", () => {
    expect(uetsUlasmaGunu("Fiziki tebligat. Bu ileti e-Tebligat sistemi üzerinden gönderilmiştir.")).toBeNull();
    expect(uetsUlasmaGunu("02.11.2026 tarihinde tebligat açılmıştır.")).toBeNull();
    expect(uetsUlasmaGunu("UETS")).toBeNull();
  });
});

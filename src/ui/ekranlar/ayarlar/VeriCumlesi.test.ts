import { describe, expect, it } from "vitest";
import { gecenSure, veriCumlesi } from "./VeriKaynagi";

describe("Ayarlar › Veri: the status sentence", () => {
  it("says how long ago, in plain words", () => {
    expect(gecenSure(20_000)).toBe("az önce");
    expect(gecenSure(2 * 60_000)).toBe("2 dakika önce");
    expect(gecenSure(3 * 3_600_000)).toBe("3 saat önce");
    expect(gecenSure(50 * 3_600_000)).toBe("2 gün önce");
  });

  it("is one sentence built from the data", () => {
    expect(veriCumlesi({ asama: "hazir", bagli: true, sorun: 0, gecen: 120_000 })).toBe("Kayıtlar 2 dakika önce okundu · her şey yerinde");
    expect(veriCumlesi({ asama: "hazir", bagli: true, sorun: 0, gecen: null })).toBe("Kayıtlar okundu · her şey yerinde");
    expect(veriCumlesi({ asama: "hazir", bagli: true, sorun: 3, gecen: 5_000 })).toBe("Kayıtlar az önce okundu · 3 kayıtta gözden geçirilecek bilgi var");
    expect(veriCumlesi({ asama: "okunuyor", bagli: true, sorun: 0, gecen: null })).toBe("Kayıtlar okunuyor…");
    expect(veriCumlesi({ asama: "ulasilamadi", bagli: false, sorun: 0, gecen: null })).toBe("Kayıtlara ulaşılamıyor · yeniden dene");
    expect(veriCumlesi({ asama: "yok", bagli: false, sorun: 0, gecen: null })).toBe("Kayıtlara bağlı değil");
  });
});

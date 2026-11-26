import { describe, expect, it } from "vitest";
import { listeDurumu, type ListeTuru } from "../../alan/dosya/sorgular";
import { bosMetin } from "./bosMetin";

const TURLER: readonly ListeTuru[] = ["icra", "sorusturma", "arabuluculuk", "muvekkil", "durusma"];

describe("yinelenen diğer listeler", () => {
  it("keeps a repeated heading read-only and does not call the tab unread", () => {
    for (const tur of TURLER) {
      const d = listeDurumu(tur, [["KCD NO", "KCD NO"]]);
      expect(d).toMatchObject({ durum: "salt_okunur", neden: "yinelenen", baslik: "KCD NO" });
      expect(bosMetin(d, "Takvim bağlı değil")).toBe("Bu liste yalnız görüntülenebilir; yönetici dosyanın düzenini düzeltince açılır.");
      expect(bosMetin(d, "Bugün duruşma yok")).not.toBe("Bugün duruşma yok");
      expect(bosMetin(d, "Önce büro kayıtlarına bağlanın")).not.toBe("Önce büro kayıtlarına bağlanın");
    }
    expect(bosMetin({ durum: "okunmadi" }, "Takvim bağlı değil")).toBe("Takvim bağlı değil");
  });
});

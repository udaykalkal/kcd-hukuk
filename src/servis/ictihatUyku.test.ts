import { beforeEach, describe, expect, it } from "vitest";
import type { Getir } from "../google/oauth";
import { degisiyorMu, ictihatUyan, kapaliMi, makineAc, makineKapat, makineOku, uykuOku, uykuYaz } from "./ictihatUyku";

const sahte = (g: unknown, status = 200) => {
  const istek: Array<{ url: string; yontem: string }> = [];
  const getir: Getir = async (url, init) => {
    istek.push({ url, yontem: init.method });
    return { status, json: async () => g } as never;
  };
  return { getir, istek };
};

describe("İçtihat makinesi: elle aç / kapat", () => {
  beforeEach(() => uykuYaz("bilinmiyor"));

  it("reads the real state from the relay and keeps it", async () => {
    const s = sahte({ durum: "kapali" });
    await makineOku(s.getir);
    expect(uykuOku()).toBe("kapali");
    expect(s.istek).toEqual([{ url: "/aktarici/ictihat/makine", yontem: "GET" }]);
  });

  it("Aç and Kapat are POSTs to their own addresses and keep the answer", async () => {
    const a = sahte({ durum: "baslatiliyor" });
    await makineAc(a.getir);
    expect(a.istek).toEqual([{ url: "/aktarici/ictihat/makine/ac", yontem: "POST" }]);
    expect(uykuOku()).toBe("baslatiliyor");
    const k = sahte({ durum: "kapaniyor" });
    await makineKapat(k.getir);
    expect(k.istek).toEqual([{ url: "/aktarici/ictihat/makine/kapat", yontem: "POST" }]);
    expect(uykuOku()).toBe("kapaniyor");
  });

  it("the heartbeat only reports; a failed or odd answer leaves what the page knew", async () => {
    uykuYaz("hazir");
    const s = sahte({ durum: "yok" });
    await ictihatUyan(s.getir);
    expect(uykuOku()).toBe("hazir");
    await makineOku(sahte({}, 502).getir);
    expect(uykuOku()).toBe("hazir");
    await makineOku((async () => { throw new Error("ag"); }) as Getir);
    expect(uykuOku()).toBe("hazir");
  });

  it("off and changing states are told apart", () => {
    expect(kapaliMi("kapali") && kapaliMi("kapaniyor") && !kapaliMi("hazir")).toBe(true);
    expect(degisiyorMu("isiniyor") && degisiyorMu("kapaniyor") && !degisiyorMu("kapali") && !degisiyorMu("hazir")).toBe(true);
  });
});

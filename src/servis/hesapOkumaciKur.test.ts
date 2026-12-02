import { describe, expect, it } from "vitest";
import { kur } from "../oturum/sahteKur";
import { hesapOkumaciKur } from "./hesapModul";

describe("20-K-03: the reader of a connected office", () => {
  it("reads a table the office entered through the session, by the day asked", async () => {
    const { o } = await kur();
    expect(hesapOkumaciKur(null, "2026-11-23")).toBeNull();
    await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    const m = o.al().magaza;
    const okuma = hesapOkumaciKur(m, "2026-11-23");
    expect(okuma?.oranlar("yasal-faiz")).toEqual([{ a: "2026-01-01", b: 24000 }]);
    expect(okuma?.metin("yasal-faiz", "2026-05-01")).toBe("24");
    expect(okuma?.metin("yasal-faiz", "2025-05-01")).toBeUndefined();
  });
});

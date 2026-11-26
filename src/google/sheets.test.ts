import { describe, expect, it } from "vitest";
import { araligiOku, araligiYaz, sutunAd, sutunNo } from "./a1";
import { hataKodu } from "./sheets";
import { sheetsSahte } from "./sheets.sahte";
import { DOSYA, TABLO, sozlesme } from "./sheets.sozlesme";

sozlesme("fake", () => {
  const f = sheetsSahte();
  return { plug: f, hazir: () => f.dosyaKur(DOSYA, "Deneme", TABLO), hataVer: (k) => f.hataVer(k) };
});

describe("what a failed connector call is called", () => {
  it("recognises quota by status and by words", () => {
    expect(hataKodu(Object.assign(new Error("x"), { status: 429 }))).toBe("kota");
    expect(hataKodu(new Error("Quota exceeded for metric"))).toBe("kota");
    expect(hataKodu(new Error("socket hang up"))).toBe("baglanti_yok");
    expect(hataKodu("rate limit")).toBe("kota");
  });
});

describe("fake behaviour the planners rely on", () => {
  it("skips null cells on write, as the service does", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [["a", "b"]] });
    await f.yaz(DOSYA, "T!A1:B1", [[null, "z"]]);
    expect(f.hucreler(DOSYA, "T")).toEqual([["a", "z"]]);
  });

  it("refuses an unknown tab and a malformed range", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [] });
    expect(await f.oku(DOSYA, "Yok!A1")).toEqual({ ok: false, kod: "sekme_yok", p: { sekme: "Yok" } });
    expect(await f.oku(DOSYA, "T!??")).toEqual({ ok: false, kod: "aralik_gecersiz", p: { aralik: "T!??" } });
  });

  it("lets a test make a hand edit between two reads", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [["a"]] });
    f.elleYaz(DOSYA, "T", 1, 1, "b");
    expect(await f.oku(DOSYA, "T!A1")).toEqual({ ok: true, deger: [["b"]] });
  });
});

describe("A1 helpers", () => {
  it("converts column letters both ways", () => {
    expect(sutunNo("A")).toBe(1);
    expect(sutunNo("AA")).toBe(27);
    expect(sutunAd(26)).toBe("Z");
    expect(sutunAd(28)).toBe("AB");
  });

  it("reads quoted tab names with an apostrophe", () => {
    expect(araligiOku("'Ali''nin'!B2:D")).toEqual({ sekme: "Ali'nin", sutun1: 2, satir1: 2, sutun2: 4, satir2: null });
    expect(araligiOku("A:C")).toEqual({ sekme: null, sutun1: 1, satir1: 1, sutun2: 3, satir2: null });
    expect(araligiOku("??")).toBeNull();
  });

  it("writes a range with a quoted tab", () => {
    expect(araligiYaz({ sekme: "Ali'nin", sutun1: 1, satir1: 2, sutun2: 3, satir2: 5 })).toBe("'Ali''nin'!A2:C5");
  });
});

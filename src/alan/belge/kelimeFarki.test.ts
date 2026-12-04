import { describe, expect, it } from "vitest";
import { kelimeFarki, type FarkParcasi } from "./kelimeFarki";

const goster = (p: FarkParcasi[] | null) => p?.map((x) => (x.tur === "ayni" ? x.metin : x.tur === "cikan" ? `[-${x.metin.trim()}]` : `[+${x.metin.trim()}]`)).join("") ?? null;
const bosluksuz = (s: string) => s.replace(/\s+/g, "");
const kur = (p: FarkParcasi[], atla: FarkParcasi["tur"]) => bosluksuz(p.filter((x) => x.tur !== atla).map((x) => x.metin).join(""));

describe("2.25 word-by-word difference of a proposed change", () => {
  it("an added word is marked and nothing else", () => {
    expect(goster(kelimeFarki("Davalı bedeli ödemedi.", "Davalı bedeli süresinde ödemedi."))).toBe("Davalı bedeli [+süresinde]ödemedi.");
  });

  it("a changed amount is one word out and one word in, never single figures", () => {
    const p = kelimeFarki("Aylık kira bedeli 12.500,00 TL'dir.", "Aylık kira bedeli 15.000,00 TL'dir.");
    expect(goster(p)).toBe("Aylık kira bedeli [-12.500,00][+15.000,00]TL'dir.");
  });

  it("a date and a suffix after an apostrophe stay whole", () => {
    expect(goster(kelimeFarki("İhtar 14.12.2026 günü Ankara'da tebliğ edildi.", "İhtar 15.12.2026 günü Ankara'dan tebliğ edildi."))).toBe("İhtar [-14.12.2026][+15.12.2026]günü [-Ankara'da][+Ankara'dan]tebliğ edildi.");
  });

  it("a capital Turkish letter changed is a change", () => {
    expect(goster(kelimeFarki("İşbu dava açılmıştır.", "işbu dava açılmıştır."))).toBe("[-İşbu][+işbu]dava açılmıştır.");
  });

  it("only punctuation changed", () => {
    expect(goster(kelimeFarki("Alacak muaccel, borçlu temerrüttedir.", "Alacak muaccel; borçlu temerrüttedir."))).toBe("Alacak muaccel[-,][+;]borçlu temerrüttedir.");
  });

  it("both texts can be read back from the parts", () => {
    const once = "Müvekkil sözleşmeyi 3 ay önce feshetmiştir. Davalı kalan bedeli ödememiştir.";
    const sonra = "Müvekkil, sözleşmeyi üç ay önce haklı nedenle feshetmiştir. Davalı kalan bedeli bugüne dek ödememiştir.";
    const p = kelimeFarki(once, sonra)!;
    expect(kur(p, "giren")).toBe(bosluksuz(once));
    expect(kur(p, "cikan")).toBe(bosluksuz(sonra));
  });

  it("sentences only added, or only cut, are still marked", () => {
    const kisa = "Davalı bedeli ödememiştir.";
    const uzun = "Davalı bedeli ödememiştir. Müvekkil iki kez yazılı ihtar göndermiş, ihtarlar tebliğ edilmiş, verilen süreler sonuçsuz kalmıştır.";
    expect(kelimeFarki(kisa, uzun)?.some((x) => x.tur === "giren")).toBe(true);
    expect(kelimeFarki(uzun, kisa)?.some((x) => x.tur === "cikan")).toBe(true);
  });

  it("a text written anew is not marked word by word", () => {
    expect(kelimeFarki("Davalı bedeli ödememiştir.", "Fazlaya ilişkin haklarımız saklı kalmak üzere işbu davayı açıyoruz.")).toBeNull();
  });

  it("the same text has no marks; an empty side has nothing to compare", () => {
    expect(kelimeFarki("Aynı metin.", "Aynı metin.")).toEqual([{ tur: "ayni", metin: "Aynı metin." }]);
    expect(kelimeFarki("", "Yeni metin.")).toBeNull();
    expect(kelimeFarki("Eski metin.", "  ")).toBeNull();
  });

  it("a long paper with one change in the middle is compared; two long unrelated texts are given up quickly", () => {
    const govde = Array.from({ length: 4000 }, (_, i) => `söz${i}`).join(" ");
    const p = kelimeFarki(govde, govde.replace(" söz2000 ", " değişen "));
    expect(p?.filter((x) => x.tur !== "ayni").map((x) => x.metin.trim())).toEqual(["söz2000", "değişen"]);
    const baska = Array.from({ length: 4000 }, (_, i) => `diğer${i}`).join(" ");
    expect(kelimeFarki(govde, baska)).toBeNull();
  });
});

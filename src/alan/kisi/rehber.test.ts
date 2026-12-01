import { describe, expect, it } from "vitest";
import { rehberKur, type EkipKaydi } from "./rehber";

const EKIP: readonly EkipKaydi[] = [
  { kisa: "AD", ad: "Ayşe Demir", eposta: "ayse@example.test", gelir: "AD" },
  { kisa: "İÇ", ad: "İsmail Çelik", eposta: "ismail@example.test", gelir: "IC" },
  { kisa: "GCB", ad: "Gökhan Can Bulut", eposta: "gokhan@example.test", gelir: "" },
  { kisa: "MK", ad: "Mehmet Kaya", eposta: "", gelir: "", aktif: false },
];
const r = rehberKur(EKIP);
const kisa = (v: string): string | null => r.coz(v)?.kisa ?? null;

describe("Kişi rehberi (U4): her yazılış tek kişiye çözülür", () => {
  it("kısa ad, tam ad, büyük/küçük harf, aksan ve unvan aynı kişidir", () => {
    for (const v of ["AD", "ad", "Ayşe Demir", "AYSE DEMIR", "ayşe demir", "Av. Ayşe Demir", " Ayşe   Demir ", "A.D."]) expect(kisa(v), v).toBe("AD");
    for (const v of ["İÇ", "ic", "IC", "İsmail Çelik", "ismail celik", "ISMAIL ÇELİK"]) expect(kisa(v), v).toBe("İÇ");
  });

  it("e-posta ve gelir kısaltması da aynı kişiyi bulur; pasif üye eski satırlar için çözülür", () => {
    expect(kisa("AYSE@example.test")).toBe("AD");
    expect(kisa("Mehmet Kaya")).toBe("MK");
    expect(kisa("mk")).toBe("MK");
  });

  it("tam adın baş harfleri aynı kişidir (üç kelimeli ad dahil)", () => {
    expect(kisa("GCB")).toBe("GCB");
    expect(kisa("G.C.B.")).toBe("GCB");
    expect(kisa("gcb")).toBe("GCB");
  });

  it("bilinmeyen, boş ya da iki kişiye uyan değer null döner", () => {
    expect(r.coz("Zeynep Arslan")).toBeNull();
    expect(r.coz("")).toBeNull();
    expect(r.coz("   ")).toBeNull();
    const cift = rehberKur([
      { kisa: "AK", ad: "Ali Kaya", eposta: "", gelir: "" },
      { kisa: "AK2", ad: "Ahmet Kurt", eposta: "", gelir: "" },
    ]);
    // "AK" is the kısa of one and the initials of the other: nobody is guessed, the full names still work
    expect(cift.coz("AK")?.kisa).toBe("AK");
    expect(cift.coz("Ahmet Kurt")?.kisa).toBe("AK2");
    const iki = rehberKur([
      { kisa: "X1", ad: "Ali Kaya", eposta: "", gelir: "" },
      { kisa: "X2", ad: "Ahmet Kurt", eposta: "", gelir: "" },
    ]);
    expect(iki.coz("AK")).toBeNull();
  });

  it("ad(): bilinen değer tam adla yazılır, bilinmeyen yazıldığı gibi (boşlukları düzeltilmiş) kalır", () => {
    expect(r.ad("AD")).toBe("Ayşe Demir");
    expect(r.ad("ayse demir")).toBe("Ayşe Demir");
    expect(r.ad("  Zeynep  Arslan ")).toBe("Zeynep Arslan");
    expect(r.ad("")).toBe("");
  });

  it("birden çok kişi yazılan hücre parça parça çözülür ve tek bir sırayla yazılır", () => {
    expect(r.ad("AD, İÇ")).toBe("Ayşe Demir, İsmail Çelik");
    expect(r.ad("ic / ayse demir")).toBe("İsmail Çelik, Ayşe Demir");
    expect(r.ad("AD, Zeynep")).toBe("Ayşe Demir, Zeynep");
  });

  it("aynı kişinin iki yazılışı bir anahtara iner", () => {
    expect(r.anahtar("AD")).toBe(r.anahtar("Ayşe Demir"));
    expect(r.anahtar("AD")).not.toBe(r.anahtar("İÇ"));
    expect(r.anahtar("Zeynep")).toBe(r.anahtar("zeynep "));
  });
});

describe("Kişi resmi: kendi fotoğrafı, yoksa yerleşik, yoksa baş harfler", () => {
  const foto = "data:image/jpeg;base64,QUJD";
  const rr = rehberKur([
    { kisa: "AD", ad: "Asena Doğan", foto },
    { kisa: "AB", ad: "Ahmet Bayram" },
    { kisa: "AY", ad: "Ayşe Yılmaz" },
    { kisa: "XX", ad: "Zeynep Kaya", foto: "data:image/svg+xml;base64,QUJD" },
  ]);
  it("kişinin kendi fotoğrafı yerleşik olana üstündür", () => {
    expect(rr.resim("AD")).toEqual({ ad: "Asena Doğan", foto });
  });
  it("kendi fotoğrafı yoksa yerleşik gelir, onun da yoksa null", () => {
    expect(rr.resim("ahmet bayram")?.foto).toMatch(/ahmet-bayram\.jpg$/);
    expect(rr.resim("AY")).toEqual({ ad: "Ayşe Yılmaz", foto: null });
  });
  it("geçersiz (SVG) alan okunmaz; listede olmayan değer null verir", () => {
    expect(rr.resim("XX")?.foto).toBeNull();
    expect(rr.resim("Bilinmeyen Kişi")).toBeNull();
    expect(rr.resim("")).toBeNull();
  });
});

describe("Kişi resmi: kayıt başvurusu (C-foto, 17-K-06)", () => {
  const rr = rehberKur([
    { kisa: "AD", ad: "Asena Doğan", foto: "foto:abcd1234" },
    { kisa: "BK", ad: "Bora Kaya", foto: "foto:kisa" },
  ]);
  it("a reference answers the route address the page can show", () => {
    expect(rr.resim("AD")).toEqual({ ad: "Asena Doğan", foto: "/aktarici/foto/abcd1234" });
  });
  it("a malformed reference is no photo", () => {
    expect(rr.resim("BK")?.foto ?? null).toBeNull();
  });
});

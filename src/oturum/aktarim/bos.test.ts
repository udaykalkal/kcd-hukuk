import { describe, expect, it } from "vitest";
import { soruTuru } from "../../alan/aktarim/toplayici";
import { TUR } from "../../sema/tur";
import { aktarimGirdisi } from "../aktarimGirdi";
import { aktarimKur } from "../../alan/aktarim/kur";
import { kur } from "../sahteKur";
import { bul, kos, tablo } from "./sahteOfis.test";

const neden = (s: ReturnType<typeof kos>, k: string) => s.rapor.bosKoleksiyonlar.find((b) => b.koleksiyon === k)?.neden;

describe("an empty collection is never silent", () => {
  it("on the fake office the Anlaşmalar and Taksitler tabs are there but have no rows, and the report says so", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("not bound");
    const s = aktarimKur(aktarimGirdisi(m, "2026-11-25"));
    expect(s.koleksiyonlar.anlasmalar).toBeUndefined();
    expect(neden(s, "anlasmalar")).toMatch(/Sekme var \(KCD Anlaşmalar\) ama içinde veri satırı yok/);
    expect(neden(s, "taksitler")).toMatch(/Sekme var \(TAKSİTLER\)/);
  });
  it("a tab that is not in what the session reads says where it should be", () => {
    const s = kos([tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "NET (TL)": "10" }])]);
    expect(bul(s, "tahsilatlar", "T-0001")).toBeDefined();
    expect(neden(s, "anlasmalar")).toMatch(/sekme adı «KCD Anlaşmalar» olmalı/);
    expect(neden(s, "taksitler")).toMatch(/«TAKSİTLER» olmalı/);
    expect(neden(s, "tahsilatlar")).toBeUndefined();
  });
  it("a tab that could not be read says why", () => {
    const s = kos([{ dosya: "gelir", sekme: "KCD Anlaşmalar", tur: TUR.anlasma, kayitlar: [], sorunlar: [], okunamadi: "sekme_yok" }]);
    expect(neden(s, "anlasmalar")).toMatch(/Sekme okunamadı: KCD Anlaşmalar \(sekme_yok\)/);
    expect(s.rapor.okunmayanSekmeler).toContainEqual({ dosya: "gelir", sekme: "KCD Anlaşmalar", neden: "Okunamadı (sekme_yok): bu sekmenin kayıtları aktarılmadı." });
  });
  it("a whole workbook that could not be read is listed too", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("not bound");
    const kopya = { ...m, dosyalar: { ...m.dosyalar, gelir: { ...(m.dosyalar.gelir as NonNullable<(typeof m.dosyalar)["gelir"]>), hata: "baglanti_yok" as const, tablolar: [] } } };
    const s = aktarimKur(aktarimGirdisi(kopya, "2026-11-25"));
    expect(s.rapor.okunmayanSekmeler.some((x) => x.dosya === "gelir" && /baglanti_yok/.test(x.neden))).toBe(true);
  });
  it("rows that all failed to import are told apart from an empty tab", () => {
    const s = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "", "TARİH": "" }])]);
    expect(neden(s, "durusmalar")).toMatch(/veri satırı yok/);
  });
});

describe("the kind of a question", () => {
  it.each([
    ["Birden çok kişi numaralanmış görünüyor; ayrı kayıtlar olarak yazılması önerilir.", "İki kişi olabilecek ad"],
    ["İki kişi tek adda görünüyor (ve / &); ayrı kayıtlar olarak yazılması önerilir.", "İki kişi olabilecek ad"],
    ["Ekip listesinde böyle bir kişi yok.", "Ekipte olmayan kişi"],
    ["Birden çok kişiye uyuyor: AB, AY.", "Ekipte birden çok kişiye uyan ad"],
    ["Numaranın yanında başka yazı var; yalnız YYYY/N yazılmalı.", "Esas no yanında yazı"],
    ["Bu değer listede yok; karar verilmeli.", "Listede olmayan değer"],
    ["Başka bir cümle.", "Başka bir cümle."],
  ])("%j", (soru, tur) => {
    expect(soruTuru(soru)).toBe(tur);
  });
  it("every question of a report carries its kind", () => {
    const s = kos([tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Ali Veli ve Ayşe Veli" }])]);
    expect(s.rapor.koleksiyonlar.muvekkiller?.sorular[0]?.tur).toBe("İki kişi tek adda (ve / &)");
  });
});

describe("people written by first name in the import", () => {
  it("sonGuncelleyen, sorumlu and atayan are placed by first name, ASCII or Turkish, with a title", () => {
    const s = kos([
      tablo("dosya", "DAVALAR", TUR.dava, [
        { "KCD NO": "D-0001", "SORUMLU AVUKAT": "Asena", "SON GÜNCELLEME": "22.11.2026 14:05 · Gokce" },
        { "KCD NO": "D-0002", "SORUMLU AVUKAT": "Av. Ayşe Örnek", "SON GÜNCELLEME": "22.11.2026 14:05 · SELEN" },
      ]),
    ], { ekip: [{ kisa: "AD", ad: "Asena Doğan", aktif: true }, { kisa: "GCB", ad: "Gökçe Coşkuner Bayram", aktif: true }, { kisa: "AY", ad: "Ayşe Örnek", aktif: true }, { kisa: "ŞK", ad: "Şelen Kolan", aktif: true }] });
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ sorumlu: "AD", sonGuncelleyen: "GCB" });
    expect(bul(s, "dosyalar", "D-0002")).toMatchObject({ sorumlu: "AY", sonGuncelleyen: "ŞK" });
    expect(s.rapor.koleksiyonlar.dosyalar?.sorular).toEqual([]);
  });
  it("a name that fits two members is a question naming both", () => {
    const s = kos([tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "SORUMLU AVUKAT": "Ahmet" }])], { ekip: [{ kisa: "AB", ad: "Ahmet Bulut", aktif: true }, { kisa: "AY", ad: "Ahmet Yılmaz", aktif: true }] });
    expect(s.rapor.koleksiyonlar.dosyalar?.sorular[0]).toMatchObject({ tur: "Ekipte birden çok kişiye uyan ad", deger: "Ahmet" });
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ sorumluAdi: "Ahmet" });
  });
});

describe("company names in the import", () => {
  it("a hyphenated company is not a question, and ve diğerleri becomes a flag", () => {
    const s = kos([
      tablo("durusma", "DURUŞMALAR", TUR.durusma, [
        { "KCD NO": "E-0001", "TARİH": "01.12.2026", DAVALI: "KU-TEM SOSYAL HİZMETLER" },
        { "KCD NO": "E-0002", "TARİH": "01.12.2026", DAVALI: "MEHMET YILMAZ VE DİĞERLERİ" },
      ]),
    ]);
    expect(bul(s, "durusmalar", "E-0001")?.davali).toBe("Ku-Tem Sosyal Hizmetler");
    expect(bul(s, "durusmalar", "E-0002")).toMatchObject({ davali: "Mehmet Yılmaz", veDigerleri: true });
    expect(s.rapor.koleksiyonlar.durusmalar?.sorular).toEqual([]);
  });
});

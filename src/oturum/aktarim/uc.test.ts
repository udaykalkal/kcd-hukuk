import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

const EKIP = [
  { kisa: "AD", ad: "Asena Doğan", aktif: true },
  { kisa: "GCB", ad: "Gökçe Coşkuner Bayram", aktif: true },
];

describe("who wrote a line is not an assignment", () => {
  const s = kos(
    [
      tablo("dosya", "DAVALAR", TUR.dava, [
        { "KCD NO": "D-0001", "SORUMLU AVUKAT": "ALİ YÜCEAKTAŞ", "SON GÜNCELLEME": "22.11.2026 14:05 · Dönüşüm" },
        { "KCD NO": "D-0002", "SORUMLU AVUKAT": "Asena", "SON GÜNCELLEME": "22.11.2026 14:05 · Gokce" },
        { "KCD NO": "D-0003", "SON GÜNCELLEME": "22.11.2026 14:05 · Dönüşüm" },
      ]),
      tablo("dosya", "SİLİNENLER", TUR.silinen, [
        { "KCD NO": "D-0090", SİLEN: "Claude (kullanıcı onayıyla)" },
        { "KCD NO": "D-0091", SİLEN: "Asena (hazırlık)" },
      ]),
      tablo("uygulama", "ETKİNLİK", TUR.etkinlik, [{ "KCD NO": "H-0001", "KİM": "UK", OLAY: "x" }]),
    ],
    { ekip: EKIP },
  );
  it("a script's name is kept as typed in <alan>Adi, with no question", () => {
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ sonGuncelleyenAdi: "Dönüşüm" });
    expect(bul(s, "dosyalar", "D-0001")?.sonGuncelleyen).toBeUndefined();
    expect(bul(s, "silinenler", "D-0090")).toMatchObject({ silenAdi: "Claude (kullanıcı onayıyla)" });
    expect(bul(s, "etkinlikler", "H-0001")).toMatchObject({ kimAdi: "UK" });
    expect(s.rapor.koleksiyonlar.etkinlikler?.sorular ?? []).toEqual([]);
    expect(s.rapor.koleksiyonlar.silinenler?.sorular ?? []).toEqual([]);
  });
  it("a team member is placed, and a note in brackets goes to <alan>Notu", () => {
    expect(bul(s, "silinenler", "D-0091")).toMatchObject({ silen: "AD", silenNotu: "hazırlık" });
    expect(bul(s, "dosyalar", "D-0002")).toMatchObject({ sonGuncelleyen: "GCB", sorumlu: "AD" });
  });
  it("a real assignment to someone outside the team is still a question", () => {
    const q = s.rapor.koleksiyonlar.dosyalar?.sorular ?? [];
    expect(q.map((x) => [x.id, x.alan, x.tur])).toEqual([["D-0001", "sorumlu", "Ekipte olmayan kişi"]]);
  });
  it("the report counts them under one line with distinct values", () => {
    expect(s.rapor.ekipDisiYazanlar).toEqual([
      { deger: "Dönüşüm", sayi: 2 },
      { deger: "Claude (kullanıcı onayıyla)", sayi: 1 },
      { deger: "UK", sayi: 1 },
    ]);
  });
});

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
  { "KCD NO": "M-0001", "AD / UNVAN": "HAKSAN OTOMOTİV SAN. VE TİC. A.Ş." },
  { "KCD NO": "M-0002", "AD / UNVAN": "Çelik Gıda Ltd. Şti.", "DİĞER ADLAR": "Çelik Market" },
  { "KCD NO": "M-0003", "AD / UNVAN": "Yıldız Gıda A.Ş." },
]);

describe("a typed name tied by a whole-word part of a müvekkil's name", () => {
  const s = kos([
    MUV,
    tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
      { "KCD NO": "T-0001", "MÜVEKKİL": "Haksan", "NET (TL)": "1" },
      { "KCD NO": "T-0002", "MÜVEKKİL": "HAKSAN", "NET (TL)": "2" },
      { "KCD NO": "T-0003", "MÜVEKKİL": "Çelik", "NET (TL)": "3" },
      { "KCD NO": "T-0004", "MÜVEKKİL": "Gıda", "NET (TL)": "4" },
      { "KCD NO": "T-0005", "MÜVEKKİL": "Bilinmez Hukuk", "NET (TL)": "5" },
      { "KCD NO": "T-0006", "MÜVEKKİL": "Hak", "NET (TL)": "6" },
      { "KCD NO": "T-0007", "MÜVEKKİL": "Haksan Otomotiv San. ve Tic. A.Ş.", "NET (TL)": "7" },
    ]),
    tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL": "Haksan" }]),
    tablo("masraf:2026", "MASRAF DEFTERİ", TUR.masraf, [{ "KCD NO": "X-0001", "MÜVEKKİL": "Haksan", GİDER: "5" }]),
  ]);
  it("a name that is the first word of exactly one client's name is tied by the program: otomatik, with the reason, the typed name kept", () => {
    expect(bul(s, "tahsilatlar", "T-0001")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "otomatik", muvekkilEtiketi: "Haksan", eslesme: { yol: "kesin_oneri", otomatik: true } });
    expect(bul(s, "tahsilatlar", "T-0002")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "otomatik" });
    expect(bul(s, "tahsilatlar", "T-0003")).toMatchObject({ muvekkil: "M-0002", muvekkilEslesme: "otomatik" });
    expect(bul(s, "tahsilatlar", "T-0001")?.oneri).toBeUndefined();
    expect(typeof (bul(s, "tahsilatlar", "T-0001")?.eslesme as { neden: string }).neden).toBe("string");
  });
  it("the full name is tied: ad", () => {
    expect(bul(s, "tahsilatlar", "T-0007")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "ad" });
  });
  it("a word that is only part of a word is not even suggested", () => {
    expect(bul(s, "tahsilatlar", "T-0006")).toMatchObject({ muvekkilEslesme: "yok" });
    expect(bul(s, "tahsilatlar", "T-0006")?.oneri).toBeUndefined();
  });
  it("a dosya is never tied by itself (suggestion only); a masraf row is, like a tahsilat", () => {
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ muvekkilEslesme: "yok", muvekkilEtiketi: "Haksan", oneri: { muvekkil: "M-0001", neden: "kismi" } });
    expect(bul(s, "dosyalar", "D-0001")?.muvekkiller).toBeUndefined();
    expect(bul(s, "masraflar", "X-0001")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "otomatik", eslesme: { yol: "kesin_oneri", otomatik: true } });
  });
  it("the report counts them apart from the rows tied by number, per kind with the total, and lists no group for them", () => {
    expect(s.rapor.otomatikBaglanan).toEqual({ tahsilatlar: { satir: 3, toplam: { TRY: 600 } }, masraflar: { satir: 1, toplam: { TRY: 500 } } });
    expect(s.rapor.eslesmeYontemleri.otomatik).toBe(4);
    expect(s.rapor.eslesmemis.tahsilatlar?.gruplar.find((x) => x.etiket === "Haksan")).toBeUndefined();
    expect(s.rapor.eslesmemis.masraflar).toBeUndefined();
  });
  it("a label that fits several müvekkiller that are not duplicates of one another is not guessed, nothing is suggested, the pair is offered", () => {
    expect(bul(s, "tahsilatlar", "T-0004")).toMatchObject({ muvekkilEslesme: "yok", muvekkilEtiketi: "Gıda" });
    expect(bul(s, "tahsilatlar", "T-0004")?.oneri).toBeUndefined();
    expect(s.rapor.olasiCiftMuvekkiller).toContainEqual({ muvekkiller: ["M-0002", "M-0003"], adlar: ["Çelik Gıda Ltd. Şti.", "Yıldız Gıda A.Ş."], etiketler: [{ ad: "Gıda", sayi: 1 }], sebep: "etiket" });
  });
});

describe("labels that fit several müvekkiller are tied by the table's rules", () => {
  const muv = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
    { "KCD NO": "M-0081", "AD / UNVAN": "APS" },
    { "KCD NO": "M-0249", "AD / UNVAN": "APS Teknoloji Ltd. Şti." },
    { "KCD NO": "M-0300", "AD / UNVAN": "Beta Yapı A.Ş." },
    { "KCD NO": "M-0301", "AD / UNVAN": "Beta Yapı Mühendislik Ltd. Şti." },
  ]);
  it("one candidate's name equals the label once the company kind is removed", () => {
    const r = kos([muv, tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "MÜVEKKİL": "APS", "NET (TL)": "1" }, { "KCD NO": "T-0002", "MÜVEKKİL": "Beta Yapı", "NET (TL)": "1" }])]);
    expect(bul(r, "tahsilatlar", "T-0001")).toMatchObject({ muvekkil: "M-0081" });
    expect(bul(r, "tahsilatlar", "T-0002")).toMatchObject({ muvekkil: "M-0300", muvekkilEslesme: "ad" });
  });
  it("the row's dosya belongs to one of the candidates", () => {
    const r = kos([
      muv,
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0249" }]),
      tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "MÜVEKKİL": "Yapı", "DOSYA NO": "D-0001", "NET (TL)": "1" }]),
    ]);
    expect(bul(r, "tahsilatlar", "T-0001")).toMatchObject({ muvekkilEtiketi: "Yapı", muvekkil: "M-0249", muvekkilEslesme: "dosya" });
    const r2 = kos([
      muv,
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0301" }]),
      tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "MÜVEKKİL": "Yapı", "DOSYA NO": "D-0001", "NET (TL)": "1" }]),
    ]);
    expect(bul(r2, "tahsilatlar", "T-0001")).toMatchObject({ muvekkil: "M-0301", muvekkilEslesme: "dosya" });
  });
  it("müvekkil pairs whose cleaned names are equal or one begins with the other are offered too", () => {
    const r = kos([muv]);
    const pairs = r.rapor.olasiCiftMuvekkiller.map((c) => c.muvekkiller.join("+"));
    expect(pairs).toContain("M-0081+M-0249");
    expect(pairs).toContain("M-0300+M-0301");
    expect(r.rapor.olasiCiftMuvekkiller.find((c) => c.muvekkiller[0] === "M-0081")).toMatchObject({ sebep: "ad", etiketler: [] });
    expect(r.rapor.toplam.olasiCift).toBe(2);
  });
  it("the same pair from a label and from the names is one entry", () => {
    const r = kos([muv, tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "MÜVEKKİL": "Beta", "NET (TL)": "1" }, { "KCD NO": "T-0002", "MÜVEKKİL": "Beta", "NET (TL)": "1" }])]);
    const c = r.rapor.olasiCiftMuvekkiller.find((x) => x.muvekkiller.join("+") === "M-0300+M-0301");
    expect(c).toMatchObject({ sebep: "ikisi", etiketler: [{ ad: "Beta", sayi: 2 }] });
  });
});

describe("the related-file descriptions of dosyalar", () => {
  const dosyalar = (bagli: string, ek: Record<string, string>[] = []) =>
    kos([
      tablo("dosya", "DAVALAR", TUR.dava, [
        { "KCD NO": "D-0001", MAHKEME: "BOZKIR SULH HUKUK MAHKEMESİ", "ESAS NO": "2022/363" },
        { "KCD NO": "D-0002", MAHKEME: "Bakırköy 15. Sulh Hukuk Mahkemesi", "ESAS NO": "2024 / 199 E." },
        { "KCD NO": "D-0003", MAHKEME: "İstanbul 1. Asliye Hukuk Mahkemesi", "ESAS NO": "2022/96" },
        { "KCD NO": "D-0004" },
        { "KCD NO": "D-0009", "BAĞLI DOSYA": bagli },
        ...ek,
      ]),
    ]);
  const s = dosyalar("Bozkır Sulh Hukuk Mahkemesi 2022/363; Bakırköy 15. Sulh Hukuk Mahkemesi 2024/199; 2022/96 (Yenileme); D-0004; Ankara 3. Asliye Hukuk Mahkemesi 2020/5");
  const d = bul(s, "dosyalar", "D-0009");
  it("ties by number, by court and esas, by esas alone, and keeps the rest as text", () => {
    expect(d?.bagliDosyalar).toEqual(["D-0001", "D-0002", "D-0003", "D-0004"]);
    expect(d?.bagliEslesme).toEqual({ "D-0001": "mahkemeEsas", "D-0002": "mahkemeEsas", "D-0003": "esas", "D-0004": "numara" });
    expect(d?.bagliMetin).toEqual(["Ankara 3. Asliye Hukuk Mahkemesi 2020/5"]);
    expect(d?.bagliBekleyen).toBeUndefined();
  });
  it("asks nothing and the report says how many were tied each way", () => {
    expect(s.rapor.koleksiyonlar.dosyalar?.sorular ?? []).toEqual([]);
    expect(s.rapor.bagliOzeti).toEqual({ numara: 1, mahkemeEsas: 2, esas: 1, metin: 1 });
  });
  it("an esas alone that fits two dosyalar stays text, with the naming rule on the esas", () => {
    const r = dosyalar("2022 / 96 E. (Yenileme)", [{ "KCD NO": "D-0005", "ESAS NO": "2022/96" }]);
    const x = bul(r, "dosyalar", "D-0009");
    expect(x?.bagliDosyalar).toBeUndefined();
    expect(x?.bagliMetin).toEqual(["2022/96 (Yenileme)"]);
  });
  it("a number that points to nothing is still a broken link, not text", () => {
    const r = dosyalar("D-0777");
    expect(r.rapor.kopukBaglantilar).toContainEqual({ koleksiyon: "dosyalar", id: "D-0009", alan: "bagliDosyalar", hedef: "D-0777", hedefKoleksiyonlar: ["dosyalar"], silinmis: false });
  });
  it("a dosya never ties to itself", () => {
    const r = kos([tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "ESAS NO": "2022/363", "BAĞLI DOSYA": "2022/363" }])]);
    expect(bul(r, "dosyalar", "D-0001")?.bagliDosyalar).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { eslesmemisKayitlar, type EslesmemisGirdi, type EslesmemisGirdiSatiri } from "./sorgu";

const s = (kayitNo: string, p: Partial<EslesmemisGirdiSatiri> = {}): EslesmemisGirdiSatiri => ({ tur: "tahsilat", kayitNo, muvekkilNo: "", etiket: "", dosyaNo: "", tarih: "2025-03-01", aciklama: "", tutar: { TRY: 10000 }, silindi: false, ...p });
const girdi = (satirlar: EslesmemisGirdiSatiri[]): EslesmemisGirdi => ({
  satirlar,
  muvekkiller: [
    { kayitNo: "M-0001", ad: "Kurgu Ltd. Şti.", digerAdlar: [] },
    { kayitNo: "M-0002", ad: "Kuzey Aksoy Mimarlık Ltd", digerAdlar: ["Aksoy Studio"] },
  ],
  dosyalar: [{ kayitNo: "D-0001", muvekkiller: ["M-0001"], karsi: [] }],
  taraflar: [],
});

describe("eslesmemisKayitlar", () => {
  it("leaves out what is tied by number, by exact name (also without the company kind and among other names) and by its own dosya", () => {
    const r = eslesmemisKayitlar(girdi([
      s("T-1", { muvekkilNo: "M-0001" }),
      s("T-2", { etiket: "Kurgu Ltd. Şti." }),
      s("T-3", { etiket: "Kurgu" }),
      s("T-4", { etiket: "Aksoy Studio" }),
      s("T-5", { etiket: "Kimse", dosyaNo: "D-0001" }),
      s("T-6", { etiket: "Kimse", silindi: true }),
      s("T-7", { etiket: "Kimse" }),
    ]));
    expect(r.toplamSatir).toBe(1);
    expect(r.turler.tahsilat?.gruplar.map((g) => g.etiket)).toEqual(["Kimse"]);
  });

  it("groups by the typed name with count, totals per currency, years and rows, biggest first", () => {
    const r = eslesmemisKayitlar(girdi([
      s("T-1", { etiket: "Modavizyon", tutar: { TRY: 10000 } }),
      s("T-2", { etiket: "modavizyon", tutar: { TRY: 5000, USD: 100 }, tarih: "2024-01-01" }),
      s("T-3", { etiket: "Büyük Ad", tutar: { TRY: 900000 } }),
    ]));
    const t = r.turler.tahsilat;
    expect(t?.satir).toBe(3);
    expect(t?.toplam).toEqual({ TRY: 915000, USD: 100 });
    expect(t?.gruplar.map((g) => g.etiket)).toEqual(["Büyük Ad", "Modavizyon"]);
    const m = t?.gruplar[1];
    expect(m?.satir).toBe(2);
    expect(m?.toplam).toEqual({ TRY: 15000, USD: 100 });
    expect(m?.yillar).toEqual(["2024", "2025"]);
    expect(m?.satirlar.map((x) => x.kayitNo)).toEqual(["T-1", "T-2"]);
  });

  it("suggests a müvekkil only when exactly one fits, and never ties it", () => {
    const r = eslesmemisKayitlar(girdi([s("T-1", { etiket: "Mimarlık" }), s("T-2", { etiket: "Hiçbiri" })]));
    const g = r.turler.tahsilat?.gruplar;
    expect(g?.find((x) => x.etiket === "Mimarlık")?.oneri?.muvekkil).toBe("M-0002");
    expect(g?.find((x) => x.etiket === "Mimarlık")?.oneriAdi).toBe("Kuzey Aksoy Mimarlık Ltd");
    expect(g?.find((x) => x.etiket === "Hiçbiri")?.oneri).toBeUndefined();
  });

  it("a row with only AY shows the typed month as its date and counts in that year", () => {
    const r = eslesmemisKayitlar(girdi([s("T-1", { etiket: "APS Yeni", tarih: "", ay: "Haziran 2026" }), s("T-2", { etiket: "APS Yeni", tarih: "2025-03-01" })]));
    const g = r.turler.tahsilat?.gruplar[0];
    expect(g?.yillar).toEqual(["2025", "2026"]);
    expect(g?.satirlar.find((x) => x.kayitNo === "T-1")?.tarih).toBe("Haziran 2026");
  });

  it("lists every kind apart: masraf, anlaşma and dosya rows", () => {
    const r = eslesmemisKayitlar(girdi([s("X-1", { tur: "masraf", etiket: "A" }), s("A-1", { tur: "anlasma", etiket: "B" }), s("D-9", { tur: "dosya", etiket: "C" })]));
    expect(Object.keys(r.turler).sort()).toEqual(["anlasma", "dosya", "masraf"]);
    expect(r.toplamSatir).toBe(3);
  });

  describe("the all-words suggestion", () => {
    const k = (muv: { kayitNo: string; ad: string }[], satirlar: EslesmemisGirdiSatiri[]) => eslesmemisKayitlar({ ...girdi(satirlar), muvekkiller: muv.map((m) => ({ ...m, digerAdlar: [] })) });
    const oneri = (r: ReturnType<typeof k>, etiket: string) => r.turler.tahsilat?.gruplar.find((g) => g.etiket === etiket)?.oneri;

    it("ties the one müvekkil whose name holds every word of the typed name by itself, with the reason", () => {
      const r = k([{ kayitNo: "M-0262", ad: "AHMED NAEL JAWDAT ASHHAB" }, { kayitNo: "M-0001", ad: "Kurgu Ltd" }], [s("T-1", { etiket: "Ahmed Ashhab" })]);
      expect(r.turler.tahsilat).toBeUndefined();
      expect(r.otomatik.tahsilat?.gruplar[0]).toMatchObject({ etiket: "Ahmed Ashhab", muvekkilNo: "M-0262", muvekkilAdi: "AHMED NAEL JAWDAT ASHHAB", neden: "adın bütün kelimeleri", satir: 1 });
      expect(r.harita.get("tahsilat|T-1")).toMatchObject({ muvekkilNo: "M-0262", yol: "kesin_oneri" });
    });

    it("gives nothing when two müvekkiller fit or a word is missing; a single word behaves as before", () => {
      const iki = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }, { kayitNo: "M-0300", ad: "Ahmed Ashhab Ticaret" }], [s("T-1", { etiket: "Ahmed Ashhab" })]);
      expect(oneri(iki, "Ahmed Ashhab")).toBeUndefined();
      const eksik = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }], [s("T-1", { etiket: "Ahmed Kaya" })]);
      expect(oneri(eksik, "Ahmed Kaya")).toBeUndefined();
      const tek = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }], [s("T-1", { etiket: "Nael" })]);
      expect(oneri(tek, "Nael")?.aciklama).toBe("adın bir bölümü");
    });
  });

  describe("rows the program ties by itself (kesinEslesme), apart from the unmatched", () => {
    const muv = [
      { kayitNo: "M-0092", ad: "BORSAN CNC SANAYİ", digerAdlar: [] },
      { kayitNo: "M-0001", ad: "MEHMET CENGİZ YILMAZ", digerAdlar: [] },
      { kayitNo: "M-0081", ad: "APS Teknoloji Ltd. Şti.", digerAdlar: [] },
      { kayitNo: "M-0249", ad: "APS Teknoloji A.Ş.", digerAdlar: [] },
    ];
    const k = (satirlar: EslesmemisGirdiSatiri[], extra: Partial<EslesmemisGirdi> = {}) => eslesmemisKayitlar({ ...girdi(satirlar), muvekkiller: muv, ...extra });
    const SATIRLAR = [
      s("T-1", { etiket: "Borsan", tutar: { TRY: 100000 } }),
      s("T-2", { etiket: "borsan", tutar: { TRY: 50000 }, "not": "Borsan ödeme" }),
      s("T-3", { etiket: "APS" }),
      s("T-4", { etiket: "Cengiz" }),
      s("X-1", { tur: "masraf", etiket: "Borsan", tutar: { TRY: 7000 } }),
      s("X-2", { tur: "masraf", etiket: "Haksan; Zorkaya" }),
      s("D-1", { tur: "dosya", etiket: "Borsan" }),
    ];

    it("lists them per kind in groups with the müvekkil, the reason, the count and the total; the unmatched list holds the rest", () => {
      const r = k(SATIRLAR);
      expect(r.turler.tahsilat?.gruplar.map((g) => g.etiket)).toEqual(["Cengiz"]);
      expect(r.turler.tahsilat?.gruplar[0]?.oneri?.muvekkil).toBe("M-0001");
      expect(r.turler.masraf?.gruplar.map((g) => g.etiket)).toEqual(["Haksan; Zorkaya"]);
      const t = r.otomatik.tahsilat;
      expect(t?.satir).toBe(3);
      expect(t?.gruplar.map((g) => [g.etiket, g.muvekkilNo, g.satir])).toEqual([["Borsan", "M-0092", 2], ["APS", "M-0081", 1]]);
      expect(t?.gruplar[0]?.toplam).toEqual({ TRY: 150000 });
      expect(r.otomatik.masraf?.gruplar[0]).toMatchObject({ etiket: "Borsan", muvekkilNo: "M-0092" });
      expect(r.otomatikSatir).toBe(4);
    });
    it("the unmatched badge counts only the truly unmatched rows", () => {
      const r = k(SATIRLAR);
      expect(r.toplamSatir).toBe(3);
    });
    it("a dosya row is never tied by itself, but stays listed with the suggestion", () => {
      const r = k(SATIRLAR);
      expect(r.otomatik.dosya).toBeUndefined();
      expect(r.turler.dosya?.gruplar[0]).toMatchObject({ etiket: "Borsan", oneri: { muvekkil: "M-0092" } });
    });
    it("the map holds the tied rows of money kinds under their müvekkil, the exact-name rows too", () => {
      const r = k([...SATIRLAR, s("T-9", { etiket: "Borsan CNC Sanayi" })]);
      expect(r.harita.get("tahsilat|T-1")?.muvekkilNo).toBe("M-0092");
      expect(r.harita.get("masraf|X-1")?.muvekkilNo).toBe("M-0092");
      expect(r.harita.get("tahsilat|T-9")).toMatchObject({ muvekkilNo: "M-0092", yol: "ad" });
      expect(r.harita.has("tahsilat|T-4")).toBe(false);
      expect(r.harita.has("dosya|D-1")).toBe(false);
    });
    it("a rejected pair goes back to the unmatched list, with the suggestion kept", () => {
      const r = k(SATIRLAR, { reddedilen: ["borsan|M-0092"] });
      expect(r.otomatik.tahsilat?.gruplar.map((g) => g.etiket)).toEqual(["APS"]);
      expect(r.turler.tahsilat?.gruplar.find((g) => g.etiket === "Borsan")?.oneri?.muvekkil).toBe("M-0092");
      expect(r.harita.has("tahsilat|T-1")).toBe(false);
    });
    it("a row that already has a number, or whose dosya has a müvekkil, is in neither list", () => {
      const r = k([s("T-1", { etiket: "Borsan", muvekkilNo: "M-0001" }), s("T-2", { etiket: "Borsan", dosyaNo: "D-0001" })]);
      expect(r.otomatikSatir).toBe(0);
      expect(r.toplamSatir).toBe(0);
    });
  });
});

import { describe, expect, it } from "vitest";
import { eslesmemisKayitlar, type EslesmemisGirdi, type EslesmemisGirdiSatiri } from "./sorgu";

const s = (kayitNo: string, p: Partial<EslesmemisGirdiSatiri> = {}): EslesmemisGirdiSatiri => ({ tur: "tahsilat", kayitNo, muvekkilNo: "", etiket: "", dosyaNo: "", tarih: "2025-03-01", aciklama: "", tutar: { TRY: 10000 }, silindi: false, ...p });
const girdi = (satirlar: EslesmemisGirdiSatiri[]): EslesmemisGirdi => ({
  satirlar,
  muvekkiller: [
    { kayitNo: "M-0001", ad: "Kurgu Ltd. Şti.", digerAdlar: [] },
    { kayitNo: "M-0002", ad: "Aksoy Mimarlık Ltd", digerAdlar: ["Aksoy Studio"] },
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
    const r = eslesmemisKayitlar(girdi([s("T-1", { etiket: "Aksoy" }), s("T-2", { etiket: "Hiçbiri" })]));
    const g = r.turler.tahsilat?.gruplar;
    expect(g?.find((x) => x.etiket === "Aksoy")?.oneri?.muvekkil).toBe("M-0002");
    expect(g?.find((x) => x.etiket === "Aksoy")?.oneriAdi).toBe("Aksoy Mimarlık Ltd");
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

    it("suggests the one müvekkil whose name holds every word of the typed name, with the reason", () => {
      const r = k([{ kayitNo: "M-0262", ad: "AHMED NAEL JAWDAT ASHHAB" }, { kayitNo: "M-0001", ad: "Kurgu Ltd" }], [s("T-1", { etiket: "Ahmed Ashhab" })]);
      expect(oneri(r, "Ahmed Ashhab")).toMatchObject({ muvekkil: "M-0262", aciklama: "adın bütün kelimeleri" });
    });

    it("gives nothing when two müvekkiller fit or a word is missing; a single word behaves as before", () => {
      const iki = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }, { kayitNo: "M-0300", ad: "Ahmed Ashhab Ticaret" }], [s("T-1", { etiket: "Ahmed Ashhab" })]);
      expect(oneri(iki, "Ahmed Ashhab")).toBeUndefined();
      const eksik = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }], [s("T-1", { etiket: "Ahmed Kaya" })]);
      expect(oneri(eksik, "Ahmed Kaya")).toBeUndefined();
      const tek = k([{ kayitNo: "M-0262", ad: "Ahmed Nael Jawdat Ashhab" }], [s("T-1", { etiket: "Ahmed" })]);
      expect(oneri(tek, "Ahmed")?.aciklama).toBe("adın bir bölümü");
    });
  });
});

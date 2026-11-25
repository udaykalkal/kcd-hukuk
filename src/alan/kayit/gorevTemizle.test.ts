import { describe, expect, it } from "vitest";
import { gorevleriDuzenle } from "./gorevTemizle";
import { kayitNo } from "./kural";
import { cumleHali, gorevTemizlikOnerileri } from "./sorguTemizle";
import type { GorevKaydi } from "./tipler";
import { SIMDI, depo, plan, red } from "./sabit.test";

const BUGUN = "2026-11-23";
const g = (no: string, is: string, ek: Partial<GorevKaydi> = {}): GorevKaydi => ({ kayitNo: kayitNo(no), is, durum: "Açık", sorumlu: "AY", ...ek });
const DEPO = () =>
  depo({
    gorevler: [
      g("G-0101-k1", "17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)"),
      g("G-0102-k1", "17/11/2026 09:25 duruşma hazırlığı"),
      g("G-0103-k1", "Bilirkişi raporunu oku (Drive incelemesi — kontrol edin)", { son: "2026-12-01", not: "Müvekkile haber verildi" }),
      g("G-0104-k1", "20.11.2026 Keşif için yer görme", { son: "2026-11-21" }),
      g("G-0105-k1", "Dilekçeyi imzaya çıkar"),
      g("G-0106-k1", "5/12/2026 tahsilat takibi", { saat: "10:00" }),
    ],
  });

describe("gorevTemizlikOnerileri", () => {
  const o = gorevTemizlikOnerileri(DEPO(), BUGUN);
  const by = (no: string) => o.find((x) => x.kayitNo === no);

  it("lists only titles with a day at the head or the Drive tail; a clean title is left alone", () => {
    expect(o.map((x) => x.kayitNo)).toEqual(["G-0101-k1", "G-0102-k1", "G-0103-k1", "G-0104-k1", "G-0106-k1"]);
  });
  it("takes the date and time out of both forms and the tail, in sentence case", () => {
    expect(by("G-0101-k1")).toMatchObject({ sonra: "Cevap dilekçesi hazırlanacak", tarih: "2026-11-17", saat: "11:15", gunYaz: true, saatYaz: true, kontrol: false });
    expect(by("G-0102-k1")).toMatchObject({ sonra: "Duruşma hazırlığı", tarih: "2026-11-17", saat: "09:25" });
    expect(by("G-0106-k1")).toMatchObject({ tarih: "2026-12-05", saat: "", gunYaz: true, saatYaz: false });
  });
  it("a title with only the tail changes no day; the old title goes into the note", () => {
    expect(by("G-0103-k1")).toMatchObject({ sonra: "Bilirkişi raporunu oku", tarih: "", gunYaz: false, kontrol: false });
    expect(by("G-0103-k1")?.yeniNot).toBe("Müvekkile haber verildi\nÖnceki başlık: Bilirkişi raporunu oku (Drive incelemesi — kontrol edin)");
    expect(by("G-0101-k1")?.yeniNot).toBe("Önceki başlık: 17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)");
  });
  it("a filled day that differs is kept and the row is listed for a look", () => {
    expect(by("G-0104-k1")).toMatchObject({ sonra: "Keşif için yer görme", gunYaz: false, kontrol: true, gun: "2026-11-21" });
  });
  it("offers 'tamamlandı' only for an open, past hearing görev", () => {
    expect(by("G-0102-k1")?.tamamlaOner).toBe(true);
    expect(by("G-0101-k1")?.tamamlaOner).toBe(false);
    expect(by("G-0106-k1")?.tamamlaOner).toBe(false);
  });
  it("an impossible day in the title is not a day", () => {
    expect(gorevTemizlikOnerileri(depo({ gorevler: [g("G-0107-k1", "31.02.2026 Dilekçe")] }), BUGUN)).toEqual([]);
  });
  it("lowers a title typed all in capitals", () => {
    expect(cumleHali("DİLEKÇE HAZIRLA")).toBe("Dilekçe hazırla");
    expect(cumleHali("ıslak imza Ali")).toBe("Islak imza Ali");
  });
});

describe("gorevleriDuzenle", () => {
  it("writes the clean title, the day and time into empty cells, and keeps the old title in the note; never a delete step", () => {
    const p = plan(gorevleriDuzenle(DEPO(), { komutId: "k1", gorevler: ["G-0101-k1", "G-0103-k1"] }, SIMDI, "AY"));
    expect(p.ad).toBe("gorevleriDuzenle");
    expect(p.adimlar.map((a) => a.tur)).toEqual(["yaz", "yaz"]);
    const a = p.adimlar[0];
    if (a?.tur !== "yaz") throw new Error("yaz");
    expect(Object.fromEntries(a.hucreler.map((h) => [h.alan, h.sonra]))).toMatchObject({ GÖREV: "Cevap dilekçesi hazırlanacak", "SON TARİH": "2026-11-17", SAAT: "11:15" });
    const b = p.adimlar[1];
    if (b?.tur !== "yaz") throw new Error("yaz");
    expect(b.hucreler.map((h) => h.alan)).not.toContain("SON TARİH");
  });
  it("marks a past hearing görev Tamamlandı only when asked", () => {
    const yok = plan(gorevleriDuzenle(DEPO(), { komutId: "k1", gorevler: ["G-0102-k1"] }, SIMDI, "AY"));
    const var_ = plan(gorevleriDuzenle(DEPO(), { komutId: "k2", gorevler: ["G-0102-k1"], tamamla: ["G-0102-k1"] }, SIMDI, "AY"));
    const alanlar = (p: ReturnType<typeof plan>) => (p.adimlar[0]?.tur === "yaz" ? p.adimlar[0].hucreler.map((h) => h.alan) : []);
    expect(alanlar(yok)).not.toContain("DURUM");
    expect(alanlar(var_)).toEqual(expect.arrayContaining(["DURUM", "TAMAMLANMA"]));
  });
  it("refuses a row that is not on the list and a list with nothing to change", () => {
    red(gorevleriDuzenle(DEPO(), { komutId: "k1", gorevler: ["G-0105-k1"] }, SIMDI, "AY"), "kayit_yok");
    red(gorevleriDuzenle(DEPO(), { komutId: "k1", gorevler: [] }, SIMDI, "AY"), "kayit_yok");
  });
});

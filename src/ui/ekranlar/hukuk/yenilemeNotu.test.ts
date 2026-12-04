import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR, TARIFE_DONEMLI, TARIFE_YILLIK } from "../../../alan/hukuk/sorgular";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { yenilemeNotu } from "./yenilemeNotu";

const tablo = (ad: string, o: Partial<TabloGorunumu> = {}): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!, durum: "Kayıtlı", satirlar: [], elle: null, gecmis: [], bozuk: false, ...o });
const oran = (ad: string, a: string) => tablo(ad, { satirlar: [{ a, goster: a, b: "1" }] });
const param = (ad: string, z: string) => tablo(ad, { satirlar: [{ a: "Brüt asgari ücret", goster: "x", b: "1" }], gecmis: [{ z, kim: "AY", ne: "x" }] });

describe("yenilemeNotu", () => {
  it("2.24: every yearly and dated tariff table says when the new year's figures are missing", () => {
    const adlar = [...TARIFE_YILLIK, ...TARIFE_DONEMLI].filter((ad) => RESMI_TABLOLAR.some((x) => x.ad === ad));
    expect(adlar.length).toBeGreaterThan(15);
    const susan = adlar.filter((ad) => {
      const dated = TARIFE_DONEMLI.includes(ad);
      const a = dated ? "2026-01-01 – 2026-12-31 · Kurgu satır" : "2026 · Kurgu satır";
      return yenilemeNotu(tablo(ad, { satirlar: [{ a, goster: "x", b: "1" }], gecmis: [{ z: "05.01.2026 10:00", kim: "AY", ne: "x" }] }), "2027-01-16") === "";
    });
    expect(susan).toEqual([]);
  });
  it("a yearly table last entered before this year is flagged from 15 January", () => {
    expect(yenilemeNotu(oran("yasal-faiz", "2026-06-01"), "2027-01-15")).toBe("2027 tarifesi henüz girilmedi");
    expect(yenilemeNotu(oran("yasal-faiz", "2026-06-01"), "2027-01-14")).toBe("");
    expect(yenilemeNotu(oran("yasal-faiz", "2027-01-01"), "2027-03-01")).toBe("");
  });
  it("a parameter table is judged by its last change", () => {
    expect(yenilemeNotu(param("aaut", "10.01.2026 09:00"), "2027-02-01")).toBe("2027 tarifesi henüz girilmedi");
    expect(yenilemeNotu(tablo("aaut", { satirlar: [{ a: "Nispi oran", goster: "x", b: "1" }], elle: { kim: "AY", z: "20.01.2027" } }), "2027-02-01")).toBe("");
  });
  it("asgari ücret and kıdem tavanı are also due after 15 July", () => {
    expect(yenilemeNotu(param("asgari-ucret", "05.01.2026 10:00"), "2026-07-14")).toBe("");
    expect(yenilemeNotu(param("asgari-ucret", "05.01.2026 10:00"), "2026-07-15")).toBe("Temmuz 2026 değeri henüz girilmedi");
    expect(yenilemeNotu(param("kidem-tavani", "05.07.2026 10:00"), "2026-11-26")).toBe("");
    expect(yenilemeNotu(param("aaut", "05.01.2026 10:00"), "2026-11-26")).toBe("");
  });
  it("a tariff renewed in autumn is judged by its own end date, not by the calendar year", () => {
    const gecmis = (ne: string) => [{ z: "05.11.2026 10:00", kim: "AY", ne }];
    const aaut = tablo("aaut", { satirlar: [{ a: "Maktu asgari ücret", goster: "x", b: "1" }], gecmis: gecmis("Eklendi: x · kaynak https://x.test · geçerli 01.11.2026–31.10.2027 · okunma 05.11.2026 · güven yüksek · onaylayan AY") });
    expect(yenilemeNotu(aaut, "2027-01-20")).toBe("");
    expect(yenilemeNotu(aaut, "2027-10-31")).toBe("");
    expect(yenilemeNotu(aaut, "2027-11-02")).toBe("Tarife 31.10.2027 günü bitti; yenisi henüz girilmedi");
    // the expert tariff keeps its periods in the row names
    const bilirkisi = tablo("bilirkisi", { satirlar: [{ a: "Asliye hukuk mahkemeleri | 2027-01-01 – 2027-10-31 | Tarife", goster: "x", b: "1" }], gecmis: [{ z: "05.11.2026 10:00", kim: "AY", ne: "x" }] });
    expect(yenilemeNotu(bilirkisi, "2027-01-20")).toBe("");
    expect(yenilemeNotu(bilirkisi, "2027-12-01")).toBe("Tarife 31.10.2027 günü bitti; yenisi henüz girilmedi");
  });
  it("nothing for an empty table, an unknown day, the price indices or the program's own tables", () => {
    expect(yenilemeNotu(tablo("yasal-faiz"), "2027-02-01")).toBe("");
    expect(yenilemeNotu(tablo("aaut", { satirlar: [{ a: "Nispi oran", goster: "x", b: "1" }] }), "2027-02-01")).toBe("");
    expect(yenilemeNotu(oran("tufe", "2025-01-01"), "2027-02-01")).toBe("");
    expect(yenilemeNotu(tablo("adli-tatil"), "2027-02-01")).toBe("");
  });
  it("2.20 rows: a dated row key `<başlangıç> – <bitiş> · <ad>` gives the end day; a yearly key `<yıl> · <ad>` counts as that year's entry", () => {
    const g = [{ z: "05.11.2026 10:00", kim: "AY", ne: "x" }];
    const maktu = tablo("aaut-maktu", { satirlar: [{ a: "2026-11-01 – 2027-10-31 · Asgari ücret", goster: "x", b: "1" }], gecmis: g });
    expect(yenilemeNotu(maktu, "2027-01-20")).toBe("");
    expect(yenilemeNotu(maktu, "2027-11-02")).toBe("Tarife 31.10.2027 günü bitti; yenisi henüz girilmedi");
    const harc = tablo("harclar", { satirlar: [{ a: "2027 · Başvurma harcı", goster: "x", b: "1" }], gecmis: g });
    expect(yenilemeNotu(harc, "2027-02-01")).toBe("");
    expect(yenilemeNotu(harc, "2028-02-01")).toBe("2028 tarifesi henüz girilmedi");
  });
});

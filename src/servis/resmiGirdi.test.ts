import { describe, expect, it } from "vitest";
import { kur } from "../oturum/sahteKur";
import { donemUcreti, resmiGirdiKur, resmiTabloGorunumu } from "./resmiGirdi";

describe("resmiGirdiKur", () => {
  it("the calculators read what the office saved, in the typed forms they already take", async () => {
    const { o } = await kur();
    expect(o.al().magaza && resmiGirdiKur(o.al().magaza as never)).toEqual({});
    await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "aaut", a: "Maktu asgari ücret", b: "20.000,00" });
    await o.komut("resmiTabloSatirEkle", { komutId: "r2", tablo: "aaut", a: "Nispi oran", b: "6,5" });
    await o.komut("resmiTabloSatirEkle", { komutId: "r3", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    const g = resmiGirdiKur(o.al().magaza as never);
    expect(g).toMatchObject({ aautMaktu: "20.000,00", aautOran: "6,5", yasalSatirlar: [{ gun: "01.01.2026", oran: "24" }] });
    expect(g.arbAsgari).toBeUndefined();
  });

  /** The severance ceiling with gun: pinned on the old code (inside a period, first day, last day), then unchanged after the switch. */
  it("kidemTavan for a day: the row whose period holds it, formatted as before", async () => {
    const { o } = await kur();
    await o.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-01-01 – 2026-06-30", b: "40.000,00" });
    await o.komut("resmiTabloSatirEkle", { komutId: "k2", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "50.000,50" });
    const m = o.al().magaza as never;
    expect(resmiGirdiKur(m, "2026-03-15").kidemTavan).toBe("40.000,00");
    expect(resmiGirdiKur(m, "2026-01-01").kidemTavan).toBe("40.000,00");
    expect(resmiGirdiKur(m, "2026-06-30").kidemTavan).toBe("40.000,00");
    expect(resmiGirdiKur(m, "2026-07-01").kidemTavan).toBe("50.000,50");
    expect(resmiGirdiKur(m, "2026-12-31").kidemTavan).toBe("50.000,50");
    expect(resmiGirdiKur(m, "2025-12-31").kidemTavan).toBeUndefined();
    expect(resmiGirdiKur(m).kidemTavan).toBe("50.000,50");
  });

  it("a day after the last period: today's figure stays (none); the period, source and sonrasi are carried beside it", async () => {
    const { o } = await kur();
    await o.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "50.000,50" });
    const m = o.al().magaza as never;
    const g = resmiGirdiKur(m, "2027-02-01");
    expect(g.kidemTavan).toBeUndefined();
    expect(g.donemler?.kidemTavan).toMatchObject({ deger: 5000050, donem: { bas: "2026-07-01", bit: "2026-12-31" }, sonrasi: true });
    const ic = resmiGirdiKur(m, "2026-07-01");
    expect(ic.donemler?.kidemTavan).toMatchObject({ deger: 5000050, sonrasi: false });
    expect(typeof ic.donemler?.kidemTavan?.kaynak).toBe("string");
    expect(resmiGirdiKur(m).donemler).toBeUndefined();
  });

  /**
   * 17-K-06, the question left by 16-K2-06: does `asgariBrut` miss dated wage rows? It does, and no figure depends on it: the only
   * calculator that needs the wage ("asgari") takes it from `donemUcreti` over the table's rows for the chosen day (Hesapla.tsx),
   * which prefers a dated row and falls back to the plain row only when no dated row exists. This pins both reads.
   */
  it("asgariBrut is the plain row only; the calculator's own day read (donemUcreti) is what picks dated rows", async () => {
    const { o } = await kur();
    const m = (): never => o.al().magaza as never;
    expect(resmiGirdiKur(m()).asgariBrut).toBeUndefined();
    await o.komut("resmiTabloSatirEkle", { komutId: "w0", tablo: "asgari-ucret", a: "Brüt asgari ücret", b: "20.000,00" });
    expect(resmiGirdiKur(m()).asgariBrut).toBe("20.000,00");
    const satirlar = () => resmiTabloGorunumu(m())?.find((t) => t.tanim.ad === "asgari-ucret")?.satirlar ?? [];
    expect(donemUcreti(satirlar(), "2026-03-01")).toBe("20.000,00");
    await o.komut("resmiTabloSatirEkle", { komutId: "w1", tablo: "asgari-ucret", a: "2026-01-01 – 2026-06-30", b: "28.075,50" });
    await o.komut("resmiTabloSatirEkle", { komutId: "w2", tablo: "asgari-ucret", a: "2026-07-01 – 2026-12-31", b: "30.000,00" });
    // the plain read still answers the plain row, the day read answers the dated rows and ignores the plain one
    expect(resmiGirdiKur(m()).asgariBrut).toBe("20.000,00");
    expect(donemUcreti(satirlar(), "2026-03-01")).toBe("28.075,50");
    expect(donemUcreti(satirlar(), "2026-07-01")).toBe("30.000,00");
    expect(donemUcreti(satirlar(), "2027-01-01")).toBeUndefined();
  });
});

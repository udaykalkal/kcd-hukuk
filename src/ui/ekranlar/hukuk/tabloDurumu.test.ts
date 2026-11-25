import { describe, expect, it } from "vitest";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { gerekenTanimlar, tabloDurumu } from "./tabloDurumu";

const tanim = (ad: string) => RESMI_TABLOLAR.find((t) => t.ad === ad)!;
const gorunum = (ad: string, satirlar: TabloGorunumu["satirlar"], elle: TabloGorunumu["elle"] = null): TabloGorunumu => ({
  tanim: tanim(ad),
  durum: satirlar.length ? "Kayıtlı" : "Değer yok",
  satirlar,
  elle,
  gecmis: [],
  bozuk: false,
});

describe("tabloDurumu", () => {
  it("every calculator names the table it reads", () => {
    expect(gerekenTanimlar("bilirkisi").map((t) => t.ad)).toEqual(["bilirkisi"]);
    expect(gerekenTanimlar("asgari").map((t) => t.ad)).toEqual(["asgari-ucret", "kidem-tavani"]);
  });

  it("a missing table is named and the calculation is not ready", () => {
    const d = tabloDurumu("bilirkisi", {}, null, "2026-11-25");
    expect(d.hazir).toBe(false);
    expect(d.eksik).toEqual(["Bilirkişi ücreti"]);
    expect(d.tablolar[0]?.satir).toBe("Bilirkişi ücreti 2026 girilmedi");
  });

  it("half a table is still missing", () => {
    expect(tabloDurumu("bilirkisi", { blkTaban: "1,00" }, null, "2026-11-25").hazir).toBe(false);
  });

  it("a parameter table shows the day it was marked current, or says it was not", () => {
    const t = { blkTaban: "a", blkSaat: "b" };
    const satirlar = [{ a: "Taban ücret", goster: "Taban ücret", b: "a" }];
    const isaretli = tabloDurumu("bilirkisi", t, [gorunum("bilirkisi", satirlar, { kim: "AY", z: "24.11.2026 10:00 · AY" })], "2026-11-25");
    expect(isaretli.tablolar[0]?.satir).toBe("Bilirkişi ücreti · güncel olarak işaretli 24.11.2026");
    expect(isaretli.tablolar[0]?.tarihsiz).toBe(false);
    const degil = tabloDurumu("bilirkisi", t, [gorunum("bilirkisi", satirlar)], "2026-11-25");
    expect(degil.tablolar[0]?.satir).toBe("Bilirkişi ücreti girildi · güncel olarak işaretlenmedi");
    expect(degil.hazir).toBe(true);
  });

  it("not connected: a typed value counts and says there is no day", () => {
    const d = tabloDurumu("bilirkisi", { blkTaban: "x", blkSaat: "y" }, null, "2026-11-25");
    expect(d.hazir).toBe(true);
    expect(d.tablolar[0]?.satir).toBe("Bilirkişi ücreti girildi");
  });

  it("the kıdem tavanı is shown only when it is entered and never blocks", () => {
    const d = tabloDurumu("asgari", { asgariBrut: "x" }, null, "2026-11-25");
    expect(d.hazir).toBe(true);
    expect(d.tablolar.map((t) => t.ad)).toEqual(["asgari-ucret"]);
  });
});

import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const satirlar = (g: string[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));
const belgeler = (s: { hucreler(d: string, t: string): unknown }) => satirlar(s.hucreler(UYG, "BELGE KAYITLARI") as string[][]);

describe("belge through the session", () => {
  it("a saved document gets a row, is marked sent, and a sent row can no longer be deleted", async () => {
    const { o, sheets } = await kur();
    const k = await o.komut("belgeKaydet", { komutId: "b1", dosya: "D-0118", ad: "Cevap v1.docx", tur: "dilekçe", driveId: "drv-1" });
    expect(k.yanit).toMatchObject({ durum: "yazildi" });
    const b = belgeler(sheets);
    expect(b).toHaveLength(1);
    expect(b[0]).toMatchObject({ "DOSYA NO": "D-0118", AD: "Cevap v1.docx", BELGE: "drv-1", DURUM: "Taslak", KİM: "AY" });
    const no = String(b[0]?.["KCD NO"]);
    expect(no).toMatch(/^BK-/);
    expect((await o.komut("belgeKaydet", { komutId: "b2", ad: "Aynı", driveId: "drv-1" })).yanit).toMatchObject({ durum: "reddedildi", kod: "belge_zaten_kayitli" });
    expect((await o.komut("belgeGonderildi", { komutId: "b3", kayitNo: no, kanal: "UYAP" })).yanit.durum).toBe("yazildi");
    expect(belgeler(sheets)[0]).toMatchObject({ DURUM: "Gönderildi", KANAL: "UYAP" });
    expect((await o.komut("belgeSil", { komutId: "b4", kayitNolar: [no] })).yanit).toMatchObject({ durum: "reddedildi", kod: "gonderilmis_belge_silinmez" });
  });

  it("a draft row is deleted into the removal log; the row stays in the log", async () => {
    const { o, sheets } = await kur();
    await o.komut("belgeKaydet", { komutId: "b1", ad: "Ön not v1.pdf", driveId: "drv-2" });
    const no = String(belgeler(sheets)[0]?.["KCD NO"]);
    expect((await o.komut("belgeSil", { komutId: "b2", kayitNolar: [no] })).yanit.durum).toBe("yazildi");
    expect(JSON.stringify(sheets.hucreler(UYG, "SİLİNENLER"))).toContain(no);
  });
});

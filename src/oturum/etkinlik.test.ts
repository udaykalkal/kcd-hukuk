import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const satirlar = (g: string[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));

describe("the activity line", () => {
  it("every written command leaves one line: who, which device, which record, what happened", async () => {
    const { o, sheets } = await kur();
    await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0118", neden: "Sulh" });
    const e = satirlar(sheets.hucreler(UYG, "ETKİNLİK") as string[][]);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ "KCD NO": expect.stringMatching(/^H-0001-/), KİM: "AY", KAYIT: "D-0118", OLAY: "Dosya kapandı · D-0118 · Sulh" });
    expect(e[0]?.["TARİH-SAAT"]).toMatch(/^23\.11\.2026 \d\d:\d\d$/);
  });

  it("the next line takes the next number", async () => {
    const { o, sheets } = await kur();
    await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0118", neden: "Sulh" });
    await o.komut("dosyaYenidenAc", { komutId: "k2", dosya: "D-0118", neden: "Yeni haciz" });
    const e = satirlar(sheets.hucreler(UYG, "ETKİNLİK") as string[][]);
    expect(e.map((x) => String(x["KCD NO"]).slice(0, 6))).toEqual(["H-0001", "H-0002"]);
  });

  it("a refused command and a conflict leave no line", async () => {
    const { o, sheets } = await kur();
    await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0999", neden: "x" });
    const baslik = (sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? []).indexOf("KARŞI TARAF");
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, baslik + 1, "Elle");
    await o.komut("dosyaAlanDuzenle", { komutId: "k2", dosya: "D-0118", alan: "karsi", deger: "Yeni" });
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(1);
  });

  it("Geri al puts the cells back and keeps the line, which is history", async () => {
    const { o, sheets } = await kur();
    await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0118", neden: "Sulh" });
    await o.geriAl("k1");
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(2);
  });

  it("a tab that is not there or has lost its columns does not stop the command", async () => {
    const { o, sheets } = await kur();
    sheets.dosyaKur(UYG, "x", { ...Object.fromEntries(["SÜRELER", "TEBLİGAT"].map((a) => [a, sheets.hucreler(UYG, a)])), "ETKİNLİK": [["KCD NO"]] });
    await o.baglan();
    expect((await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0118", neden: "Sulh" })).yanit.durum).toBe("yazildi");
  });

  it("the line is written last: when the real change cannot be written, no line says it was", async () => {
    const { o, sheets } = await kur({}, (f) => ({ ...f, yaz: async (d, a, v) => (d === SAHTE_DOSYA.dosya ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v)) }));
    const y = await o.komut("dosyaKapat", { komutId: "k1", dosya: "D-0118", neden: "Sulh" });
    expect(y.yanit.durum).toBe("bekliyor");
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(1);
  });
});

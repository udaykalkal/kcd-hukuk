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

describe("the other kayıt commands through the session", () => {
  it("a yazışma reaches its tab with the next number, and leaves its activity line", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("yazismaKaydet", { komutId: "y1", m: "M-0007", dosya: "D-0118", konu: "Duruşma sonucu", kanal: "E-posta" });
    expect(y.yanit.durum).toBe("yazildi");
    const g = sheets.hucreler(UYG, "YAZIŞMALAR") as string[][];
    expect(satirlar(g)[0]).toMatchObject({ "MÜVEKKİL NO": "M-0007", "DOSYA NO": "D-0118", KONU: "Duruşma sonucu", YÖN: "Giden", KİM: "AY" });
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(2);
  });

  it("an error row carries a code and a place and has no activity line of its own", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("hataKaydet", { komutId: "h1", yer: "veri/yurutucu", kod: "dogrulanamadi", surum: "2.0.0" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(satirlar(sheets.hucreler(UYG, "HATALAR") as string[][])[0]).toMatchObject({ YER: "veri/yurutucu", HATA: "dogrulanamadi", SÜRÜM: "2.0.0" });
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(1);
  });

  it("a summary is written once per dosya and then changed in place", async () => {
    const { o, sheets } = await kur();
    await o.komut("ozetKaydet", { komutId: "z1", dosya: "D-0118", metin: "İlk özet" });
    await o.komut("ozetKaydet", { komutId: "z2", dosya: "D-0118", metin: "İkinci özet" });
    const e = satirlar(sheets.hucreler(UYG, "ÖZET") as string[][]);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ "KCD NO": "OZ-D-0118", ÖZET: "İkinci özet" });
  });
});

import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const sat = (g: string[][], ad: string, n: number) => g[n]?.[(g[0] ?? []).indexOf(ad)];

describe("süre and tebligat through the session", () => {
  it("a hand-set süre is written as a new row after the last one, and the dosya's SÜRELİ İŞ follows", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("sureBelirle", { komutId: "s1", kaynak: "elle", dosya: "D-0118", baslik: "Kesin süre", sonGun: "2026-12-17", neden: "Mahkeme ara kararı" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const g = sheets.hucreler(UYG, "SÜRELER") as string[][];
    expect(sat(g, "KCD NO", 1)).toMatch(/^E-0502-[a-z0-9]{2}$/);
    expect(sat(g, "DOSYA NO", 1)).toBe("D-0118");
    expect(sat(g, "SÜRE TÜRÜ", 1)).toBe("Kesin süre");
    expect(sat(g, "SON GÜN", 1)).toBe("2026-12-17");
    expect(sat(g, "DURUM", 1)).toBe("Onaylandı");
    expect(sat(g, "SÜRE KAYNAĞI", 1)).toBe("elle");
    const d = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR") as string[][];
    expect(String(sat(d, "SÜRELİ İŞ", 1))).toContain("Kesin süre");
  });

  it("a calculated süre must equal what the calculator says, or nothing is written", async () => {
    const { o, sheets } = await kur();
    const girdi = { komutId: "s2", kaynak: "uygulama", dosya: "D-0118", kuralId: "hmk_kesin", baslangic: "2026-12-03", n: 14, birim: "gun" as const, baslik: "Kesin süre: delil listesi" };
    const yanlis = await o.komut("sureBelirle", { ...girdi, sonGun: "2026-12-18" });
    expect(yanlis.yanit).toMatchObject({ durum: "reddedildi", kod: "sure_tarihi_uyusmuyor" });
    expect(sheets.hucreler(UYG, "SÜRELER")).toHaveLength(1);
  });

  it("a tebligat is not saved without 'Evraktan kontrol ettim'; with it the row and its süre come together", async () => {
    const { o, sheets } = await kur();
    const t = { komutId: "t1", dosya: "D-0118", tebligTarihi: "2026-12-03", konu: "Gerekçeli karar", kanal: "UETS" };
    expect((await o.komut("tebligatKaydet", { ...t, evrakKontrol: false })).yanit).toMatchObject({ kod: "evrak_kontrol_yok" });
    expect(sheets.hucreler(UYG, "TEBLİGAT")).toHaveLength(1);
    const y = await o.komut("tebligatKaydet", { ...t, komutId: "t2", evrakKontrol: true });
    expect(y.yanit.durum).toBe("yazildi");
    const g = sheets.hucreler(UYG, "TEBLİGAT") as string[][];
    expect(sat(g, "KCD NO", 1)).toMatch(/^T-0391-/);
    expect(sat(g, "DOSYA NO", 1)).toBe("D-0118");
    expect(sat(g, "DURUM", 1)).toBe("Bekliyor");
  });

  it("a süre can be completed and cancelled; a closed one cannot be changed again", async () => {
    const { o } = await kur();
    await o.komut("sureBelirle", { komutId: "s1", kaynak: "elle", dosya: "D-0118", baslik: "Kesin süre", sonGun: "2026-12-17", neden: "x" });
    const no = (o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "SURELER")?.okuma?.kayitlar[0]?.kayitNo ?? "") as string;
    expect((await o.komut("sureTamamla", { komutId: "s3", kayitNo: no })).yanit.durum).toBe("yazildi");
    expect((await o.komut("sureIptal", { komutId: "s4", kayitNo: no, neden: "yanlış" })).yanit).toMatchObject({ durum: "reddedildi" });
  });
});

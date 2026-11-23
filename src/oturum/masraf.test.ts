import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const MASRAF = SAHTE_DOSYA.masraf as string;
const satirlar = (g: string[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));
/** The ledger rows this test wrote: the fake office keeps one old line (X-0001-k7z) in front. */
const defter = (s: { hucreler(d: string, t: string): unknown }) => satirlar(s.hucreler(MASRAF, "MASRAF DEFTERİ") as string[][]).slice(1);

describe("masraf through the session", () => {
  it("an advance and an expense are written with the next numbers, and the activity line has no amount", async () => {
    const { o, sheets } = await kur();
    const a = await o.komut("masrafEkle", { komutId: "m1", muvekkil: "M-0007", tarih: "2026-11-18", nevi: "Avans", tutar: 300000, odeyen: "Müvekkil" });
    expect(a.yanit).toMatchObject({ durum: "yazildi" });
    const m = await o.komut("masrafEkle", { komutId: "m2", muvekkil: "M-0007", tarih: "2026-11-19", nevi: "Masraf", tutar: 45000, dosya: "D-0118", aciklama: "Tebligat gideri" });
    expect(m.yanit).toMatchObject({ durum: "yazildi" });
    const d = defter(sheets);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ NEVİ: "Avans", GELİR: "3.000,00", "MÜVEKKİL NO": "M-0007", MÜVEKKİL: "Kurgu Ltd" });
    expect(d[1]).toMatchObject({ NEVİ: "Masraf", GİDER: "450,00", "DOSYA NO": "D-0118", "AÇIKLAMA": "Tebligat gideri" });
    expect(String(d[0]?.["KCD NO"])).toMatch(/^X-0745-/);
    expect(String(d[1]?.["KCD NO"])).toMatch(/^X-0746-/);
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.uygulama as string, "ETKİNLİK"))).not.toMatch(/3\.000|450,00/);
  });

  it("a line can be corrected, removed, and brought back", async () => {
    const { o, sheets } = await kur();
    await o.komut("masrafEkle", { komutId: "m1", muvekkil: "M-0007", tarih: "2026-11-18", nevi: "Masraf", tutar: 150000, dosya: "D-0118" });
    const no = String(defter(sheets)[0]?.["KCD NO"]);
    expect((await o.komut("masrafDuzenle", { komutId: "m2", kayitNo: no, alanlar: { tutar: 175000 } })).yanit.durum).toBe("yazildi");
    expect(defter(sheets)[0]).toMatchObject({ GİDER: "1.750,00" });
    expect((await o.komut("masrafSil", { komutId: "m3", kayitNo: no, neden: "Yanlış müvekkil" })).yanit.durum).toBe("yazildi");
    expect(defter(sheets)[0]).toMatchObject({ DURUM: "Silindi" });
    expect((await o.komut("masrafSil", { komutId: "m4", kayitNo: no })).yanit).toMatchObject({ durum: "reddedildi", kod: "masraf_silinmis" });
    expect((await o.komut("masrafSilmeyiKaldir", { komutId: "m5", kayitNo: no })).yanit.durum).toBe("yazildi");
    expect(defter(sheets)[0]).toMatchObject({ DURUM: "" });
  });

  it("a refusal writes nothing", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("masrafEkle", { komutId: "m1", muvekkil: "M-0007", tarih: "2026-11-18", nevi: "Masraf", tutar: 0 });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "tutar_gecersiz" });
    expect(defter(sheets)).toHaveLength(0);
  });
});

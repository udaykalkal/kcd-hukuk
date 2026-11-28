import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const GELIR = SAHTE_DOSYA.gelir as string;
const satirlar = (g: string[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));
const tab = (s: { hucreler(d: string, t: string): unknown }, ad: string) => satirlar(s.hucreler(GELIR, ad) as string[][]);

describe("gelir through the session", () => {
  it("an agreement with instalments, then one instalment paid: ledger, instalment link and plan text", async () => {
    const { o, sheets } = await kur();
    const a = await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 3000000, tur: "dosya", taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }, { vade: "2027-02-01", tutar: 1000000 }] });
    expect(a.yanit).toMatchObject({ durum: "yazildi" });
    const an = tab(sheets, "KCD Anlaşmalar");
    expect(an).toHaveLength(1);
    expect(an[0]).toMatchObject({ "MÜVEKKİL NO": "M-0007", TUTAR: "30.000,00", DURUM: "Aktif", "ÖDEME PLANI": "3 taksit · 01.12.2026" });
    const ano = String(an[0]?.["KCD NO"]);
    expect(ano).toMatch(/^A-0001-/);
    expect(tab(sheets, "TAKSİTLER").map((r) => [r["ANLAŞMA NO"], r["TAKSİT NO"], r["DURUM"]])).toEqual([[ano, "1", "Bekliyor"], [ano, "2", "Bekliyor"], [ano, "3", "Bekliyor"]]);

    const t = await o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: "2026-11-20", net: 1000000, anlasma: ano, taksit: "1", yontem: "havale" });
    expect(t.yanit).toMatchObject({ durum: "yazildi" });
    expect(t.uyarilar.map((u) => u.kod)).not.toContain("izgara_elle"); // there is no month table any more
    const th = tab(sheets, "KCD Tahsilatlar");
    expect(th).toHaveLength(1);
    expect(th[0]).toMatchObject({ "MÜVEKKİL": "Kurgu Ltd", "NET (TL)": "10.000,00", "ÖDEME ŞEKLİ": "Havale / EFT", DURUM: "Geçerli", AY: "Kasım 2026", "ANLAŞMA NO": ano, "TAKSİT NO": "1" });
    const tno = String(th[0]?.["KCD NO"]);
    expect(tab(sheets, "TAKSİTLER")[0]).toMatchObject({ DURUM: "Ödendi", "TAHSİLAT NO": tno });
    // the activity line carries no amount
    const etk = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.uygulama as string, "ETKİNLİK"));
    expect(etk).not.toMatch(/10\.000|1000000/);
  });

  it("a payment deleted gives its instalment back; the row stays, marked Silindi", async () => {
    const { o, sheets } = await kur();
    await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 2000000, taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }] });
    const ano = String(tab(sheets, "KCD Anlaşmalar")[0]?.["KCD NO"]);
    await o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: "2026-11-20", net: 1000000, anlasma: ano, taksit: "1" });
    const tno = String(tab(sheets, "KCD Tahsilatlar")[0]?.["KCD NO"]);
    const s = await o.komut("tahsilatSil", { komutId: "t2", kayitNo: tno, neden: "Mükerrer kayıt" });
    expect(s.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, "KCD Tahsilatlar")[0]).toMatchObject({ DURUM: "Silindi" });
    expect(tab(sheets, "TAKSİTLER")[0]).toMatchObject({ DURUM: "Bekliyor", "TAHSİLAT NO": "" });
    // and the same payment can be entered again for that instalment
    expect((await o.komut("tahsilatKaydet", { komutId: "t3", muvekkil: "M-0007", tarih: "2026-11-21", net: 1000000, anlasma: ano, taksit: "1" })).yanit.durum).toBe("yazildi");
  });

  it("an instalment cannot be paid twice, and nothing is written the second time", async () => {
    const { o, sheets } = await kur();
    await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 1000000, taksitler: [{ vade: "2026-12-01", tutar: 1000000 }] });
    const ano = String(tab(sheets, "KCD Anlaşmalar")[0]?.["KCD NO"]);
    const g = { muvekkil: "M-0007", tarih: "2026-11-20", net: 1000000, anlasma: ano, taksit: "1" };
    expect((await o.komut("tahsilatKaydet", { komutId: "t1", ...g })).yanit.durum).toBe("yazildi");
    expect((await o.komut("tahsilatKaydet", { komutId: "t2", ...g })).yanit).toMatchObject({ durum: "reddedildi", kod: "taksit_odenmis" });
    expect(tab(sheets, "KCD Tahsilatlar")).toHaveLength(1);
  });

  it("a refusal says what is wrong in plain words and carries no amount", async () => {
    const { o } = await kur();
    const y = await o.komut("tahsilatKaydet", { komutId: "t1", muvekkil: "M-0007", tarih: "2026-11-20", net: 2500.5 });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "tutar_kurus_degil" });
    expect(JSON.stringify(y.yanit)).not.toMatch(/2500/);
  });

  it("an agreement deleted: the row stays, the unpaid instalments are copied out", async () => {
    const { o, sheets } = await kur();
    await o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 2000000, taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }] });
    const ano = String(tab(sheets, "KCD Anlaşmalar")[0]?.["KCD NO"]);
    expect((await o.komut("anlasmaSil", { komutId: "s1", kayitNo: ano, neden: "Yanlış müvekkil" })).yanit.durum).toBe("yazildi");
    expect(tab(sheets, "KCD Anlaşmalar")[0]).toMatchObject({ DURUM: "Silindi" });
    expect(tab(sheets, "TAKSİTLER")).toHaveLength(2);
    expect(tab(sheets, "SİLİNENLER").length).toBeGreaterThanOrEqual(2);
  });
});

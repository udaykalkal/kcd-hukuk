import { describe, expect, it } from "vitest";
import { emsalOku } from "../alan/hukuk/sorgular";
import { belgeGorunumu } from "./belgeVeri";
import { bugunVeriKur } from "./bugunVeri";
import { ofisFotografi } from "./ortak";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur, type Kurulum } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const magaza = (k: Kurulum) => {
  const m = k.o.al().magaza;
  if (!m) throw new Error("bağlı değil");
  return m;
};
const liste = (k: Kurulum) => belgeGorunumu(magaza(k), [], "AY")?.satirlar ?? [];
const adlar = (k: Kurulum) => liste(k).map((s) => s.ad);
const no = (k: Kurulum, ad: string) => liste(k).find((s) => s.ad === ad)?.kayitNo ?? "";
const sayi = (n: string) => Number(/^BK-(\d+)/.exec(n)?.[1] ?? 0);

async function ikiBelge() {
  const k = await kur();
  await k.o.komut("belgeKaydet", { komutId: "e1", dosya: "D-0118", ad: "Birinci v1.pdf", driveId: "drv-1" });
  await k.o.komut("belgeKaydet", { komutId: "e2", dosya: "D-0118", ad: "İkinci v1.pdf", driveId: "drv-2" });
  return k;
}

/** A removed record's row stays in its tab (the removal log only copies it): nothing may show or plan on it again. */
describe("a removed record is gone from the program", () => {
  it("a removed document leaves the list", async () => {
    const k = await ikiBelge();
    expect((await k.o.komut("belgeSil", { komutId: "s1", kayitNolar: [no(k, "İkinci v1.pdf")] })).yanit.durum).toBe("yazildi");
    expect(adlar(k)).toEqual(["Birinci v1.pdf"]);
  });

  it("its number is never issued again, and the same Drive file can be recorded again", async () => {
    const k = await ikiBelge();
    const eski = no(k, "İkinci v1.pdf");
    await k.o.komut("belgeSil", { komutId: "s1", kayitNolar: [eski] });
    expect((await k.o.komut("belgeKaydet", { komutId: "e3", ad: "Yeniden v1.pdf", driveId: "drv-2" })).yanit.durum).toBe("yazildi");
    expect(sayi(no(k, "Yeniden v1.pdf"))).toBeGreaterThan(sayi(eski));
    expect(adlar(k)).toContain("Yeniden v1.pdf");
  });

  it("a removed document can no longer be marked sent", async () => {
    const k = await ikiBelge();
    const eski = no(k, "İkinci v1.pdf");
    await k.o.komut("belgeSil", { komutId: "s1", kayitNolar: [eski] });
    expect((await k.o.komut("belgeGonderildi", { komutId: "g1", kayitNo: eski, kanal: "UYAP" })).yanit).toMatchObject({ durum: "reddedildi", kod: "kayit_yok" });
  });

  it("“Geri al” brings the document back, and it can be removed again", async () => {
    const k = await ikiBelge();
    const eski = no(k, "İkinci v1.pdf");
    const sil = await k.o.komut("belgeSil", { komutId: "s1", kayitNolar: [eski] });
    expect(sil.geriAlinabilir).toBe(true);
    expect((await k.o.geriAl("s1")).durum).toBe("yazildi");
    expect(adlar(k)).toContain("İkinci v1.pdf");
    expect(JSON.stringify(k.sheets.hucreler(UYG, "SİLİNENLER"))).toContain("Geri getirildi");
    await k.o.komut("belgeSil", { komutId: "s2", kayitNolar: [eski] });
    expect(adlar(k)).toEqual(["Birinci v1.pdf"]);
  });

  it("a removed precedent leaves the Emsal list and can be added again", async () => {
    const k = await kur();
    const ekle = (komutId: string) => k.o.komut("emsalEkle", { komutId, dosya: "D-0118", kunye: "Yargıtay 9. HD 2024/1 E. 2024/2 K." });
    await ekle("m1");
    const satirlar = () => {
      const o = emsalOku(ofisFotografi(magaza(k))?.emsaller);
      return o.durum === "okundu" ? o.satirlar : [];
    };
    const eski = satirlar()[0]?.kayitNo ?? "";
    expect((await k.o.komut("emsalCikar", { komutId: "m2", emsal: eski })).yanit.durum).toBe("yazildi");
    expect(satirlar()).toEqual([]);
    expect((await ekle("m3")).yanit.durum).toBe("yazildi");
    expect(satirlar()).toHaveLength(1);
    expect(satirlar()[0]?.kayitNo).not.toBe(eski);
  });

  it("a removed task leaves Bugün", async () => {
    const k = await kur();
    await k.o.komut("gorevEkle", { komutId: "t1", is: "Silinecek iş", dosya: "D-0118" });
    const isler = () => bugunVeriKur(magaza(k), { kim: "AY", bekleyen: [], pasifler: [] }).gorevler;
    const eski = isler().find((g) => g.is === "Silinecek iş")?.kayitNo ?? "";
    expect(eski).not.toBe("");
    expect((await k.o.komut("gorevSil", { komutId: "t2", gorev: eski, neden: "yanlış girildi" })).yanit.durum).toBe("yazildi");
    expect(isler().map((g) => g.is)).not.toContain("Silinecek iş");
  });
});

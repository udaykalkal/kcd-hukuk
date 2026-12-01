import { describe, expect, it } from "vitest";
import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "./listeler";
import { tabloOku } from "./oku";

describe("tabloOku", () => {
  it("reads a row by heading and skips a blank row", () => {
    const baslik = ["NOT", "MÜVEKKİL", "KCD NO", "DURUM"];
    const s = tabloOku(baslik, [["", "Ada", "D-0001", "Derdest"], ["", "—", "", ""]], DAVA_ALAN);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.deger.satirlar).toEqual([{ kayit: "D-0001", muvekkil: "Ada", durum: "Derdest" }]);
    expect(s.deger.eksik).toEqual(["karsi", "merci", "esas", "sorumlu", "sonraki", "sureli", "konu", "asama", "buro", "not", "teminat", "teminatTur", "drive", "acilis", "bagli", "onceki", "davaTuru", "muvekkilNo", "yer", "kapanis", "guncelleme", "kaynak", "etiket", "karsiVekil", "catisma", "kapanisNedeni", "bildirim", "davaDegeri", "baglantiliIcraDosyasi", "sifat"]);
    expect(s.deger.bilinmeyen).toEqual([0]);
  });

  it("reads a column the spec names for this tab", () => {
    const baslik = ["KCD NO", "DAVA YERİ", "KAPANIŞ TARİHİ", "SON GÜNCELLEME", "KAYNAK"];
    const s = tabloOku(baslik, [["D-0001", "İstanbul", "2026-01-02", "damga", "uygulama"]], DAVA_ALAN);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.deger.satirlar[0]).toMatchObject({
      kayit: "D-0001",
      yer: "İstanbul",
      kapanis: "2026-01-02",
      guncelleme: "damga",
      kaynak: "uygulama",
    });
  });

  it("reads the common case columns the spec names", () => {
    const baslik = ["KCD NO", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR", "DAVA DEĞERİ"];
    const s = tabloOku(baslik, [["D-0001", "acil", "vekil", "temiz", "Sulh", "2026-01-02", "100"]], DAVA_ALAN);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.deger.satirlar[0]).toMatchObject({
      kayit: "D-0001",
      etiket: "acil",
      karsiVekil: "vekil",
      catisma: "temiz",
      kapanisNedeni: "Sulh",
      bildirim: "2026-01-02",
      davaDegeri: "100",
    });
    const icra = tabloOku(["KCD NO", "ALACAK TUTARI"], [["D-0002", "50"]], ICRA_ALAN);
    expect(icra.ok && icra.deger.satirlar[0]).toMatchObject({ kayit: "D-0002", alacak: "50" });
    const muvekkil = tabloOku(["KCD NO", "PASİF NEDENİ"], [["M-0001", "bitti"]], MUVEKKIL_ALAN);
    expect(muvekkil.ok && muvekkil.deger.satirlar[0]).toMatchObject({ kayit: "M-0001", pasifNedeni: "bitti" });
  });

  it("reads the five common headings on every case tab", () => {
    const baslik = ["KCD NO", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR"];
    const satir = ["D-0001", "a", "b", "c", "d", "e"];
    for (const alan of [DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN, ARABULUCULUK_ALAN]) {
      const s = tabloOku(baslik, [satir], alan);
      expect(s.ok).toBe(true);
      if (!s.ok) return;
      expect(s.deger.satirlar[0]).toMatchObject({
        kayit: "D-0001",
        etiket: "a",
        karsiVekil: "b",
        catisma: "c",
        kapanisNedeni: "d",
        bildirim: "e",
      });
    }
  });
});

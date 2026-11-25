import { describe, expect, it } from "vitest";
import { birlestirildiMi, pasifMi } from "../../sema/durumlar";
import { benzerMuvekkil } from "../dosya/arama";
import { baglam } from "../dosya/sahteDepo";
import { muvekkilSatirlari } from "../dosya/sorgular";
import { MUVEKKIL_DURUMLARI } from "../yazim/tarama";
import { muvekkilAktifYap, muvekkilEkle } from "./komut";

const M = (kayit: string, ad: string, durum: string) => ({ kayit, ad, tur: "Tüzel kişi", durum, buro: "KCD", sorumlu: "AY" });

describe("DURUM Birleştirildi", () => {
  it("is recognised however it is cased or dotted, and counts as out of every list like a pasif one", () => {
    for (const d of ["Birleştirildi", "BİRLEŞTİRİLDİ", " birleştirildi ", "Birlestirildi"]) expect(birlestirildiMi(d)).toBe(true);
    for (const d of ["Aktif", "Pasif", "", "Birleştirilecek"]) expect(birlestirildiMi(d)).toBe(false);
    expect(pasifMi("Birleştirildi")).toBe(true);
    expect(pasifMi("Aktif")).toBe(false);
  });

  it("is a value of the status list the writing rules know", () => {
    expect(MUVEKKIL_DURUMLARI).toContain("Birleştirildi");
  });

  it("the one list of müvekkil (the lists and pickers read it) leaves a merged record out", () => {
    const grid = [["KCD NO", "AD / UNVAN", "DURUM"], ["M-0001", "Kalan", "Aktif"], ["M-0002", "Giden", "Birleştirildi"], ["M-0003", "Pasif Biri", "Pasif"]];
    expect(muvekkilSatirlari(grid).map((s) => s.kayit)).toEqual(["M-0001", "M-0003"]);
  });

  it("a merged record cannot be made active again (undo the merge instead)", () => {
    const ctx = baglam({ muvekkil: [M("M-0001", "Kalan", "Aktif"), M("M-0002", "Giden", "Birleştirildi")] });
    expect(muvekkilAktifYap(ctx, { komutId: "k", m: "M-0002" })).toMatchObject({ durum: "reddedildi", kod: "birlestirildi_aktif_olmaz" });
  });

  it("the new-client duplicate check does not trip over a merged record that holds the same name", () => {
    const ctx = baglam({ muvekkil: [M("M-0001", "Kalan", "Aktif"), M("M-0002", "Eski Ad A.Ş.", "Birleştirildi")] });
    expect(benzerMuvekkil(ctx.depo, { ad: "Eski Ad A.Ş." })).toEqual([]);
    expect(muvekkilEkle(ctx, { komutId: "k", ad: "Eski Ad A.Ş." }).durum).toBe("plan");
  });
});

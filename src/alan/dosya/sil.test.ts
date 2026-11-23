import { describe, expect, it } from "vitest";
import type { KomutSonuc } from "../ortak";
import { dosyaSil, kayitGeriGetir, muvekkilSil } from "./sil";
import { SABIT, SEKME, baglam, eklenen, hucreler, type Satir } from "./sahteDepo";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });

/** D-0133 has nothing pointing at it; M-0007's cells count it. */
const D0133: Satir = { kayit: "D-0133", buro: "KCD", durum: "Derdest", acilis: "01.06.2026", merci: "İst. 1. Asliye", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" };
const sayili = (): Parameters<typeof baglam>[0] => ({
  dava: [...SABIT.dava, D0133],
  muvekkil: [{ ...(SABIT.muvekkil[0] ?? {}), derdest: "3", toplam: "4" }, ...SABIT.muvekkil.slice(1)],
});

describe("dosyaSil", () => {
  it("copies the row to SİLİNENLER with the reason and puts the client's counts right", () => {
    const r = plan(dosyaSil(baglam(sayili()), { komutId: "k", kayitNo: "D-0133", neden: "Yanlış açıldı", onayKelimesi: "SİL" }));
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler", neden: "Yanlış açıldı", ref: { sekmeId: SEKME.dava, kayitNo: "D-0133" } });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["3", "2"], toplam: ["4", "3"] });
  });

  it.each([
    ["a hearing still points at it", { kayitNo: "D-0118", neden: "x", onayKelimesi: "SİL" }, { kod: "bagimli_var", p: { sayi: "1", turler: "durusmalar" } }],
    ["the word is typed in small letters", { kayitNo: "D-0133", neden: "x", onayKelimesi: "sil" }, { kod: "onay_kelimesi" }],
    ["no reason", { kayitNo: "D-0133", neden: " ", onayKelimesi: "SİL" }, { kod: "zorunlu_alan", alanlar: ["neden"] }],
    ["an unknown dosya", { kayitNo: "D-0999", neden: "x", onayKelimesi: "SİL" }, { kod: "kayit_yok" }],
  ])("refuses when %s", (_ad, g, beklenen) => {
    const s = kod(dosyaSil(baglam(sayili()), { komutId: "k", ...g }));
    expect(s).toMatchObject(beklenen);
  });

  it("another dosya that links to it (BAĞLI DAVA) is a dependent too", () => {
    const dava = [...SABIT.dava, D0133, { kayit: "D-0134", buro: "KCD", durum: "Derdest", muvekkilNo: "M-0007", onceki: "D-0133" }];
    expect(kod(dosyaSil(baglam({ ...sayili(), dava }), { komutId: "k", kayitNo: "D-0133", neden: "x", onayKelimesi: "SİL" }))).toMatchObject({ kod: "bagimli_var", p: { sayi: "1", turler: "davalar" } });
  });
});

describe("muvekkilSil", () => {
  it("removes a client nothing points at", () => {
    const r = plan(muvekkilSil(baglam(), { komutId: "k", kayitNo: "M-0009", neden: "Yanlış girildi", onayKelimesi: "SİL" }));
    expect(r.plan.adimlar).toHaveLength(1);
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", neden: "Yanlış girildi", ref: { sekmeId: SEKME.muvekkil, kayitNo: "M-0009" } });
  });

  it("refuses a client that has dosyalar, saying how many rows and where", () => {
    expect(kod(muvekkilSil(baglam(), { komutId: "k", kayitNo: "M-0007", neden: "x", onayKelimesi: "SİL" }))).toMatchObject({ kod: "bagimli_var", p: { sayi: "3", turler: "davalar, icra" } });
  });

  it("a note or a tahsilat of another tab counts as a dependent", () => {
    const digerReferanslar = [{ sekme: "notlar", dosya: "fUyg", sekmeId: 9, kayitNo: "N-0003-k2", alan: "kayit", numaralar: ["M-0009"], ham: "M-0009", etiket: null }];
    expect(kod(muvekkilSil(baglam({ digerReferanslar }), { komutId: "k", kayitNo: "M-0009", neden: "x", onayKelimesi: "SİL" }))).toMatchObject({ kod: "bagimli_var", p: { sayi: "1", turler: "notlar" } });
  });
});

describe("kayitGeriGetir", () => {
  const pasifDosya = { tur: "dosya" as const, kayitNo: "D-0133", dosya: "fDosya", sekmeId: SEKME.dava, degerler: { kayit: "D-0133", durum: "Derdest", merci: "İst. 1. Asliye", muvekkilNo: "M-0007", muvekkil: "Kurgu Ltd" } };

  it("writes a vanished dosya back with the cells as they were read, and counts it for its client", () => {
    const r = plan(kayitGeriGetir(baglam({ pasif: [pasifDosya] }), { komutId: "k", tur: "dosya", kayitNo: "D-0133" }));
    expect(eklenen(r.plan, SEKME.dava)).toEqual({ kayitNo: "D-0133", degerler: pasifDosya.degerler });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "3"], toplam: ["3", "4"] });
  });

  it("a vanished client comes back with its counts worked out from the rows", () => {
    const pasifM = { tur: "muvekkil" as const, kayitNo: "M-0011", dosya: "fMuv", sekmeId: SEKME.muvekkil, degerler: { kayit: "M-0011", ad: "Ayşe Kaya", durum: "Aktif" } };
    const r = plan(kayitGeriGetir(baglam({ pasif: [pasifM] }), { komutId: "k", tur: "muvekkil", kayitNo: "M-0011" }));
    expect(eklenen(r.plan, SEKME.muvekkil)?.degerler).toEqual({ kayit: "M-0011", ad: "Ayşe Kaya", durum: "Aktif", derdest: "0", toplam: "0" });
  });

  it.each([
    ["a live record that never vanished", { tur: "dosya" as const, kayitNo: "D-0118" }, "pasif_degil"],
    ["an unknown number", { tur: "dosya" as const, kayitNo: "D-0999" }, "kayit_yok"],
  ])("refuses %s", (_ad, g, beklenen) => {
    expect(kod(kayitGeriGetir(baglam(), { komutId: "k", ...g })).kod).toBe(beklenen);
  });

  it("refuses when a live row now carries the number", () => {
    const p = { ...pasifDosya, kayitNo: "D-0118" };
    expect(kod(kayitGeriGetir(baglam({ pasif: [p] }), { komutId: "k", tur: "dosya", kayitNo: "D-0118" })).kod).toBe("numara_dolu");
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { HesapEkrani } from "./HesapEkrani";
import { yenilemeNotu } from "./yenilemeNotu";

/**
 * Denetim (03.12.2026), slice `hesap`: findings that live in the Hesapla screen's state or in a screen helper. Written to FAIL on
 * `main`. The office tables are written inline (made-up figures; none is a tariff) so the file imports nothing from `alan/`
 * beyond the table list.
 */
beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});

type Satir = { a: string; b: number };
const TL = (n: number): number => Math.round(n * 100);
const gv = (yil: string): Satir[] =>
  Object.entries({ "1. dilim üst sınırı": TL(158_000), "2. dilim üst sınırı": TL(330_000), "3. dilim üst sınırı": TL(800_000), "4. dilim üst sınırı": TL(4_300_000), "1. dilim oranı": 15_000, "2. dilim oranı": 20_000, "3. dilim oranı": 27_000, "4. dilim oranı": 35_000, "5. dilim oranı": 40_000 }).map(([a, b]) => ({ a: `${yil} · ${a}`, b }));
const sgk = (yil: string, tavan: number): Satir[] =>
  Object.entries({ "İşçi SGK payı": 14_000, "İşsizlik sigortası işçi payı": 1_000, "Damga vergisi oranı": 759, "SGK aylık prim tavanı": TL(tavan) }).map(([a, b]) => ({ a: `${yil} · ${a}`, b }));
/** The tables a payroll reads: two SGK years with different ceilings (195.000 for 2026, 250.000 for 2027). */
const BORDRO_TABLOLARI: Record<string, Satir[]> = {
  "gelir-vergisi": [...gv("2026"), ...gv("2027")],
  "sgk-parametreleri": [...sgk("2026", 195_000), ...sgk("2027", 250_000)],
  "asgari-ucret": [{ a: "2026-01-01 – 2026-12-31", b: TL(28_075.5) }, { a: "2027-01-01 – 2027-12-31", b: TL(40_000) }],
};
const ICRA_TABLOLARI: Record<string, Satir[]> = {
  "yasal-faiz": [{ a: "2022-01-01", b: 9_000 }, { a: "2023-06-01", b: 24_000 }, { a: "2026-07-31", b: 24_000 }],
  "icra-harclari": [{ a: "Tahsil harcı · haciz öncesi", b: 4_550 }, { a: "Tahsil harcı · haciz sonrası", b: 9_100 }, { a: "Tahsil harcı · satış sonrası", b: 11_380 }, { a: "İcra takibi başvurma harcı", b: TL(732) }, { a: "İcra takibi peşin harcı oranı", b: 500 }],
};

/** The made-up office with the given office tables written the way the office keeps them (`resmiTablo.<ad>`). */
function ofis(tablolar: Record<string, Satir[]>): SahteOturum {
  const t = sahteOturum();
  let satir = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").length;
  for (const [ad, satirlar] of Object.entries(tablolar)) {
    satir++;
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 1, `resmiTablo.${ad}`);
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 2, JSON.stringify({ v: 1, satirlar, elle: { kim: "AY", z: "2026-11-01" }, gecmis: [] }));
  }
  return t;
}
async function baglan(t: SahteOturum): Promise<SahteOturum> {
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum, id: string, simdi = "2027-03-10T09:00:00Z") =>
  render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={id} onTablolar={() => undefined} simdi={new Date(simdi)} onGeri={() => undefined} /></OturumSaglayici>);

describe("R-33 (screen): the three-quarter box on the icra cover", () => {
  it("R-33: ticking 'Tarifeye göre hesapla' shows the help-date field and the three-quarter box", async () => {
    const t = await baglan(ofis(ICRA_TABLOLARI));
    ac(t, "icra-dosya");
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    fireEvent.click(within(sayfa).getByRole("switch", { name: /tarifeye göre hesapla/i }));
    expect(await within(sayfa).findByLabelText("Hukuki yardımın tamamlandığı gün")).toBeTruthy();
    expect(within(sayfa).queryByRole("switch", { name: "Borç ödeme süresinde ödendi" })).not.toBeNull();
  });
});

describe("R-32 (screen): the caption beside an empty payroll field and the figure the net uses", () => {
  it("R-32: Bordro yılı 2026 calculated on a 2027 day: the SGK ceiling printed beside the field is the one in the ledger's step", async () => {
    const t = await baglan(ofis(BORDRO_TABLOLARI));
    ac(t, "bruttennete");
    const sayfa = await screen.findByRole("region", { name: "Brütten nete bordro" });
    fireEvent.change(within(sayfa).getByLabelText("Aylık brüt ücret"), { target: { value: "50.000,00" } });
    fireEvent.change(within(sayfa).getByLabelText("Bordro yılı"), { target: { value: "2026" } });
    const defter = await screen.findByRole("region", { name: "Sonuç" });
    // the ledger's first step ("SGK işçi payı …; aylık prim tavanı", rule "5510 m.81, 4447 m.51") carries the ceiling it applied as its amount
    const adim = /aylık prim tavanı5510 m\.81, 4447 m\.51(\d{1,3}(?:\.\d{3})*,\d{2}) TL/.exec(defter.textContent ?? "")?.[1] ?? "";
    expect(adim).not.toBe("");
    // the caption of the table-fed field "SGK aylık prim tavanı" (an output beside an empty field)
    const alan = within(sayfa).getByLabelText("SGK aylık prim tavanı").closest(".fk-s") ?? sayfa;
    const baslik = alan.querySelector("output")?.textContent ?? "";
    expect(baslik).toContain(adim);
  });
});

describe("R-35: a saved payroll keeps the year the lawyer typed", () => {
  it("R-35: the copied/saved paragraph of a payroll names 'Bordro yılı'", async () => {
    const t = await baglan(ofis(BORDRO_TABLOLARI));
    const yaz = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: yaz }, configurable: true });
    ac(t, "bruttennete");
    const sayfa = await screen.findByRole("region", { name: "Brütten nete bordro" });
    fireEvent.change(within(sayfa).getByLabelText("Aylık brüt ücret"), { target: { value: "50.000,00" } });
    fireEvent.change(within(sayfa).getByLabelText("Bordro yılı"), { target: { value: "2026" } });
    await screen.findByRole("region", { name: "Sonuç" });
    fireEvent.click(screen.getByRole("button", { name: "Paragraf olarak kopyala" }));
    await waitFor(() => expect(yaz).toHaveBeenCalled());
    const metin = String((yaz.mock.calls[0] as unknown[])[0]);
    expect(metin).toMatch(/Bordro yılı = 2026/);
  });
});

describe("R-14: scenario B changes the evidence printed for scenario A", () => {
  it("R-14: a value taken from the file in A keeps its 'Kaynak' line when B edits the same field", async () => {
    const t = ofis(ICRA_TABLOLARI);
    const d = SAHTE_DOSYA.dosya ?? "";
    ["KCD NO", "MÜVEKKİL", "TAKİP TARİHİ", "ALACAK TUTARI", "KARŞI TARAF"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 1, i + 1, b));
    ["İ-0901", "Kurgu Ltd", "12.11.2026", "120.000,00 TL", "Ece İnşaat"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 2, i + 1, b));
    await baglan(t);
    const yaz = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: yaz }, configurable: true });
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("120.000,00"));
    // control: before B exists, A's paragraph carries the file source
    fireEvent.click(screen.getByRole("button", { name: "Paragraf olarak kopyala" }));
    await waitFor(() => expect(yaz).toHaveBeenCalledTimes(1));
    expect(String((yaz.mock.calls[0] as unknown[])[0])).toContain("Kaynak · Dosya İ-0901 · Alacak tutarı");
    // start scenario B from A, change the file-sourced amount in B only
    fireEvent.click(within(sayfa).getByRole("button", { name: "Diğer işlemler" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "İki senaryoyu karşılaştır" }));
    fireEvent.change(within(sayfa).getByLabelText("Asıl alacak"), { target: { value: "90.000,00" } });
    // back to A, copy A
    fireEvent.click(within(sayfa).getByRole("button", { name: "A senaryosu" }));
    expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("120.000,00");
    fireEvent.click(screen.getByRole("button", { name: "Paragraf olarak kopyala" }));
    await waitFor(() => expect(yaz).toHaveBeenCalledTimes(2));
    const metin = String((yaz.mock.calls[1] as unknown[])[0]);
    expect(metin).toContain("120.000,00");
    expect(metin).toContain("Kaynak · Dosya İ-0901 · Alacak tutarı");
  });
});

describe("R-12: a first-half row hides the July reminder", () => {
  const tablo = (ad: string, o: Partial<TabloGorunumu> = {}): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((x) => x.ad === ad)!, durum: "Kayıtlı", satirlar: [], elle: null, gecmis: [], bozuk: false, ...o });
  const ilkYari = (ad: string) => tablo(ad, { satirlar: [{ a: "2026-01-01 – 2026-06-30", goster: "x", b: "1" }], gecmis: [{ z: "05.01.2026 10:00", kim: "AY", ne: "x" }] });
  it("R-12: only a 2026-01-01 – 2026-06-30 minimum-wage row: on 16 July 2026 the July value is reported missing", () => {
    expect(yenilemeNotu(ilkYari("asgari-ucret"), "2026-07-16")).toBe("Temmuz 2026 değeri henüz girilmedi");
  });
  it("R-12: the same for the kıdem ceiling", () => {
    expect(yenilemeNotu(ilkYari("kidem-tavani"), "2026-07-16")).toBe("Temmuz 2026 değeri henüz girilmedi");
  });
  it("R-12: the July line shows from 15 July, not before (30 June, 1 July, 14 July: none; 15 July: shown)", () => {
    for (const g of ["2026-06-30", "2026-07-01", "2026-07-14"]) expect(yenilemeNotu(ilkYari("asgari-ucret"), g), g).toBe("");
    expect(yenilemeNotu(ilkYari("asgari-ucret"), "2026-07-15")).toBe("Temmuz 2026 değeri henüz girilmedi");
  });
  it("R-12 (control, passes): a second-half period row silences the reminder", () => {
    const t = tablo("asgari-ucret", { satirlar: [{ a: "2026-01-01 – 2026-06-30", goster: "x", b: "1" }, { a: "2026-07-01 – 2026-12-31", goster: "x", b: "2" }], gecmis: [{ z: "05.07.2026 10:00", kim: "AY", ne: "x" }] });
    expect(yenilemeNotu(t, "2026-07-16")).toBe("");
  });
});

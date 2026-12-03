// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#hukuk";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );

async function satir(t: SahteOturum, tablo: string, a: string, b: string) {
  const y = await t.oturum.komut("resmiTabloSatirEkle", { komutId: `${tablo}-${a}`, tablo, a, b });
  expect(y.yanit).toMatchObject({ durum: "yazildi" });
}

describe("Hukuk › Hesapla › Usul ve genel, İcra ve iflas", () => {
  it("every calculator is a row of its field of law with the office-confirmation capsule", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    const usul = await screen.findByRole("rowgroup", { name: "Usul ve genel" });
    for (const ad of ["Faiz", "Harçlar", "Gider avansı", "Vekâlet ücreti", "Karşı vekâlet ücreti", "Tanık ücreti", "Damga vergisi", "Kamu alacağında gecikme zammı"]) {
      expect(within(usul).getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    const icra = screen.getByRole("rowgroup", { name: "İcra ve iflas" });
    for (const ad of ["İcra dosya hesabı", "İcra vekâlet ücreti", "Tahsil harcı", "Nafaka ve kira takibi", "İhale teminatı ve bedeli", "Sıra cetveli"]) {
      expect(within(icra).getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    // 2.21: with every calculator waiting the lines carry no pill; the tool line says how many wait
    expect(within(icra).queryAllByText("Ofis onayı bekliyor")).toHaveLength(0);
    expect(screen.getByText(/^\d+ hesap ofis onayı bekliyor$/)).toBeTruthy();
  });

  it("a table the office has not entered is named in plain words, with the link to the tables", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Harçlar/ }));
    fireEvent.change(screen.getByLabelText("Dava ya da hüküm değeri"), { target: { value: "100.000" } });
    expect(await screen.findByText(/Harçlar tarifesi.*girilmedi · yönetici girer/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Resmî tablolar/ }));
    expect(screen.getByRole("tab", { name: /^Resmî tablolar/, selected: true })).toBeTruthy();
  });

  it("with its table entered, the damga vergisi is worked line by line with the rule, and the empty case waits quietly", async () => {
    const t = await hazir();
    await satir(t, "damga-vergisi", "Sözleşme oranı", "0,948");
    await satir(t, "damga-vergisi", "Sözleşme azami tutarı", "100.000,00");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Damga vergisi/ }));
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(within(sonuc).getByText("Girdileri tamamlayın")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tutar"), { target: { value: "1.000.000" } });
    await waitFor(() => expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("9.480,00 TL"));
    expect(within(sonuc).getAllByRole("row").length).toBeGreaterThan(1);
    expect(within(sonuc).getAllByText(/Damga Vergisi Kanunu/)[0]).toBeTruthy();
    expect(screen.getByRole("button", { name: "Paragraf olarak kopyala" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dosyaya kaydet" })).toBeTruthy();
  });

  it("a list in a form: part payments are added row by row and change the result", async () => {
    const t = await hazir();
    await satir(t, "yasal-faiz", "01.01.2026", "24");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Faiz/ }));
    fireEvent.change(screen.getByLabelText("Anapara"), { target: { value: "100.000" } });
    fireEvent.change(screen.getByLabelText("Faiz başlangıcı"), { target: { value: "01.01.2026" } });
    fireEvent.change(screen.getByLabelText("Hesap günü"), { target: { value: "01.07.2026" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    await waitFor(() => expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("111.901,37 TL")); // 100.000 × %24 × 181 / 365
    // no payments typed: the result is there, and the card can be printed
    expect(screen.getByRole("button", { name: "Yazdır" })).toBeTruthy();
    const once = within(sonuc).getAllByRole("row").length;
    fireEvent.change(screen.getByLabelText("Ara ödemeler 1. kalem Tarih"), { target: { value: "01.03.2026" } });
    fireEvent.change(screen.getByLabelText("Ara ödemeler 1. kalem Tutar"), { target: { value: "20.000" } });
    await waitFor(() => expect(within(sonuc).getAllByRole("row").length).toBeGreaterThan(once));
    fireEvent.click(screen.getByRole("button", { name: "Ödeme ekle" }));
    expect(screen.getByLabelText("Ara ödemeler 2. kalem Tarih")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Çıkar" })[1] as HTMLElement);
    expect(screen.queryByLabelText("Ara ödemeler 2. kalem Tarih")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    expect(await screen.findByRole("rowgroup", { name: "İcra ve iflas" })).toBeTruthy();
  });
});

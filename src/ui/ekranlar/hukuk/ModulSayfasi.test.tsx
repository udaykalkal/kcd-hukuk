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
    const usul = await screen.findByRole("region", { name: "Usul ve genel" });
    for (const ad of ["Faiz", "Harçlar", "Gider avansı", "Vekâlet ücreti", "Karşı vekâlet ücreti", "Tanık ücreti", "Damga vergisi", "Kamu alacağında gecikme zammı"]) {
      expect(within(usul).getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    const icra = screen.getByRole("region", { name: "İcra ve iflas" });
    for (const ad of ["İcra dosya hesabı", "İcra vekâlet ücreti", "Tahsil ve cezaevi harcı", "Nafaka ve kira takibi", "İhale teminatı ve bedeli", "Sıra cetveli"]) {
      expect(within(icra).getByRole("button", { name: new RegExp(`^${ad}`) })).toBeTruthy();
    }
    expect(within(icra).getAllByText("Ofis onayı bekliyor").length).toBe(6);
  });

  it("a table the office has not entered is named in plain words, with the link to the tables", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Harçlar/ }));
    fireEvent.change(screen.getByLabelText("Dava ya da hüküm değeri"), { target: { value: "100.000" } });
    const uyari = await screen.findByText(/Harçlar tarifesi 2026 girilmedi · yönetici girer/);
    fireEvent.click(within(uyari.closest("p") as HTMLElement).getByRole("button", { name: /Resmî tablolar/ }));
    expect(screen.getByRole("tab", { name: "Resmî tablolar", selected: true })).toBeTruthy();
  });

  it("with its table entered, the damga vergisi is worked line by line with the rule, and the empty case waits quietly", async () => {
    const t = await hazir();
    await satir(t, "damga-vergisi", "Sözleşme oranı", "0,948");
    await satir(t, "damga-vergisi", "Sözleşme azami tutarı", "100.000,00");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Damga vergisi/ }));
    const sonuc = (await screen.findByText("Sonuç")).closest(".lk") as HTMLElement;
    expect(within(sonuc).getByText(/Soldaki bilgileri doldurun/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tutar"), { target: { value: "1.000.000" } });
    await waitFor(() => expect(sonuc.querySelector(".hk-buyuk")?.textContent).toBe("9.480,00 TL"));
    expect(sonuc.querySelectorAll("ol li").length).toBeGreaterThan(1);
    expect(within(sonuc).getByText(/Damga Vergisi Kanunu/)).toBeTruthy();
    expect(within(sonuc).getByRole("button", { name: "Paragraf olarak kopyala" })).toBeTruthy();
    expect(within(sonuc).getByRole("button", { name: "Dosyaya kaydet" })).toBeTruthy();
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
    const sonuc = (await screen.findByText("Sonuç")).closest(".lk") as HTMLElement;
    await waitFor(() => expect(sonuc.querySelector(".hk-buyuk")?.textContent).toBe("111.901,37 TL")); // 100.000 × %24 × 181 / 365
    // no payments typed: the result is there, and the card can be printed
    expect(within(sonuc).getByRole("button", { name: "Yazdır" })).toBeTruthy();
    const once = sonuc.querySelectorAll("ol li").length;
    fireEvent.change(screen.getByLabelText("Ara ödemeler 1. kalem Tarih"), { target: { value: "01.03.2026" } });
    fireEvent.change(screen.getByLabelText("Ara ödemeler 1. kalem Tutar"), { target: { value: "20.000" } });
    await waitFor(() => expect(sonuc.querySelectorAll("ol li").length).toBeGreaterThan(once));
    fireEvent.click(screen.getByRole("button", { name: "Ödeme ekle" }));
    expect(screen.getByLabelText("Ara ödemeler 2. kalem Tarih")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Çıkar" })[1] as HTMLElement);
    expect(screen.queryByLabelText("Ara ödemeler 2. kalem Tarih")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    expect(await screen.findByRole("region", { name: "İcra ve iflas" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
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

const ac = () =>
  render(
    <OturumSaglayici oturum={sahteOturum().oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );

async function hesapla(ad: RegExp) {
  ac();
  fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
  fireEvent.click(await screen.findByRole("button", { name: ad }));
}

describe("Hukuk › Hesapla › iş hukuku ve ceza", () => {
  it("the index lists the calculators by field of law as rows", async () => {
    ac();
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    const is = await screen.findByRole("rowgroup", { name: "İş hukuku" });
    expect(within(is).getByRole("button", { name: /Kıdem tazminatı/ })).toBeTruthy();
    expect(within(is).getByRole("button", { name: /Brütten nete bordro/ })).toBeTruthy();
    const ceza = screen.getByRole("rowgroup", { name: "Ceza" });
    expect(within(ceza).getByRole("button", { name: /Cezanın belirlenmesi/ })).toBeTruthy();
    expect(within(ceza).getByRole("button", { name: /Ön ödeme/ })).toBeTruthy();
  });

  it("a calculator without tables works line by line and carries the office-approval mark", async () => {
    await hesapla(/^Fazla mesai/);
    expect(screen.getByText("Ofis onayı bekliyor")).toBeTruthy();
    expect(screen.getByText("Girdileri tamamlayın")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Aylık brüt ücret"), { target: { value: "30000" } });
    fireEvent.change(screen.getByLabelText("Haftalık fazla çalışma (saat)"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Hafta sayısı"), { target: { value: "52" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("104.000,00 TL");
    expect(within(sonuc).getAllByRole("row").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole("button", { name: "Paragraf olarak kopyala" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yazdır" })).toBeTruthy();
    expect(within(sonuc).getAllByText(/4857 m\.41/)[0]).toBeTruthy();
  });

  it("a missing table is named in plain words with a link to the tables, and nothing is guessed", async () => {
    await hesapla(/^Ayrımcılık tazminatı/);
    fireEvent.change(screen.getByLabelText("Aylık ücret"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("Tazminat (ay)"), { target: { value: "3" } });
    expect(await screen.findByText(/Damga vergisi oranı.* girilmedi · yönetici girer/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Resmî tablolar/ }));
    expect(screen.getByRole("tab", { name: /^Resmî tablolar/, selected: true })).toBeTruthy();
  });

  it("severance: a termination day with no ceiling row names that day, not the current year", async () => {
    await hesapla(/^Kıdem tazminatı/);
    fireEvent.change(screen.getByLabelText("İşten çıkış tarihi"), { target: { value: "10.03.2027" } });
    // the field itself says the table has no figure; it never names the current year for a day the form gave
    expect((await screen.findAllByText("Tabloda yok")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/2026 girilmedi/)).toBeNull();
  });

  it("a typed table value gives the result; a sentence from the law is shown with its article", async () => {
    await hesapla(/^Ayrımcılık tazminatı/);
    fireEvent.change(screen.getByLabelText("Aylık ücret"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("Tazminat (ay)"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Bu hesapta farklı değer kullan" })); // asked for, not standing
    fireEvent.change(screen.getByLabelText("Damga vergisi oranı (%)"), { target: { value: "0,759" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("59.544,60 TL");
    expect(within(sonuc).getAllByText(/4857 m\.5\/6/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Tazminat (ay)"), { target: { value: "5" } });
    expect(await screen.findByText(/en çok dört aylık ücret/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    expect(await screen.findByRole("rowgroup", { name: "İş hukuku" })).toBeTruthy();
  });

  it("ceza: the order of TCK 61 is worked from the words the lawyer types", async () => {
    await hesapla(/^Cezanın belirlenmesi/);
    fireEvent.change(screen.getByLabelText("Takdir edilen temel ceza"), { target: { value: "3 yıl 6 ay" } });
    fireEvent.change(screen.getByLabelText("Artırım oranı"), { target: { value: "1/2" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("5 yıl 3 ay hapis");
    expect(sonuc.querySelector(".hc-toplam")?.textContent).toContain("5 yıl 3 ay hapis");
    fireEvent.change(screen.getByLabelText("Artırım oranı"), { target: { value: "yarım" } });
    expect(await screen.findByText("Artırım oranı okunamadı.")).toBeTruthy();
  });

  it("aile: a calculator of another field opens, is marked, and gives the working line by line", async () => {
    await hesapla(/^Katılma alacağı/);
    expect(screen.getByText("Ofis onayı bekliyor")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Davacı eş: edinilmiş mallar toplamı"), { target: { value: "800000" } });
    fireEvent.change(screen.getByLabelText("Davalı eş: edinilmiş mallar toplamı"), { target: { value: "2000000" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("600.000,00 TL davacı lehine");
    expect(within(sonuc).getAllByText(/TMK m\.236/).length).toBeGreaterThan(0);
  });

  it("kira: the rate table that is not entered is named, and a typed value gives the result", async () => {
    await hesapla(/^Kira artışı/);
    fireEvent.change(screen.getByLabelText("Mevcut aylık kira"), { target: { value: "10000" } });
    expect((await screen.findAllByText("Tabloda yok")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Bu hesapta farklı değer kullan" }));
    fireEvent.change(screen.getByLabelText("TÜFE on iki aylık ortalama değişimi (%)"), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText("Yenileme tarihi (yeni kira yılının başı)"), { target: { value: "01.03.2026" } });
    const sonuc = (await screen.findByRole("region", { name: "Sonuç" })) as HTMLElement;
    expect(sonuc.querySelector(".hc-buyuk")?.textContent).toBe("14.000,00 TL");
  });
});

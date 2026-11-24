// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { DosyaSayfa } from "./Dosya";
import { SureBlok } from "./SureBlok";

/** H6 in docs/spec/sure.md: 5 July 2026, safe day 17 July, readings 20 July and 7 September. */
const SAAT = new Date("2026-11-01T07:00:00.000Z");
const YAZMA = /revizyon kontrolünü kanıtlayana kadar/;

function ofis(sureli: string, sureler?: string[][]): OfisIzgara {
  const okuma: OfisIzgara & { sureler?: string[][] } = {
    davalar: [["KCD NO", "DAVA KONUSU", "SÜRELİ İŞ", "DURUM"], ["D-0118", "İstinaf süresi", sureli, "Açık"]],
    icra: [],
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: [],
    durusmalar: [],
  };
  if (sureler) okuma.sureler = sureler;
  return okuma;
}

const ACIK = [
  ["KAYIT NO", "DOSYA NO", "SÜRE TÜRÜ", "SON GÜN", "GÜVENLİ SON GÜN", "DURUM"],
  ["E-0700", "D-0118", "İstinaf", "2026-11-16", "2026-11-16", "Onaylandı"],
  ["E-0701", "D-0118", "Cevap", "2026-12-01", "2026-12-01", "Yapıldı"],
  ["E-0702", "D-0199", "İtiraz", "2026-11-10", "2026-11-10", "Onaylandı"],
];

afterEach(() => cleanup());

describe("süre block on the case page", () => {
  it("says the süre list was not read when the cache has no süre tab", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <DosyaSayfa no="D-0118" okuma={ofis("")} simdi={SAAT} giris="sor" />
      </OturumSaglayici>,
    );
    const blok = screen.getByRole("region", { name: "Süre" });
    expect(within(blok).getByText("Süre listesi okunmadı.")).toBeTruthy();
    expect(within(blok).queryByText("E-0700")).toBeNull();
    expect(within(blok).queryByText("İstinaf")).toBeNull();
    // the calculator is folded on the dosya page; opened, its Kaydet stays off without a connection
    expect(within(blok).queryByLabelText("Kural")).toBeNull();
    fireEvent.click(within(blok).getByRole("button", { name: "Süre ekle" }));
    expect(screen.getByRole("button", { name: "Kaydet" }).hasAttribute("disabled")).toBe(true);
  });

  it("shows only the open süre rows of this case", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={ACIK} simdi={SAAT} />
      </OturumSaglayici>,
    );
    expect(screen.getByText("İstinaf")).toBeTruthy();
    expect(screen.getByText("16.11.2026")).toBeTruthy();
    expect(screen.queryByText("Cevap")).toBeNull();
    expect(screen.queryByText("İtiraz")).toBeNull();
    expect(screen.queryByText("E-0702")).toBeNull();
  });

  it("calculates the 5 July readings and does not write the sentence", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));

    expect(screen.getByText("05.07.2026")).toBeTruthy();
    expect(screen.getByText("HMK istinaf")).toBeTruthy();
    expect(screen.getByText("17.07.2026")).toBeTruthy();
    expect(screen.getByText("20.07.2026")).toBeTruthy();
    expect(screen.getByText("07.09.2026")).toBeTruthy();
    expect(screen.getByText("07.09.2026 HMK istinaf")).toBeTruthy();
    expect(screen.getByText(/Yazılmadı/)).toBeTruthy();

    for (const ad of ["Kaydet"]) {
      const dugme = screen.getByRole("button", { name: ad });
      expect(dugme.hasAttribute("disabled")).toBe(true);
      expect(dugme.getAttribute("title") ?? "").toMatch(YAZMA);
    }
    expect(screen.getByRole("heading", { name: "Süre" }).parentElement?.textContent ?? "").toMatch(YAZMA);
    expect(screen.queryByText(/yazıldı/i)).toBeNull();
  });

  it("leaves the office sentence and still refuses to save after a second calculation", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="Elle yazılan not" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    expect(screen.getByText("Elle yazılan not")).toBeTruthy();
    expect(screen.getByText(/olduğu gibi bırakıldı/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getByText("17.07.2026")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getByText("16.11.2026")).toBeTruthy();
    expect(screen.queryByText("17.07.2026")).toBeNull();
    expect(screen.getByText("Elle yazılan not")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kaydet" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(screen.queryByText(/yazıldı/i)).toBeNull();
  });

  it("stays Kaydedilmedi after a recalculation and does not render Kaydedildi", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    const durum = () => screen.getByRole("status").textContent;
    expect(durum()).toBe("Kaydedilmedi. Yazma kapalı.");
    for (const ad of ["Kaydet"]) {
      expect(screen.getByRole("button", { name: ad }).hasAttribute("disabled")).toBe(true);
    }
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getByText(/Yazılmadı/)).toBeTruthy();
    expect(durum()).toBe("Kaydedilmedi. Yazma kapalı.");
    expect((document.body.textContent ?? "").includes("Kaydedildi.")).toBe(false);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { HesapEkrani } from "./HesapEkrani";

/** The Asistan on a calculator page (owner, 05.12.2026): nothing before something is typed, the program's figures never change, an estimate says it is none. */
beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});

const YANIT = "Adım 2 yeniden bakılmalı.";

async function ac(id: string, model = true) {
  const sample = vi.fn(async (_istem: string) => ({ text: YANIT, model: "sahte-model" }));
  const t = sahteOturum(model ? { model: { sample } } : {});
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={id} onTablolar={() => undefined} simdi={new Date("2026-11-23T07:00:00Z")} onGeri={() => undefined} /></OturumSaglayici>);
  return sample;
}

const yaz = (etiket: string, deger: string) => fireEvent.change(screen.getByLabelText(etiket), { target: { value: deger } });
const dugme = (ad: RegExp) => screen.queryByRole("button", { name: ad });
function fazlaMesai() {
  yaz("Aylık brüt ücret", "100.000,00");
  yaz("Haftalık fazla çalışma (saat)", "6");
  yaz("Hafta sayısı", "3");
}

describe("the Asistan on a calculator", () => {
  it("offers nothing on a blank form", async () => {
    await ac("fazlamesai");
    expect(dugme(/Asistanla/)).toBeNull();
  });

  it("offers nothing where no model is set up", async () => {
    await ac("fazlamesai", false);
    fazlaMesai();
    await screen.findByRole("region", { name: "Sonuç" });
    expect(dugme(/Asistanla/)).toBeNull();
  });

  it("checks a result on request: the typed values and the steps go, the answer stands apart and the figure stays", async () => {
    const sample = await ac("fazlamesai");
    fazlaMesai();
    const buyuk = () => document.querySelector(".hk-sonuc .hc-buyuk")?.textContent ?? "";
    await waitFor(() => expect(buyuk()).not.toBe(""));
    const once = buyuk();
    expect(sample).not.toHaveBeenCalled();
    fireEvent.click(dugme(/^Asistanla doğrula$/)!);
    const yanit = await screen.findByRole("region", { name: "Asistanın incelemesi" });
    expect(yanit.textContent).toContain(YANIT);
    expect(yanit.textContent).toContain("Programın rakamları değişmez");
    const istem = String(sample.mock.calls[0]![0]);
    expect(istem).toContain(once);
    expect(istem).toContain("Haftalık fazla çalışma (saat)");
    expect(buyuk()).toBe(once);
    expect(dugme(/^Asistanla doğrula$/)).toBeNull();
  });

  it("says when the answer is about earlier values, and offers a new check", async () => {
    await ac("fazlamesai");
    fazlaMesai();
    fireEvent.click(await screen.findByRole("button", { name: "Asistanla doğrula" }));
    await screen.findByRole("region", { name: "Asistanın incelemesi" });
    expect(screen.queryByText(/önceki değerlere göredir/)).toBeNull();
    yaz("Hafta sayısı", "4");
    expect(screen.getByText(/önceki değerlere göredir/)).toBeTruthy();
    expect(dugme(/^Asistanla doğrula$/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("region", { name: "Asistanın incelemesi" })).getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("region", { name: "Asistanın incelemesi" })).toBeNull();
  });

  it("where an official table is missing it offers an estimate, plainly not a result, that nothing saves", async () => {
    const sample = await ac("ayrimcilik");
    expect(dugme(/Asistanla/)).toBeNull();
    yaz("Aylık ücret", "20000");
    yaz("Tazminat (ay)", "3");
    await screen.findByText(/Damga vergisi oranı.* girilmedi/);
    expect(dugme(/^Asistanla doğrula$/)).toBeNull();
    fireEvent.click(dugme(/^Asistanla tahmin et$/)!);
    const yanit = await screen.findByRole("region", { name: "Asistanın tahmini" });
    expect(yanit.textContent).toContain("Resmî sonuç değildir");
    expect(String(sample.mock.calls[0]![0])).toContain("girilmedi");
    expect(dugme(/Dosyaya kaydet|Hesap raporu/)).toBeNull();
  });
});

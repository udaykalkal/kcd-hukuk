// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  location.hash = "";
});

/** An enforcement file with a takip date and a claim, added to the made-up office before it is read. */
async function hazir(masraf: [string, string, string][] = []): Promise<SahteOturum> {
  const t = sahteOturum();
  const d = SAHTE_DOSYA.dosya ?? "";
  ["KCD NO", "MÜVEKKİL", "TAKİP TARİHİ", "ALACAK TUTARI", "KARŞI TARAF"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 1, i + 1, b));
  ["İ-0901", "Kurgu Ltd", "12.11.2026", "120.000,00 TL", "Ece İnşaat"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 2, i + 1, b));
  if (masraf.length) masrafYaz(t, masraf);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
/** Two expense rows of the file (money out) written under the made-up office's own header, so the file offers them. */
function masrafYaz(t: SahteOturum, satirlar: [tarih: string, nevi: string, gider: string][]): void {
  const d = SAHTE_DOSYA.masraf ?? "";
  const baslik = (t.sheets.hucreler(d, "MASRAF DEFTERİ") as string[][])[0] ?? [];
  const sutun = (ad: string) => baslik.findIndex((b) => b.trim() === ad) + 1;
  const son = (t.sheets.hucreler(d, "MASRAF DEFTERİ") as string[][]).length;
  satirlar.forEach(([tarih, nevi, gider], i) => {
    t.sheets.elleYaz(d, "MASRAF DEFTERİ", son + 1 + i, sutun("KCD NO"), `X-09${i}0-k7z`);
    t.sheets.elleYaz(d, "MASRAF DEFTERİ", son + 1 + i, sutun("TARİH"), tarih);
    t.sheets.elleYaz(d, "MASRAF DEFTERİ", son + 1 + i, sutun("DOSYA NO"), "İ-0901");
    t.sheets.elleYaz(d, "MASRAF DEFTERİ", son + 1 + i, sutun("NEVİ"), nevi);
    t.sheets.elleYaz(d, "MASRAF DEFTERİ", son + 1 + i, sutun("GİDER"), gider);
  });
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);

describe("16-U-13: a calculator opened from a dosya", () => {
  it("the address opens the named calculator; the dates and amounts the file knows arrive filled and labelled 'Kaynak · Dosya …'", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("120.000,00"));
    expect((within(sayfa).getByLabelText("Takip günü") as HTMLInputElement).value).toMatch(/12\.11\.2026|2026-11-12/);
    expect(within(sayfa).getByText("Dosya İ-0901 · Alacak tutarı")).toBeTruthy();
    expect(within(sayfa).getByText("Dosya İ-0901 · Takip tarihi")).toBeTruthy();
    // 2.21: a small "Dosyadan" tag stands beside the label of each field the file filled, and not beside the others
    expect(within(sayfa).getAllByText("Dosyadan")).toHaveLength(within(sayfa).getAllByText(/^Dosya İ-0901 · /).length);
    // what the lawyer chooses alone stays empty
    expect((within(sayfa).getByLabelText("Hesap günü") as HTMLInputElement).value).toBe("");
  });

  it("Dosyayı değiştir opens the file picker over the same page: what was typed stays, the file line changes", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("120.000,00"));
    fireEvent.change(within(sayfa).getByLabelText("İcra masrafları"), { target: { value: "500" } });
    fireEvent.click(within(sayfa).getByRole("button", { name: "Dosyayı değiştir" }));
    const p = await screen.findByRole("dialog", { name: "Dosyayı değiştir" });
    expect(within(p).getByRole("combobox")).toBeTruthy();
    fireEvent.click(within(p).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog", { name: "Dosyayı değiştir" })).toBeNull();
    expect((within(sayfa).getByLabelText("İcra masrafları") as HTMLInputElement).value).toContain("500");
    expect(location.hash).toContain("dosya=");
  });

  it("the way back is ONE link in the header, named for the file; the list's own back button is not there beside it", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    expect(within(sayfa).getByRole("link", { name: /İ-0901/ }).getAttribute("href")).toBe("#dosyalar?k=%C4%B0-0901");
    expect(within(sayfa).queryByRole("button", { name: "← Hesaplamalar" })).toBeNull();
  });

  it("the file's expense rows are ONE quiet line; opened, they are ticked and written to the field only on a press", async () => {
    const t = await hazir([["02.11.2026", "Tebligat gideri", "150,00"], ["05.11.2026", "Haciz masrafı", "300,50"]]);
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    const satir = await within(sayfa).findByRole("button", { name: /Dosyadan \d+ bilgi daha · Göster/ });
    expect((within(sayfa).getByLabelText("İcra masrafları") as HTMLInputElement).value).toBe("");
    fireEvent.click(satir);
    expect(within(sayfa).getByText("Dosya İ-0901 · Masraf defteri · icra ve tebligat giderleri")).toBeTruthy();
    fireEvent.click(within(sayfa).getByRole("checkbox", { name: /02\.11\.2026 · Tebligat gideri · 150,00 TL/ }));
    fireEvent.click(within(sayfa).getByRole("checkbox", { name: /05\.11\.2026 · Haciz masrafı · 300,50 TL/ }));
    expect((within(sayfa).getByLabelText("İcra masrafları") as HTMLInputElement).value).toBe("");
    fireEvent.click(within(sayfa).getByRole("button", { name: "İcra masrafları alanına yaz" }));
    expect((within(sayfa).getByLabelText("İcra masrafları") as HTMLInputElement).value).toBe("450,50");
    expect(within(sayfa).getByText("Dosya İ-0901 · Masraf defteri · icra ve tebligat giderleri · 2 kayıt")).toBeTruthy();
  });

  it("editing a filled field drops its source label (the figure is no longer the file's)", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect(within(sayfa).getByText("Dosya İ-0901 · Alacak tutarı")).toBeTruthy());
    fireEvent.change(within(sayfa).getByLabelText("Asıl alacak"), { target: { value: "99.000,00" } });
    expect(within(sayfa).queryByText("Dosya İ-0901 · Alacak tutarı")).toBeNull();
    expect(within(sayfa).getByText("Dosya İ-0901 · Takip tarihi")).toBeTruthy();
  });

  it("without a dosya in the address the calculator opens empty, as before", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("");
    expect(within(sayfa).queryByText(/^Dosya İ-/)).toBeNull();
  });
});

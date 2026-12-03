// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#mali";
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
/** The page has no add button of its own (19-UB-13): the shell's Yeni, the kind's tile, then the müvekkil is chosen ("Neyle ilgili?"). */
async function yeniForm(kalem: string, ad: string): Promise<HTMLElement> {
  fireEvent.click((await screen.findAllByRole("button", { name: "Yeni" }))[0] as HTMLElement);
  fireEvent.click(await screen.findByRole("menuitem", { name: kalem }));
  const pen = await screen.findByRole("dialog", { name: "Yeni" });
  // the shell starts on the kind the tab is about (Gelir: Tahsilat, Masraf: Masraf, Anlaşmalar: Anlaşma); otherwise the lawyer presses the tile
  if (!within(pen).queryByRole("form", { name: ad })) {
    const degistir = within(pen).queryByRole("button", { name: "Türü değiştir" });
    if (degistir) fireEvent.click(degistir);
    fireEvent.click(within(pen).getByRole("button", { name: kalem }));
  }
  const kutu = within(pen).getByRole("combobox", { name: "Neyle ilgili?" });
  fireEvent.change(kutu, { target: { value: "M-0001" } });
  fireEvent.click(within(await within(pen).findByRole("listbox")).getAllByRole("option")[0] as HTMLElement);
  return within(pen).getByRole("form", { name: ad });
}
const gelirSatirlari = (t: SahteOturum, sekme: string) => t.sheets.hucreler(SAHTE_DOSYA.gelir ?? "", sekme) as string[][];

describe("Mali", () => {
  it("not connected: the page says so, has no add button of its own, and nothing is invented", () => {
    ac(sahteOturum());
    expect(screen.queryByRole("button", { name: /(Tahsilat|Masraf|Anlaşma) ekle/ })).toBeNull();
    expect(screen.getByText("Önce büro kayıtlarına bağlanın.")).toBeTruthy();
  });

  it("19-SB-03: one add button per page: none of the three tabs has its own, the shell's Yeni is the one", async () => {
    const t = await hazir();
    ac(t);
    for (const sekme of ["Gelir", "Masraf", "Anlaşmalar"]) {
      fireEvent.click(await screen.findByRole("tab", { name: sekme }));
      expect(screen.queryByRole("button", { name: /(Tahsilat|Masraf|Anlaşma) ekle/ })).toBeNull();
    }
    expect(document.querySelector(".page.mali button[aria-label='Yeni']")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Yeni" }).length).toBeGreaterThan(0);
  });

  it("a payment typed as the lawyer reads it is written as kuruş and shows in the ledger", async () => {
    const t = await hazir();
    ac(t);
    const f = await yeniForm("Tahsilat", "Tahsilat ekle");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "12.500,50" } });
    fireEvent.click(within(f).getByRole("button", { name: "Tahsilatı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "KCD Tahsilatlar")).toHaveLength(2));
    expect(gelirSatirlari(t, "KCD Tahsilatlar")[1]?.join("|")).toContain("12.500,50");
    expect((await screen.findAllByText("12.500,50 TL")).length).toBeGreaterThan(0);
  });

  it("an amount that is not one stays in the form with the words, and nothing is written", async () => {
    const t = await hazir();
    ac(t);
    const f = await yeniForm("Tahsilat", "Tahsilat ekle");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "abc" } });
    fireEvent.click(within(f).getByRole("button", { name: "Tahsilatı kaydet" }));
    expect(await within(f).findByRole("alert")).toBeTruthy();
    expect(gelirSatirlari(t, "KCD Tahsilatlar")).toHaveLength(1);
  });

  it("an agreement is split into monthly instalments, and an instalment is marked paid from its row", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Anlaşmalar" }));
    const f = await yeniForm("Anlaşma", "Anlaşma ekle");
    fireEvent.change(within(f).getByLabelText("Toplam tutar (TL)"), { target: { value: "3.000,00" } });
    fireEvent.change(within(f).getByLabelText("Taksit sayısı"), { target: { value: "3" } });
    fireEvent.click(within(f).getByRole("button", { name: "Anlaşmayı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "TAKSİTLER")).toHaveLength(4));
    t.ileri(120_000); // the request budget of the fake clock is full again
    const odendi = await screen.findAllByRole("button", { name: "Ödendi" });
    expect(odendi).toHaveLength(3);
    fireEvent.click(odendi[0] as HTMLElement);
    const th = await screen.findByRole("dialog", { name: "Tahsilat ekle" });
    expect((within(th).getByLabelText("Tutar (TL)") as HTMLInputElement).value).toBe("1.000,00");
    fireEvent.click(within(th).getByRole("button", { name: "Tahsilatı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "KCD Tahsilatlar")).toHaveLength(2));
    await waitFor(() => expect(gelirSatirlari(t, "TAKSİTLER")[1]?.join("|")).toContain("Ödendi"));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Ödendi" })).toHaveLength(2));
  });

  it("Anlaşmalar has a search, four views with counts and a totals strip (2.16)", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Anlaşmalar" }));
    const f = await yeniForm("Anlaşma", "Anlaşma ekle");
    fireEvent.change(within(f).getByLabelText("Toplam tutar (TL)"), { target: { value: "3.000,00" } });
    fireEvent.change(within(f).getByLabelText("Taksit sayısı"), { target: { value: "3" } });
    fireEvent.click(within(f).getByRole("button", { name: "Anlaşmayı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "TAKSİTLER")).toHaveLength(4));
    const grup = await screen.findByRole("group", { name: "Anlaşma görünümü" });
    expect(within(grup).getAllByRole("button").map((b) => b.textContent)).toEqual(["Tümü 1", "Gecikmiş 0", "Açık 1", "Biten 0"]);
    expect(document.body.textContent).toMatch(/1 anlaşma · Anlaşılan 3\.000,00 TL · Ödenen 0,00 TL · Kalan 3\.000,00 TL/);
    fireEvent.click(within(grup).getByRole("button", { name: /^Biten/ }));
    expect(screen.getByText("Bu aramayla ve görünümle anlaşma yok.")).toBeTruthy();
    fireEvent.click(within(grup).getByRole("button", { name: /^Tümü/ }));
    fireEvent.change(screen.getByLabelText("Anlaşmalarda ara"), { target: { value: "yokboyle" } });
    expect(screen.getByText("Bu aramayla ve görünümle anlaşma yok.")).toBeTruthy();
  });

  it("masraf: an expense is written to the ledger and the balances add up", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Masraf" }));
    const f = await yeniForm("Masraf", "Masraf ekle");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "450,00" } });
    fireEvent.click(within(f).getByRole("button", { name: "Masrafı kaydet" }));
    await waitFor(() => expect(t.sheets.hucreler(SAHTE_DOSYA.masraf ?? "", "MASRAF DEFTERİ")).toHaveLength(3));
    expect((await screen.findAllByText("450,00 TL")).length).toBeGreaterThan(0);
  });

  it("U26: a ledger row is removed only from its ⋯ menu, the Durum column and the privacy sentence's text are not in the way", async () => {
    const t = await hazir();
    ac(t);
    const f = await yeniForm("Tahsilat", "Tahsilat ekle");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "12.500,50" } });
    fireEvent.click(within(f).getByRole("button", { name: "Tahsilatı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "KCD Tahsilatlar")).toHaveLength(2));
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    await screen.findAllByRole("button", { name: /tahsilatı işlemleri$/ });
    expect(screen.queryByRole("button", { name: "Sil" })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Durum" })).toBeNull();
    expect(screen.queryByText("Tutarlar bu ekranda kalır, modele gitmez.")).toBeNull();
    // 19-F2 (point 9): no lone lock icon; the sentence is the period select's hover text
    expect(screen.queryByRole("img", { name: "Tutarlar bu ekranda kalır, modele gitmez." })).toBeNull();
    expect(screen.getAllByTitle("Tutarlar bu ekranda kalır, modele gitmez.").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /tahsilatı işlemleri$/ })[0] as HTMLElement);
    expect(await screen.findByRole("menuitem", { name: "Sil…" })).toBeTruthy();
  });

  it("19-SB-06: removing a payment ends in a red button that names the thing (\"Tahsilatı sil\"), not a plain \"Sil\"", async () => {
    const t = await hazir();
    ac(t);
    const f = await yeniForm("Tahsilat", "Tahsilat ekle");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "12.500,50" } });
    fireEvent.click(within(f).getByRole("button", { name: "Tahsilatı kaydet" }));
    await waitFor(() => expect(gelirSatirlari(t, "KCD Tahsilatlar")).toHaveLength(2));
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    fireEvent.click((await screen.findAllByRole("button", { name: /tahsilatı işlemleri$/ }))[0] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sil…" }));
    const p = await screen.findByRole("dialog", { name: "Tahsilatı sil" });
    expect(within(p).queryByRole("button", { name: "Sil" })).toBeNull();
    expect(within(p).getByRole("button", { name: "Tahsilatı sil" }).className).toContain("danger");
  });
});

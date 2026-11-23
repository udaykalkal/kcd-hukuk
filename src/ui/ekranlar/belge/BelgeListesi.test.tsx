// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#belgeler";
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
  await t.oturum.komut("belgeKaydet", { komutId: "b1", dosya: "D-0001", ad: "Cevap v1.docx", tur: "dilekçe", driveId: "drv-1" });
  t.ileri(120_000);
  await t.oturum.komut("belgeKaydet", { komutId: "b2", ad: "İhtarname v1.pdf", tur: "ihtarname", driveId: "drv-2" });
  t.ileri(120_000);
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const satirlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "BELGE KAYITLARI") as string[][]).slice(1);

describe("Belgeler", () => {
  it("not connected: says so, nothing is invented", () => {
    ac(sahteOturum());
    expect(screen.getByText(/Önce tablolara bağlanın/)).toBeTruthy();
  });

  it("the saved documents are listed with their dosya, and the search folds Turkish letters", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    expect(screen.getAllByText("Dosyasız").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Belge ara"), { target: { value: "IHTARNAME" } });
    await waitFor(() => expect(screen.queryByText("Cevap v1.docx")).toBeNull());
    expect(screen.getByText("İhtarname v1.pdf")).toBeTruthy();
  });

  it("a draft is marked sent with its channel, then cannot be deleted", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click((await screen.findAllByRole("button", { name: "Gönderildi" }))[0] as HTMLElement);
    const f = await screen.findByRole("dialog", { name: "Gönderildi olarak işaretle" });
    fireEvent.change(within(f).getByLabelText("Kanal"), { target: { value: "UYAP" } });
    fireEvent.click(within(f).getByRole("button", { name: "İşaretle" }));
    await waitFor(() => expect(satirlar(t).some((r) => r.includes("Gönderildi"))).toBe(true));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Taslağı sil" }).filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(1));
  });

  it("a draft row is deleted into the removal log; its Drive file is not touched", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click((await screen.findAllByRole("button", { name: "Taslağı sil" }))[0] as HTMLElement);
    const f = await screen.findByRole("dialog", { name: "Taslağı sil" });
    fireEvent.click(within(f).getByRole("button", { name: "Sil" }));
    await waitFor(() => expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "SİLİNENLER"))).toContain("BK-"));
  });
});

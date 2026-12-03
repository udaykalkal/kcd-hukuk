// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { dosyaEtkinAnahtar, dosyaMesajiEkle, dosyaSohbetiOku, sohbetDeposu } from "../belge/sohbetDurum";
import { YeniKonusmaDugmesi } from "./YeniKonusmaDugmesi";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");
type Model = { sample: (istem: string) => Promise<{ text: string; model: string }> };

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); location.hash = ""; });
afterEach(cleanup);

async function kur(model: Model) {
  const t = sahteOturum({ kimlik: "ayse@example.test", model });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  location.hash = "#asistan";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
}
async function sor(soru: string) {
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: soru } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
}
const hizli: Model = { sample: async (i) => ({ text: `Cevap: ${i.slice(0, 20)}`, model: "sahte" }) };

describe("2.22.1: conversation controls of the Asistan page", () => {
  it("the start screen has no header controls; once a conversation is open the header shows '‹ Asistan' and 'Yeni konuşma'", async () => {
    await kur(hizli);
    expect(screen.queryByRole("button", { name: "‹ Asistan" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yeni konuşma" })).toBeNull();
    await sor("Birinci soru");
    expect(await screen.findByRole("button", { name: "‹ Asistan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeni konuşma" })).toBeTruthy();
  });

  it("'‹ Asistan' returns to the start screen; the conversation is kept and listed under 'Son konuşmalar', and reopens", async () => {
    await kur(hizli);
    await sor("Birinci soru");
    await screen.findByText(/Cevap:/);
    fireEvent.click(screen.getByRole("button", { name: "‹ Asistan" }));
    expect(screen.queryByText(/Cevap:/)).toBeNull();
    const son = await screen.findByRole("region", { name: "Son konuşmalar" });
    fireEvent.click(within(son).getByRole("button", { name: /Birinci soru/ }));
    expect(await screen.findByText(/Cevap:/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "‹ Asistan" })).toBeTruthy();
  });

  it("'Yeni konuşma' starts an empty conversation at once and keeps the old one in the list", async () => {
    await kur(hizli);
    await sor("Birinci soru");
    await screen.findByText(/Cevap:/);
    fireEvent.click(screen.getByRole("button", { name: "Yeni konuşma" }));
    expect(screen.queryByText(/Cevap:/)).toBeNull();
    // still inside a conversation (header and the box), nothing to start over from
    expect(screen.getByRole("button", { name: "‹ Asistan" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Yeni konuşma" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "‹ Asistan" }));
    const son = await screen.findByRole("region", { name: "Son konuşmalar" });
    expect(within(son).getAllByRole("button", { name: /Birinci soru/ })).toHaveLength(1);
  });

  it("a conversation still running when the lawyer goes back keeps running, is listed first, and its answer lands in it", async () => {
    let bitir: (() => void) | undefined;
    await kur({ sample: (i) => new Promise((coz) => { if (i.includes("Uzun")) bitir = () => coz({ text: "Geç gelen cevap", model: "sahte" }); else coz({ text: "Hızlı cevap", model: "sahte" }); }) });
    await sor("Uzun soru");
    await screen.findByRole("button", { name: "Durdur" });
    fireEvent.click(screen.getByRole("button", { name: "‹ Asistan" }));
    // the box is free for another question while the first one runs
    await sor("Kısa soru");
    await screen.findByText("Hızlı cevap");
    fireEvent.click(screen.getByRole("button", { name: "‹ Asistan" }));
    const son = await screen.findByRole("region", { name: "Son konuşmalar" });
    const satirlar = within(within(son).getByRole("list")).getAllByRole("button"); // the rows (2.22.3: "Tümünü sil" sits in the heading)
    expect(satirlar[0]?.textContent).toContain("Uzun soru");
    expect(satirlar[0]?.textContent).toContain("Sürüyor");
    await act(async () => { bitir?.(); });
    fireEvent.click(within(await screen.findByRole("region", { name: "Son konuşmalar" })).getByRole("button", { name: /Uzun soru/ }));
    expect(await screen.findByText("Geç gelen cevap")).toBeTruthy();
  });
});

describe("2.22.1: the file panel's 'Yeni konuşma'", () => {
  it("starts an empty conversation of the file and keeps the one it leaves", () => {
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "Eski soru", at: 1 });
    const eski = dosyaEtkinAnahtar("D-0001");
    render(<YeniKonusmaDugmesi kayitNo="D-0001" />);
    const d = screen.getByRole("button", { name: "Yeni konuşma" });
    expect(d.className).toContain("icon");
    fireEvent.click(d);
    expect(dosyaSohbetiOku("D-0001")).toEqual([]);
    expect(dosyaEtkinAnahtar("D-0001")).not.toBe(eski);
  });
});

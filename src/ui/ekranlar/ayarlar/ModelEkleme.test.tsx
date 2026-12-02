// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";

const AN = new Date("2026-11-23T07:00:00Z");
const ANAHTAR = "sk-ant-yeni-ofis-anahtari-ABCD1234";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function hazir() {
  const t = sahteOturum({ kimlik: "ayse@example.test", anahtarlar: { yonetici: true, modeller: ["claude-haiku-4-5", "claude-sonnet-4-5", "claude-opus-4-1"] } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><Anahtarlar /></OturumSaglayici>);
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  return t;
}
const ayar = (t: Awaited<ReturnType<typeof hazir>>) => {
  const satir = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === "asistanModelleri");
  return satir ? (JSON.parse(String(satir[1])) as { roller: { id: string; ad: string; adaylar: { saglayici: string; model: string; ucretli: boolean }[] }[]; hizli?: { anahtar: string; model: string } }) : null;
};

async function anahtarEkle() {
  // one "Anahtar ekle"; the window asks whose key it is (an administrator can choose the office)
  fireEvent.click(await screen.findByRole("button", { name: "Anahtar ekle" }));
  fireEvent.click(await screen.findByRole("button", { name: "Ofisin" }));
  fireEvent.change(await screen.findByLabelText("Sağlayıcı"), { target: { value: "anthropic" } });
  fireEvent.change(screen.getByLabelText("Anahtar"), { target: { value: ANAHTAR } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
  });
  return await screen.findByRole("dialog", { name: "Anahtarın modelleri" });
}

describe("19-UB-07: a new office key, its models and the roles, in one flow", () => {
  it("lists the key's models with search; nothing is ticked for the office; the next step waits for a tick", async () => {
    await hazir();
    const pen = await anahtarEkle();
    await waitFor(() => expect(within(pen).getAllByRole("checkbox")).toHaveLength(3));
    expect(within(pen).getAllByRole("checkbox").every((c) => !(c as HTMLInputElement).checked)).toBe(true);
    expect((within(pen).getByRole("button", { name: /Devam/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(pen).getByRole("searchbox", { name: "Model ara" }), { target: { value: "opus" } });
    expect(within(pen).getAllByRole("checkbox")).toHaveLength(1);
  });

  it("tick, mark one free (the other stays Ücretli), put into a new role, done: the roles are written", async () => {
    const t = await hazir();
    const pen = await anahtarEkle();
    await waitFor(() => expect(within(pen).getAllByRole("checkbox")).toHaveLength(3));
    fireEvent.click(within(pen).getByRole("checkbox", { name: /Haiku/ }));
    fireEvent.click(within(pen).getByRole("checkbox", { name: /Sonnet/ }));
    expect(within(pen).getAllByRole("button", { name: /Ücretli, ücretsiz olarak işaretle/ })).toHaveLength(2);
    fireEvent.click(within(pen).getByRole("button", { name: /Haiku.*ücretsiz olarak işaretle/ }));
    fireEvent.click(within(pen).getByRole("button", { name: "2 model · Devam" }));
    fireEvent.change(within(pen).getByLabelText("Yeni rolün adı"), { target: { value: "Hızlı" } });
    fireEvent.click(within(pen).getByRole("button", { name: "Rol aç" }));
    fireEvent.change(within(pen).getByLabelText(/Haiku.*için rol/), { target: { value: "hizli" } });
    fireEvent.change(within(pen).getByLabelText(/Sonnet.*için rol/), { target: { value: "hizli" } });
    expect(within(pen).getByRole("group", { name: "Hızlı rolü" }).textContent).toContain("Claude Haiku 4.5 → Claude Sonnet 4.5");
    expect(ayar(t)).toBeNull(); // nothing is written before "Bitti"
    await act(async () => {
      fireEvent.click(within(pen).getByRole("button", { name: "Bitti" }));
    });
    await waitFor(() => expect(ayar(t)?.roller).toEqual([{ id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "anthropic", model: "claude-haiku-4-5", ucretli: false }, { saglayici: "anthropic", model: "claude-sonnet-4-5", ucretli: true }] }]));
    expect(screen.queryByRole("dialog", { name: "Anahtarın modelleri" })).toBeNull();
  });

  it("'Şimdilik geç' closes the window and writes nothing", async () => {
    const t = await hazir();
    const pen = await anahtarEkle();
    await waitFor(() => expect(within(pen).getAllByRole("checkbox")).toHaveLength(3));
    fireEvent.click(within(pen).getByRole("button", { name: "Şimdilik geç" }));
    expect(screen.queryByRole("dialog", { name: "Anahtarın modelleri" })).toBeNull();
    expect(ayar(t)).toBeNull();
  });
});

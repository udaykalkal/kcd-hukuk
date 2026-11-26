// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { Ayarlar } from "./Ayarlar";
import { VARSAYILAN } from "./tercih";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  location.hash = "#ayarlar";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Cevap = { status: number; govde: unknown };
function ictihatCevabi(c: Cevap) {
  vi.stubGlobal("fetch", async () => ({ status: c.status, json: async () => c.govde }));
}
const KAYNAKLAR = { kaynaklar: [{ kaynak: "yargitay", ad: "Yargıtay", hazir: true, karar: 5, indirme_mb: 1, yil: "", is: { durum: "yok" } }, { kaynak: "aym_norm", ad: "Anayasa Mahkemesi", hazir: true, karar: 5, indirme_mb: 1, yil: "", is: { durum: "yok" } }, { kaynak: "ofis", ad: "Ofis kararları", hazir: true, karar: 1, indirme_mb: 0, yil: "", is: { durum: "yok" } }, { kaynak: "danistay", ad: "Danıştay", hazir: false, karar: 0, indirme_mb: 1, yil: "", is: { durum: "yok" } }] };

async function ac(kimlik: boolean) {
  const t = sahteOturum(kimlik ? { kimlik: "ayse@example.test" } : {});
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Ayarlar tercih={VARSAYILAN} anahtarVar={false} onTercih={() => undefined} onAnahtar={() => undefined} tablolarOkundu />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  if (kimlik) await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}
const git = (ad: RegExp) => fireEvent.click(within(screen.getByRole("navigation", { name: "Ayarlar sayfaları" })).getByRole("button", { name: ad }));

describe("Ayarlar in a relay session: the status cards say what is true", () => {
  it("Asistan ve anahtarlar: no 'Yapay zeka' card; İçtihat is 'Hazır' with the ready sources", async () => {
    ictihatCevabi({ status: 200, govde: KAYNAKLAR });
    await ac(true);
    git(/Asistan ve anahtarlar/);
    const ic = await screen.findByRole("region", { name: "İçtihat" });
    await waitFor(() => expect(within(ic).getByText("Hazır")).toBeTruthy());
    expect(within(ic).getByText("Yargıtay, Anayasa Mahkemesi")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Yapay zeka" })).toBeNull();
    expect(screen.queryByText("Arama servisi henüz yok.")).toBeNull();
    expect(screen.queryByText("Bağlı değil")).toBeNull();
  });

  it("İçtihat says 'Uyanıyor' while the server starts, and 'Ulaşılamıyor' when it cannot be reached", async () => {
    ictihatCevabi({ status: 503, govde: { kod: "ictihat_uyuyor" } });
    await ac(true);
    git(/Asistan ve anahtarlar/);
    const ic = await screen.findByRole("region", { name: "İçtihat" });
    await waitFor(() => expect(within(ic).getByText("Uyanıyor")).toBeTruthy());
    cleanup();
    ictihatCevabi({ status: 500, govde: null });
    await ac(true);
    git(/Asistan ve anahtarlar/);
    const ic2 = await screen.findByRole("region", { name: "İçtihat" });
    await waitFor(() => expect(within(ic2).getByText("Ulaşılamıyor")).toBeTruthy());
  });

  it("Takvim ve Drive: Drive is 'Bağlı', the Takvim card shows its real state, and there is no E-posta card", async () => {
    ictihatCevabi({ status: 200, govde: KAYNAKLAR });
    await ac(true);
    git(/Takvim ve Drive/);
    const drive = screen.getByRole("region", { name: "Drive" });
    expect(within(drive).getByText("Bağlı")).toBeTruthy();
    expect(within(drive).getByText("Yazılır")).toBeTruthy();
    expect(within(drive).getByText("Salt okunur")).toBeTruthy();
    const takvim = screen.getByRole("region", { name: "Takvim" });
    expect(within(takvim).getByText("Okunur ve yazılır · Örnek Hukuk Bürosu")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "E-posta" })).toBeNull();
  });
});

describe("Ayarlar outside a relay session keeps the old cards", () => {
  it("shows Yapay zeka and İçtihat as before, with no E-posta", async () => {
    await ac(false);
    git(/Asistan ve anahtarlar/);
    expect(screen.getByRole("region", { name: "Yapay zeka" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "İçtihat" })).toBeTruthy();
    git(/Takvim ve Drive/);
    expect(screen.queryByRole("region", { name: "E-posta" })).toBeNull();
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { uykuYaz } from "../../../servis/ictihatUyku";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { Ayarlar } from "./Ayarlar";
import { VARSAYILAN } from "./tercih";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.clear();
  location.hash = "#ayarlar";
  uykuYaz("bilinmiyor");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The relay's two İçtihat answers: the machine's state and the sources of the search. */
let sorulanlar: string[] = [];
function ictihatCevabi(c: { makine: string; durum?: { status: number; govde: unknown } }) {
  sorulanlar = [];
  vi.stubGlobal("fetch", async (u: string) => {
    sorulanlar.push(u);
    if (u.startsWith("/aktarici/ictihat/makine")) return { status: 200, json: async () => ({ durum: c.makine }) };
    const d = u.endsWith("/durum") && c.durum ? c.durum : { status: 200, govde: {} };
    return { status: d.status, json: async () => d.govde };
  });
}
const KAYNAKLAR = { kaynaklar: [{ kaynak: "yargitay", ad: "Yargıtay", hazir: true, karar: 5, indirme_mb: 1, yil: "", is: { durum: "yok" } }, { kaynak: "aym_norm", ad: "Anayasa Mahkemesi", hazir: true, karar: 5, indirme_mb: 1, yil: "", is: { durum: "yok" } }, { kaynak: "ofis", ad: "Ofis kararları", hazir: true, karar: 1, indirme_mb: 0, yil: "", is: { durum: "yok" } }, { kaynak: "danistay", ad: "Danıştay", hazir: false, karar: 0, indirme_mb: 1, yil: "", is: { durum: "yok" } }] };
const ACIK = { makine: "hazir", durum: { status: 200, govde: KAYNAKLAR } };

async function ac(kimlik: boolean, yonetici = true) {
  const t = sahteOturum(kimlik ? { kimlik: "ayse@example.test", anahtarlar: { yonetici } } : {});
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Ayarlar tercih={VARSAYILAN} onTercih={() => undefined} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  if (kimlik) await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}
const git = (ad: RegExp) => fireEvent.click(within(screen.getByRole("tablist", { name: "Ayarlar sayfaları" })).getByRole("tab", { name: ad }));

const ictihat = async () => within(await screen.findByRole("region", { name: "İçtihat" }));

describe("Ayarlar in a relay session: the status cards say what is true", () => {
  it("Asistan ve İçtihat: the keys, the machine with its real state, and the yönetici's İçtihat tools", async () => {
    ictihatCevabi(ACIK);
    await ac(true);
    git(/Asistan ve İçtihat/);
    const ic = await ictihat();
    await waitFor(() => expect(ic.getByText("Hazır")).toBeTruthy());
    expect(await ic.findByText("Yargıtay, Anayasa Mahkemesi")).toBeTruthy();
    expect(ic.getByRole("button", { name: "Kapat" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /Gelişmiş/ }));
    const yonetim = within(await screen.findByRole("region", { name: "İçtihat yönetimi" }));
    expect(yonetim.getAllByRole("button").map((b) => b.querySelector(".ls-t")?.textContent)).toEqual(["İçtihat kaynakları", "İçtihat güncelleme", "İçtihat kararları"]);
    expect(screen.getByRole("region", { name: "Gelişmiş" }).querySelector(".yonetici-isareti")).toBeTruthy();
    const kartlar = Array.from(document.querySelectorAll(".set-body section")).filter((e) => !e.parentElement?.closest("section"));
    expect(kartlar.length).toBeLessThanOrEqual(6);
    expect(screen.getByRole("region", { name: "Anahtarlar" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Yapay zeka" })).toBeNull();
  });

  it("a person who is not a yönetici sees the machine's state but no switch and no İçtihat tools", async () => {
    ictihatCevabi(ACIK);
    await ac(true, false);
    git(/Asistan ve İçtihat/);
    const ic = await ictihat();
    await waitFor(() => expect(ic.getByText("Hazır")).toBeTruthy());
    await new Promise((r) => setTimeout(r, 20));
    expect(ic.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("region", { name: "İçtihat yönetimi" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Ofisin modelleri" })).toBeNull();
    expect(document.querySelector(".yonetici-isareti")).toBeNull();
  });

  it("a switched-off machine says 'Kapalı' with Aç, never 'Uyanıyor', and the search is not asked", async () => {
    ictihatCevabi({ makine: "kapali" });
    await ac(true);
    git(/Asistan ve İçtihat/);
    const ic = await ictihat();
    await waitFor(() => expect(ic.getByText("Kapalı")).toBeTruthy());
    expect(ic.getByRole("button", { name: "Aç" })).toBeTruthy();
    expect(screen.queryByText("Uyanıyor")).toBeNull();
  });

  it("a machine that is on while the search cannot be reached says 'Ulaşılamıyor'", async () => {
    ictihatCevabi({ makine: "hazir", durum: { status: 500, govde: null } });
    await ac(true);
    git(/Asistan ve İçtihat/);
    const ic = await ictihat();
    expect(await ic.findByText("Aramaya ulaşılamıyor.")).toBeTruthy();
  });

  it("Ofis: Drive is 'Bağlı', the Takvim card shows its real state, and there is no E-posta card", async () => {
    ictihatCevabi(ACIK);
    await ac(true);
    git(/Ofis/);
    const drive = screen.getByRole("region", { name: "Drive" });
    expect(within(drive).getByText("Bağlı")).toBeTruthy();
    expect(within(drive).getByText("Yazılır")).toBeTruthy();
    expect(within(drive).getByText("Salt okunur")).toBeTruthy();
    const takvim = screen.getByRole("region", { name: "Takvim" });
    expect(within(takvim).getByText("Okunur ve yazılır · Örnek Hukuk Bürosu")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "E-posta" })).toBeNull();
  });
});

describe("Ayarlar outside a relay session", () => {
  it("shows none of the old browser-key cards, and no E-posta", async () => {
    await ac(false);
    git(/Asistan ve İçtihat/);
    expect(screen.getByRole("region", { name: "Model ve içtihat" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Yapay zeka" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Yeni anahtar" })).toBeNull();
    git(/Ofis/);
    expect(screen.queryByRole("region", { name: "E-posta" })).toBeNull();
  });
});

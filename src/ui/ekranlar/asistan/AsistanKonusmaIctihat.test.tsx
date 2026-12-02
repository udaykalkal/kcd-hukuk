// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ictihatSahte } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { AsistanKonusma } from "./AsistanKonusma";

type Secenek = NonNullable<Parameters<typeof sahteOturum>[0]>;

const AN = new Date("2026-11-23T07:00:00Z");
const KUNYE = "3. Hukuk Dairesi · 2025/10 E., 2026/5 K. · 12.01.2026";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function hazirServis() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  return f;
}

async function kur(secenek: Secenek, ictihat?: Awaited<ReturnType<typeof hazirServis>>) {
  const istemler: string[] = [];
  const t = sahteOturum({ model: { sample: async (i: string) => (istemler.push(i), { text: "Cevap", model: "sahte" }) }, ...secenek });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <AsistanKonusma simdi={AN} onBelgeAc={() => undefined} {...(ictihat ? { ictihat } : {})} />
    </OturumSaglayici>,
  );
  if (secenek.kimlik) {
    await act(async () => {
      await t.oturum.ac();
    });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  }
  return istemler;
}

const ictihatSatiri = () => {
  fireEvent.click(screen.getByRole("button", { name: "Kaynak ekle" }));
  return screen.queryByRole("menuitem", { name: "İçtihat ekle" });
};

async function kararEkle() {
  fireEvent.click(ictihatSatiri()!);
  const pencere = await screen.findByRole("dialog", { name: "İçtihat" });
  fireEvent.change(within(pencere).getByLabelText("Ne arıyorsunuz"), { target: { value: "kira bedelinin" } });
  fireEvent.click(within(pencere).getByRole("button", { name: "Ara" }));
  const liste = await within(pencere).findByRole("list", { name: "Sonuçlar" });
  fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
  // the decision opens beside the results, inside the same window
  expect(await within(pencere).findByText(/kiracının itirazı yerindedir/, { selector: ".ic-metin" })).toBeTruthy();
  fireEvent.click(within(pencere).getByRole("button", { name: "Sohbete ekle" }));
}

async function gonder(soru: string) {
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: soru } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
  });
  await screen.findAllByText("Cevap");
}

describe("İçtihat in the conversation composer", () => {
  it("the + menu line is there only when the session has the case-law service", async () => {
    await kur({});
    expect(ictihatSatiri()).toBeNull();
    cleanup();
    await kur({ kimlik: "ayse@example.test" });
    expect(ictihatSatiri()).toBeTruthy();
  });

  it("Sohbete ekle adds a chip and the next request carries the decision's text as a source; × takes it away again", async () => {
    const istemler = await kur({ kimlik: "ayse@example.test" }, await hazirServis());
    await kararEkle();
    // the window closed and the decision is a chip, like a chosen document
    expect(screen.queryByRole("dialog", { name: "İçtihat" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Kaynaklar" }));
    expect(screen.getByText(`⚖ ${KUNYE}`)).toBeTruthy();
    await gonder("Bu karara göre emsal göster.");
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("kiracının itirazı yerindedir");
    expect(istemler[0]).toContain(KUNYE);
    // the box was rebuilt when the conversation began: the sources open again on a press
    if (!screen.queryByRole("button", { name: `Kararı kaldır: ${KUNYE}` })) fireEvent.click(screen.getByRole("button", { name: "Kaynaklar" }));
    fireEvent.click(screen.getByRole("button", { name: `Kararı kaldır: ${KUNYE}` }));
    expect(screen.queryByText(`⚖ ${KUNYE}`)).toBeNull();
    await gonder("Bir daha sor.");
    expect(istemler).toHaveLength(2);
    expect(istemler[1]).not.toContain("kiracının itirazı yerindedir");
  });
});

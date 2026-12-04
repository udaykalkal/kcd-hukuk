// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import type { IctihatPlug } from "../../../servis/ictihat";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { emsalTemizle } from "../belge/emsalDurum";
import { AsistanKonusma } from "./AsistanKonusma";
import type { AcikTaslak } from "./konusmaTipleri";

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); emsalTemizle(); });
afterEach(cleanup);

const KAGIT: AcikTaslak = {
  baglam: () => ({ ad: "Kurgu cevap dilekçesi", metin: "Kurgu kiracının itiraz süresi tartışmalıdır.", secilen: "", hedef: { belge: "b1", surum: 0, secim: { bas: { p: 0, o: 0 }, son: { p: 0, o: 0 } } } }),
  uygula: () => true,
  geriAl: () => true,
  emsalEkle: () => true,
  atifEkle: () => true,
};

async function kur(taslak: AcikTaslak | undefined) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: '{"sorular":[{"soru":"İtiraz süresi nedir?","sozler":"itiraz süre"}]}', model: "sahte" }) } });
  const AN = new Date("2026-12-04T09:00:00Z");
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  const ictihat = { ara: async () => tamam([]) } as unknown as IctihatPlug;
  render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} ictihat={ictihat} onBelgeAc={() => undefined} {...(taslak ? { taslak } : {})} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  const kutu = (await screen.findByLabelText("Asistana yazın")) as HTMLTextAreaElement;
  fireEvent.change(kutu, { target: { value: "/emsal" } });
  return { istemler, kutu };
}

describe("Emsal bul on the Asistan page, with a paper open and no dosya", () => {
  it("/emsal opens the search and reads the legal questions from the open paper", async () => {
    const s = await kur(KAGIT);
    await act(async () => { fireEvent.keyDown(s.kutu, { key: "Enter" }); });
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Emsal bul" })); });
    expect(((await screen.findByLabelText("1. hukuki soru")) as HTMLTextAreaElement).value).toBe("İtiraz süresi nedir?");
    expect(s.istemler[0]).toContain("Kurgu kiracının itiraz süresi tartışmalıdır.");
    expect(screen.queryByRole("button", { name: "Dosyanın emsallerine ekle" })).toBeNull();
  });

  it("with neither a paper nor a dosya the command is not offered", async () => {
    await kur(undefined);
    expect(screen.queryByRole("menuitem", { name: /Emsal bul/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /Emsal bul/ })).toBeNull();
  });
});

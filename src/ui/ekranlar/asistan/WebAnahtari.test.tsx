// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { mesajEkle, sohbetDeposu } from "../belge/sohbetDurum";

const AN = new Date("2026-11-23T07:00:00Z");
beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); location.hash = ""; });
afterEach(cleanup);

async function kur() {
  const webler: (boolean | undefined)[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (_i: string, s: { web?: boolean }) => { webler.push(s.web); return { text: "Yanıt metni", model: "sahte" }; } } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = "#asistan";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  await screen.findByLabelText("Asistana yazın");
  return webler;
}
const sor = async (metin: string) => {
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: metin } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
};
const anahtar = () => screen.getByRole("button", { name: "Web’de ara" });

describe("2.22.3: the “Web’de ara” switch in the question box", () => {
  it("starts off; the web is asked for only while it is on", async () => {
    const webler = await kur();
    expect(anahtar().getAttribute("aria-pressed")).toBe("false");
    await sor("Bugün asgari ücret nedir");
    await waitFor(() => expect(webler).toHaveLength(1));
    expect(webler[0]).toBeUndefined();
    fireEvent.click(anahtar());
    expect(anahtar().getAttribute("aria-pressed")).toBe("true");
    await sor("Peki güncel kıdem tavanı");
    await waitFor(() => expect(webler).toHaveLength(2));
    expect(webler[1]).toBe(true);
  });
  it("is not offered in a conversation where a document was read, even after leaving the page and coming back", async () => {
    await kur();
    act(() => { mesajEkle("ben", "Raporu özetle", 1); mesajEkle("model", "Özet", 2, { okunan: ["Rapor.pdf"], acilabilir: false, baslik: "Raporu özetle" }); });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Web’de ara" })).toBeNull());
  });
  it("is not offered while a task is chosen", async () => {
    await kur();
    fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: "/eksik" } });
    fireEvent.keyDown(screen.getByLabelText("Asistana yazın"), { key: "Enter" });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Web’de ara" })).toBeNull());
  });
});

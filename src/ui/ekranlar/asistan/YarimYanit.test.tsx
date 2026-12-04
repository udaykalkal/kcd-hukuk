// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";

const AN = new Date("2026-11-23T07:00:00Z");

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); taslaklariTemizle(); location.hash = ""; });
afterEach(cleanup);

/** One question is asked of a model that writes `yazilan` and then ends with `hata`. */
async function sor(yazilan: string, hata: string) {
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (_i: string, s: { akis?: (p: string) => void } | undefined) => {
    if (yazilan) s?.akis?.(yazilan);
    throw new Error(hata);
  } } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  location.hash = "#asistan";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  await screen.findByLabelText("Asistana yazın");
  fireEvent.change(screen.getByLabelText("Asistana yazın"), { target: { value: "zamanaşımı süresi nedir" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
}
const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;

describe("an answer the model could not finish", () => {
  it("keeps what was written, marked unfinished, instead of throwing it away", async () => {
    await sor("Süre iki yıldır; ancak", "model_yarim");
    await screen.findByText(/Süre iki yıldır; ancak/);
    expect(screen.getByText(/Yanıt yarım kaldı/)).toBeTruthy();
    // it stays in the thread under its question: nothing returns to the box
    expect(kutu().value).toBe("");
  });

  it("with nothing written yet, gives the question back with the error", async () => {
    await sor("", "model_yarim");
    await screen.findByText(/Yanıt tamamlanmadı/);
    expect(kutu().value).toBe("zamanaşımı süresi nedir");
  });

  it("another failure still keeps nothing of a half answer", async () => {
    await sor("Süre iki yıldır; ancak", "saglayici_hata");
    await waitFor(() => expect(kutu().value).toBe("zamanaşımı süresi nedir"));
    expect(screen.queryByText(/Süre iki yıldır; ancak/)).toBeNull();
  });
});

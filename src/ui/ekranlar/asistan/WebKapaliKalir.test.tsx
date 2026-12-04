// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { BelgeKoku } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { belgeAktar } from "./belgeAktar";

type Belgeler = NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["belgeler"]>;
const AN = new Date("2026-11-23T07:00:00Z");
const KOK: BelgeKoku = { id: "klasor12345", ad: "D-0001", rol: "dosyalar", buro: "KCD", yazma: true };

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); taslaklariTemizle(); location.hash = ""; });
afterEach(cleanup);

async function kur(durdur: boolean) {
  const istemler: string[] = [];
  let parca: (p: string) => void = () => undefined;
  let bekle = durdur;
  const belgeler: Belgeler = {
    kokler: async () => ({ ok: true, deger: [KOK] }),
    liste: async (id) => ({ ok: true, deger: { klasor: { id, ad: "x", ust: null, kok: KOK }, ogeler: [] } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: "Kurgu belge metni", kisaltildi: false } }),
  };
  const t = sahteOturum({ kimlik: "ayse@example.test", belgeler, model: { sample: (i: string, s: { akis?: (p: string) => void } | undefined, sinyal?: AbortSignal) => {
    istemler.push(i);
    if (!bekle) return Promise.resolve({ text: "Tam yanıt", model: "sahte" });
    return new Promise<{ text: string; model: string }>((_c, red) => { parca = s?.akis ?? parca; sinyal?.addEventListener("abort", () => red(new Error("durduruldu"))); });
  } } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  belgeAktar({ id: "f1", ad: "Dava.pdf", dosya: "D-0001" } as never);
  location.hash = "#asistan";
  const ciz = () => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={AN} /></OturumSaglayici>);
  const ilk = ciz();
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  const kutu = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
  await screen.findByLabelText("Asistana yazın");
  fireEvent.change(kutu(), { target: { value: "bu belgedeki süre kaç gün" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  if (durdur) {
    await waitFor(() => expect(istemler).toHaveLength(1));
    await act(async () => { parca("Kurgu müvekkil hakkında yarım cümle"); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Durdur" })); });
    await screen.findByText(/Durduruldu/);
  } else await screen.findByText("Tam yanıt");
  return { yenidenCiz: async () => { ilk.unmount(); bekle = false; ciz(); await screen.findByLabelText("Asistana yazın"); } };
}

describe("a conversation that carried office material never offers web search again", () => {
  for (const durdur of [false, true]) {
    it(`after the screen is drawn again, ${durdur ? "even when the answer was stopped" : "after a full answer"}`, async () => {
      const s = await kur(durdur);
      expect(screen.queryByRole("button", { name: /Web’de ara/ })).toBeNull();
      await s.yenidenCiz();
      expect(screen.queryByRole("button", { name: /Web’de ara/ })).toBeNull();
    });
  }
});

// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { sec } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

vi.mock("../../../servis/asistanIste", () => ({
  asistanIste: vi.fn(async () => ({ durum: "red", kod: "anahtar_red" })),
}));

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  return taslak ? <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} /> : <p>silindi</p>;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

describe("18-B-02: an error of the bubble is the one error card", () => {
  it("a refused key shows the card with the real reason, never the old sentence; the paper is unchanged", async () => {
    const t0 = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
    await t0.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t0.oturum.baglan();
    await t0.oturum.kisiSec("ayse@example.test", "gizli1");
    const t = taslakMetinden("Cevap", "Birinci paragraf burada.\n\nİkinci.", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    render(<OturumSaglayici oturum={t0.oturum}><Bagli id={t.id} /></OturumSaglayici>);
    sec(0, 8, 0, 16);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Kısalt" }));
    });
    const kart = await screen.findByRole("alert");
    expect(kart.textContent).not.toMatch(/anahtarınızı girin/);
    expect(screen.getByRole("link", { name: /Ayarlar › Asistan/ })).toBeTruthy();
    expect(taslakBul(t.id)?.paragraflar[0]?.metin).toBe("Birinci paragraf burada.");
  });
});

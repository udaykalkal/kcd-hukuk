// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { MuvekkilRaporu } from "./MuvekkilRaporu";

afterEach(cleanup);
const B = [{ id: "durum" as const, baslik: "Dosyanın Güncel Durumu", metin: "Derdest.", acik: true }];

describe("the client report window", () => {
  it("pins only its last button row, and shows the text while it is written, with a stop", async () => {
    let kes: AbortSignal | undefined;
    const yazdirt = (_: string, akis: { parca: (p: string) => void; sinyal: AbortSignal }) => {
      kes = akis.sinyal;
      akis.parca("[DURUM]\nYazılan ilk cümle");
      return new Promise<{ metin: string }>(() => undefined);
    };
    render(<OturumSaglayici oturum={sahteOturum({}).oturum}><MuvekkilRaporu antet={{ satirlar: [], logo: "" }} konu={[]} bolumler={B} muvekkil="Ada" yetkili="Can" avukatlar={["Av. A"]} avukat="" bugunMetni="29.11.2026" onKapat={() => undefined} yazdirt={yazdirt} /></OturumSaglayici>);
    expect(document.querySelectorAll(".btn-row")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Yapay zekâ ile yaz" }));
    expect(await screen.findByText(/Yazılan ilk cümle/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Durdur" }));
    expect(kes?.aborted).toBe(true);
  });
});

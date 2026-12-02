// @vitest-environment jsdom
import { act, within, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { Asistan } from "./AsistanSayfa";

/** Publish 1.6: a file dropped (or picked) from the computer goes with the question, hidden numbers and all. Made up. */
const AN = new Date("2026-11-23T07:00:00Z");
beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); });
afterEach(cleanup);

const dosya = (ad: string, yazi: string) => {
  const f = new File([yazi], ad);
  Object.defineProperty(f, "arrayBuffer", { value: async () => new TextEncoder().encode(yazi).buffer });
  return f;
};
const birak = (hedef: Element, files: File[]) => {
  const dataTransfer = { types: ["Files"], files, dropEffect: "none" };
  fireEvent.dragOver(hedef, { dataTransfer });
  return act(async () => { fireEvent.drop(hedef, { dataTransfer }); });
};

describe("a file from the computer in the chat", () => {
  it("is attached by dropping it, sent with the question without its phone number, and named under the answer", async () => {
    const giden: string[] = [];
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (g: unknown) => { giden.push(JSON.stringify(g)); return { text: "Özet hazır.", model: "m" }; } } as never, anahtarlar: { kendi: [{ anahtar: "kendi-anahtar-123456789012" }] } as never });
    await isaretciSec(t.depo, SAHTE_BAGLANTI_DOSYASI, () => "u0", AN);
    render(<OturumSaglayici oturum={t.oturum}><Asistan simdi={AN} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    const kutu = await screen.findByLabelText("Asistana yazın");
    await birak(kutu, [dosya("karsi dilekce.txt", "Davalı ödemedi. Tel 0500 000 00 01."), dosya("foto.jpg", "x")]);
    fireEvent.click(await screen.findByRole("button", { name: /^\d+ belge/ }));
    await screen.findByText("karsi dilekce.txt");
    expect(screen.getByRole("alert").textContent).toContain("foto.jpg: bu tür okunamıyor");
    fireEvent.change(kutu, { target: { value: "Bunu özetle" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await waitFor(() => expect(giden.length).toBe(1));
    expect(giden[0]).toContain("Davalı ödemedi.");
    expect(giden[0]).not.toContain("000 00 01");
    expect(await screen.findByRole("button", { name: "1 belge okundu" })).toBeTruthy();
    // and it can be taken off again
    if (!screen.queryByRole("button", { name: "Eki kaldır: karsi dilekce.txt" })) fireEvent.click(within(document.querySelector<HTMLElement>(".bst-satir")!).getByRole("button", { name: /^\d+ belge/ }));
    fireEvent.click(screen.getByRole("button", { name: "Eki kaldır: karsi dilekce.txt" }));
    expect(screen.queryByRole("button", { name: "Eki kaldır: karsi dilekce.txt" })).toBeNull();
  });
});

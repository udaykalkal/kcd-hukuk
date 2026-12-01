// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { FotoTasimaKarti } from "./FotoTasimaKarti";
import type { Getir } from "./fotoTasi";

afterEach(cleanup);

function role(bulunan: number) {
  const istekler: unknown[] = [];
  let kalan = bulunan;
  const getir: Getir = async (_u, i) => {
    const g = JSON.parse(String(i?.body)) as { tasi?: boolean };
    istekler.push(g);
    const onceki = kalan;
    if (g.tasi) kalan = 0;
    return new Response(JSON.stringify({ ok: true, bulunan: onceki, gecersiz: 0, tasinan: g.tasi ? onceki : 0, atlanan: 0, hatalar: [] }));
  };
  return { getir, istekler };
}
async function ac(r: ReturnType<typeof role>, yonetici = true) {
  const k = await kur({}, undefined, { yonetici });
  render(<OturumSaglayici oturum={k.o}><FotoTasimaKarti getir={r.getir} /></OturumSaglayici>);
}

describe("19-UB-15: Ayarlar › Ofis › Fotoğrafları taşı", () => {
  it("the administrator sees the count; counting alone moves nothing; the move waits for a second, named press", async () => {
    const r = role(4);
    await ac(r);
    expect((await screen.findByText("4 fotoğraf ekip tablosunun içinde duruyor")).textContent).toBeTruthy();
    expect(r.istekler).toEqual([{}]); // only the count was asked
    fireEvent.click(screen.getByRole("button", { name: "Fotoğrafları taşı" }));
    const pen = await screen.findByRole("dialog", { name: "Fotoğrafları taşı" });
    expect(pen.textContent).toContain("4 fotoğraf");
    expect(r.istekler).toEqual([{}]); // opening the window moved nothing
    fireEvent.click(within(pen).getByRole("button", { name: "Vazgeç" }));
    expect(r.istekler).toEqual([{}]);
    fireEvent.click(screen.getByRole("button", { name: "Fotoğrafları taşı" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Fotoğrafları taşı" })).getByRole("button", { name: "4 fotoğrafı taşı" }));
    await waitFor(() => expect(screen.getByText(/4 fotoğraf taşındı/)).toBeTruthy());
    expect(r.istekler.filter((x) => (x as { tasi?: boolean }).tasi === true)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Fotoğrafları taşı" })).toBeNull(); // none remain: the row leaves
  });

  it("nothing is drawn when no photo remains, or for a lawyer who is not an administrator (and nothing is asked)", async () => {
    const bos = role(0);
    await ac(bos);
    await waitFor(() => expect(bos.istekler).toHaveLength(1));
    expect(screen.queryByText(/fotoğraf ekip tablosunun/)).toBeNull();
    cleanup();
    const avukat = role(4);
    await ac(avukat, false);
    expect(avukat.istekler).toEqual([]);
    expect(screen.queryByText(/fotoğraf ekip tablosunun/)).toBeNull();
  });
});

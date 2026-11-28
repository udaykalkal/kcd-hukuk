// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { TarihGir } from "./TarihGir";

afterEach(cleanup);

describe("entering a missing date where the record is listed", () => {
  it("saves it with the edit command of its kind", async () => {
    const t = sahteOturum({});
    const komut = vi.fn(async () => ({ yanit: { durum: "yazildi" as const, komutId: "x" }, uyarilar: [], etkinlik: null, geriAlinabilir: false }));
    t.oturum.komut = komut as unknown as typeof t.oturum.komut;
    render(<OturumSaglayici oturum={t.oturum}><TarihGir tur="Masraf" kayitNo="X-0016" ad="Yol masrafı" /></OturumSaglayici>);
    const kaydet = screen.getByRole("button", { name: "Tarihi kaydet: Yol masrafı" }) as HTMLButtonElement;
    expect(kaydet.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Tarih: Yol masrafı"), { target: { value: "2026-11-02" } });
    fireEvent.click(kaydet);
    await waitFor(() => expect(komut).toHaveBeenCalledWith("masrafDuzenle", expect.objectContaining({ kayitNo: "X-0016", alanlar: { tarih: "2026-11-02" } })));
  });
});

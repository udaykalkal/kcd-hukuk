// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { DosyayaEklePenceresi } from "./DosyalaPencereleri";
import { taslakBul, taslakMetinden, taslakYaz, taslaklariTemizle } from "./taslakDurum";

/** Publish 1.8: a finished draft with no file is put into one. Made-up office. */
const AN = new Date("2026-11-23T07:00:00Z");
beforeEach(() => { localStorage.clear(); taslaklariTemizle(); });
afterEach(cleanup);

describe("Dosyaya ekle", () => {
  it("lists the open files, finds by typing, and ties the draft to the chosen one", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, SAHTE_BAGLANTI_DOSYASI, () => "u0", AN);
    const taslak = taslakMetinden("Dilekçe", "Metin", "2026-11-23T10:00", "AY");
    taslakYaz(taslak);
    let kapandi = false;
    render(<OturumSaglayici oturum={t.oturum}><DosyayaEklePenceresi taslakId={taslak.id} onKapat={() => { kapandi = true; }} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    const sec = (await screen.findByLabelText("Dosya")) as HTMLSelectElement;
    await waitFor(() => expect(sec.options.length).toBeGreaterThan(1));
    const no = sec.options[sec.options.length - 1]?.value ?? "";
    expect(no).toMatch(/^D-/);
    fireEvent.change(screen.getByLabelText("Dosya ara"), { target: { value: no } });
    expect([...sec.options].map((o) => o.value)).toEqual(["", no]);
    fireEvent.change(sec, { target: { value: no } });
    fireEvent.click(screen.getByRole("button", { name: "Bu dosyaya ekle" }));
    expect(taslakBul(taslak.id)?.dosyaNo).toBe(no);
    expect(kapandi).toBe(true);
    expect(screen.getByRole("button", { name: "Yeni müvekkil aç" })).toBeTruthy();
  });
});

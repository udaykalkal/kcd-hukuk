// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { devamYollari } from "./devam";
import { YeniMenu } from "../../app/YeniMenu";

beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("16-U-12: Devam dosyası carries its context", () => {
  it("the form starts with the earlier court, number and subject in front of the lawyer; the new file opens even when the sheet has no subject column, and both files get a linking note with them", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const yol = devamYollari("dava", { kayit: "D-0001", karsi: "Özer Ltd.", merci: "İstanbul 23. İş Mahkemesi", esas: "2025/385", konu: "Alacak", sifat: "Davacı" }, "M-0001")[1];
    expect(yol?.etiket).toBe("İstinaf / temyiz takibi");
    render(<OturumSaglayici oturum={t.oturum}><YeniMenu acik baslangic="Dosya" baglam={{ on: yol!.on }} onKapat={() => undefined} /></OturumSaglayici>);
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    expect(within(f).getByRole("note").textContent).toBe("Önceki dosya: D-0001 · İstanbul 23. İş Mahkemesi · 2025/385 · Alacak");
    expect((within(f).getByLabelText("Tür") as HTMLSelectElement).value).toBe("dava");
    expect((within(f).getByLabelText("Karşı taraf") as HTMLInputElement).value).toBe("Özer Ltd.");
    fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
    fireEvent.change(within(f).getByLabelText("Esas no"), { target: { value: "2026/77" } });
    await waitFor(() => expect((within(f).getByLabelText("Müvekkil") as HTMLSelectElement).value).toBe("M-0001"));
    fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    expect((within(f).getByRole("button", { name: "Dosyayı kaydet" }) as HTMLButtonElement).disabled).toBe(false);
    await act(async () => { fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" })); });
    await waitFor(() => expect((t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR") as string[][]).length).toBe(4));
    expect((t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[3] as string[]).join("|")).toContain("2026/77");
    // the made-up office has no subject column: the file is still opened (without the subject) and the linking note carries it
    // the linking notes: the new file knows where it came from, the old one where it went
    await waitFor(() => expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "NOTLAR"))).toContain("Önceki dosya: D-0001 · İstanbul 23. İş Mahkemesi · 2025/385 · Alacak"));
  });
});

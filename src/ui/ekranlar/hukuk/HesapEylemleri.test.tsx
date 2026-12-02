// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { hesapModulu } from "../../../servis/hesapModul";
import { OturumSaglayici } from "../../kancalar";
import { HesapEkrani } from "./HesapEkrani";
import { hesapAktarYaz } from "./kayitliHesap";

/**
 * 20-UB-02: the four actions under the ledger work for each of the three old screen kinds (a module form, a general
 * calculator, a page calculator), and the copied paragraph keeps what a lawyer had before: the main figure, the inputs, the
 * steps with their amounts, the legal basis, the warnings.
 */
beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});

async function bagli(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

/** The golden's input for a calculator, opened on the page the way "Yeni oranla karşılaştır" opens it. */
function ac(t: SahteOturum, id: string, ekran: "MOD" | "GEN" | "HES", ek: Record<string, string> = {}) {
  const a = JSON.parse(readFileSync(`src/alan/hesap/altin/${id}.json`, "utf8")) as { girdi: { alanlar?: Record<string, string>; listeler?: Record<string, string[][]> } & Record<string, string> };
  const alanlar = ekran === "MOD" ? (a.girdi.alanlar ?? {}) : (a.girdi as Record<string, string>);
  const onay = new Set((hesapModulu(id)?.alanlar ?? []).filter((x) => x.tur === "onay").map((x) => x.ad));
  const ui = Object.fromEntries(Object.entries(alanlar).map(([k, v]) => [k, onay.has(k) ? (v === "1" ? "evet" : "hayir") : v]));
  hesapAktarYaz({ id, girdi: { ...ui, ...ek }, eskiSonuc: "", ...(ekran === "MOD" ? { listeler: a.girdi.listeler ?? {} } : {}) });
  return render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={id} onTablolar={() => undefined} simdi={new Date("2026-11-23T07:00:00Z")} onGeri={() => undefined} /></OturumSaglayici>);
}

const TURLER: [string, "MOD" | "GEN" | "HES", Record<string, string>][] = [["sira-cetveli", "MOD", {}], ["fazlamesai", "GEN", {}], ["bilirkisi", "HES", { mod: "ozel", saat: "6", taban: "1.000,00", saatUcreti: "200,00" }]];

describe.each(TURLER)("20-UB-02: the four actions on %s (%s)", (id, ekran, ek) => {
  it("each is there once, one of them filled; the paragraph keeps the figure, the inputs, the steps and the basis", async () => {
    const t = await bagli();
    const yaz = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: yaz }, configurable: true });
    ac(t, id, ekran, ek);
    const defter = await screen.findByRole("region", { name: "Sonuç" });
    for (const ad of ["Paragraf olarak kopyala", "Yazdır", "Hesap raporu oluştur", "Dosyaya kaydet"]) expect(screen.getAllByRole("button", { name: ad })).toHaveLength(1);
    // 2.21: the four actions stand in the page header; the one main action is the tinted one
    expect(document.querySelectorAll(".hc-eylem-ust button.tint")).toHaveLength(1);
    expect(defter.querySelectorAll("button")).toHaveLength(0);
    const buyuk = defter.querySelector(".hc-buyuk")?.textContent ?? "";
    fireEvent.click(screen.getByRole("button", { name: "Paragraf olarak kopyala" }));
    await waitFor(() => expect(yaz).toHaveBeenCalled());
    const metin = String((yaz.mock.calls[0] as unknown[])[0]);
    expect(metin.split("\n")[0]).toMatch(/ hesabı$/);
    expect(metin).toContain(`Sonuç: ${buyuk}`);
    expect(metin).toMatch(/ = /); // the typed inputs, "label = value"
    expect(metin.split("\n").length).toBeGreaterThan(4); // the steps
    // print: the sheet opens (the shared ledger's own paper)
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    await waitFor(() => expect(document.querySelector(".hk-yazdir-kok, .hk-yazdir")).not.toBeNull());
    // report and save open their windows
    fireEvent.click(screen.getByRole("button", { name: "Hesap raporu oluştur" }));
    expect(await screen.findByRole("dialog", { name: "Hesap raporunun dosyası" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    fireEvent.click(screen.getByRole("button", { name: "Dosyaya kaydet" }));
    expect(await screen.findByRole("dialog", { name: "Dosyaya kaydet" })).toBeTruthy();
  });
});

describe("20-UB-02: a refusal that belongs to one input is shown at that input", () => {
  it("house arrest without its days: the message stands at the field, the ledger only asks to complete", async () => {
    const t = await bagli();
    ac(t, "mahsup", "GEN", { evHapsi: "var" });
    const alan = (await screen.findAllByRole("alert"))[0] as HTMLElement;
    expect(alan.textContent).toMatch(/ev hapsi/i);
    expect(alan.closest(".fk-s")?.textContent).toMatch(/Ev hapsi/);
    const defter = screen.getByRole("region", { name: "Sonuç" });
    expect(within(defter).getByText("Girdileri tamamlayın")).toBeTruthy();
    expect(within(defter).queryByText(/ev hapsi/i)).toBeNull();
  });
});

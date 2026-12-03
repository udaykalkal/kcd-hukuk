// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { digerHesap, isCezaHesabi } from "../../../servis/hesapIsCeza";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { EskiHesapSatiri, EskiHesapSatiriGorunum } from "./EskiHesapSatiri";
import { HESAP_GRUPLARI } from "./katalog";
import { kayitliHesabiCoz } from "./kayitliHesap";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});

const kart = HESAP_GRUPLARI.flatMap((g) => g.var).find((k) => /Kıdem/.test(k.ad)) as { id: string; ad: string };
const tanim = (isCezaHesabi(kart.id) ?? digerHesap(kart.id)) as NonNullable<ReturnType<typeof digerHesap>>;
const alan = tanim.alanlar.find((a) => a.tur === "para") ?? tanim.alanlar[0];
const NOT = [`${kart.ad} hesabı`, "Sonuç: 100.000,00 TL", `${alan?.etiket} = 50.000,00`, "Dayanak: x"].join("\n");

describe("19-UB-05: the calculators' index carries no colour of its own", () => {
  it("every row has the neutral rail: a field of law is a heading, not a colour", async () => {
    location.hash = "#hukuk";
    render(<OturumSaglayici oturum={sahteOturum().oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    await screen.findByRole("rowgroup", { name: "İş hukuku" });
    // 2.21: the index is one table; no coloured rail on any row (a field of law is a heading and a tinted tile, never a rail)
    expect(document.querySelectorAll(".hk-indeks tbody tr:not(.tablo-grup)").length).toBeGreaterThan(5);
    expect(document.querySelectorAll(".hk-indeks .ls-cubuk, .hk-indeks [class*='serit']").length).toBe(0);
  });
});

describe("19-UB-16: Yeni oranla karşılaştır", () => {
  it("reads the inputs and the saved result back from the note's own text; another note gives null", () => {
    const k = kayitliHesabiCoz(NOT);
    expect(k?.id).toBe(kart.id);
    expect(k?.girdi[alan?.ad ?? ""]).toBe("50.000,00");
    expect(k?.eskiSonuc).toBe("100.000,00 TL");
    expect(kayitliHesabiCoz("Müvekkille görüşüldü.")).toBeNull();
    expect(kayitliHesabiCoz(`${kart.ad} hesabı\nSonuç: 1`)).toBeNull(); // no input line: nothing to refill
  });

  it("a note with a stored period that was replaced shows one quiet line with the button", () => {
    render(<EskiHesapSatiriGorunum tablo="kidem-tavani" metin={NOT} />);
    expect(screen.getByRole("status").textContent).toContain("Kıdem tazminatı tavanı sonradan değişti.");
    expect(screen.getByRole("button", { name: "Yeni oranla karşılaştır" })).toBeTruthy();
  });

  it("an old note (no stored period) shows nothing, and so does a note that is not a calculation", async () => {
    const t = sahteOturum();
    await t.oturum.baglan();
    render(<OturumSaglayici oturum={t.oturum}><EskiHesapSatiri not={{ tur: "not", metin: NOT }} /></OturumSaglayici>);
    expect(screen.queryByRole("status")).toBeNull();
    cleanup();
    render(<OturumSaglayici oturum={t.oturum}><EskiHesapSatiri not={{ tur: "hesap|bozuk", metin: NOT }} /></OturumSaglayici>);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("pressing it opens the same calculator with the saved inputs and puts the saved result beside the new one; nothing is overwritten", async () => {
    render(<EskiHesapSatiriGorunum tablo="kidem-tavani" metin={NOT} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni oranla karşılaştır" }));
    expect(location.hash).toBe(`#hukuk?s=hesap&modul=${kart.id}`);
    cleanup();
    location.hash = `#hukuk?s=hesap&modul=${kart.id}`;
    render(<OturumSaglayici oturum={sahteOturum().oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    expect((await screen.findByText(/Kayıtlı hesapta sonuç: 100\.000,00 TL/)).textContent).toContain("kayıt değişmedi");
    expect((screen.getByLabelText(alan?.etiket ?? "") as HTMLInputElement).value).toBe("50.000,00");
    expect(sessionStorage.getItem("kcd2:hesapAktar")).toBeNull(); // read once
  });
});

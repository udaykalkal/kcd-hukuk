// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TakvimOgesi } from "../../../alan/takvim/sorgular";
import { TakvimCikti } from "./TakvimCikti";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const o = (id: string, gun: string, saat: string, baslik: string): TakvimOgesi => ({ id, tur: "durusma", kayitTur: "durusma", kayitNo: id, gun, saat, sureDk: 60, baslik, altBaslik: "", dosyaNo: "D-1", esas: "2026/5", muvekkil: "Ada Ltd.", karsi: "Deniz A.Ş.", buro: "", yer: "", kisiler: ["AY", "SK"], durum: "bekliyor" as TakvimOgesi["durum"] });

describe("printing the calendar (publish 2.5)", () => {
  it("prints one block per day with time, court, parties, number and who attends", () => {
    const yazdir = vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<TakvimCikti baslik="30 Kasım – 6 Aralık" bugunMetni="28.11.2026" ogeler={[o("1", "2026-11-30", "11:00", "İstanbul 39. İş"), o("2", "2026-11-30", "14:00", "Ankara 4. Aile"), o("3", "2026-12-02", "09:30", "Bakırköy 1. İcra")]} onBitti={() => undefined} />);
    expect(yazdir).toHaveBeenCalledTimes(1);
    const metin = document.querySelector(".hk-yazdir")?.textContent ?? "";
    expect(document.querySelectorAll(".hk-yazdir h2")).toHaveLength(2);
    for (const parca of ["30 Kasım – 6 Aralık", "11:00", "İstanbul 39. İş", "Ada Ltd. – Deniz A.Ş.", "2026/5", "AY, SK", "Pazartesi"]) expect(metin).toContain(parca);
  });
  it("says so when there is nothing to print", () => {
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<TakvimCikti baslik="Boş hafta" bugunMetni="28.11.2026" ogeler={[]} onBitti={() => undefined} />);
    expect(document.querySelector(".hk-yazdir")?.textContent).toContain("Kayıt yok");
  });
  it("keeps the sheet while the print window may still be reading it (Safari), and drops it at the next touch", () => {
    vi.useFakeTimers();
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    const bitti = vi.fn();
    render(<TakvimCikti baslik="x" bugunMetni="28.11.2026" ogeler={[]} onBitti={bitti} />);
    window.dispatchEvent(new Event("afterprint"));
    vi.advanceTimersByTime(60_000);
    expect(bitti).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pointerdown"));
    expect(bitti).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

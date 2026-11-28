// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DosyaCikti } from "./DosyaCikti";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const sure = { kayitNo: "S-1", dosya: "D-1", baslik: "Cevap süresi", sonGun: "2026-12-07", guvenli: "2026-12-04", karsi: false, kaynak: "", durum: "yaklasan" as const, kalanGun: 9 };
const gorev = { kayit: "G-1", gorev: "Dilekçe hazırla", durum: "Açık", tur: "", tamamlanma: "", son: "2026-12-01", saat: "", sorumlu: "AY" };
const bos = { tur: "dava" as const, satir: { kayit: "D-1", muvekkil: "Ada Ltd.", karsi: "Deniz A.Ş.", merci: "İstanbul 1. İş", esas: "2026/5", durum: "Derdest", sorumlu: "AY" }, durusmalar: [], sureler: [], gorevler: [], notlar: [], para: [], ozet: "", bugunMetni: "28.11.2026", onBitti: () => undefined };

describe("printing a case summary (publish 2.5)", () => {
  it("puts the parties, the court, the coming hearing, open deadlines and tasks, notes and money on one sheet", () => {
    const yazdir = vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<DosyaCikti {...bos} durusmalar={[{ tarih: "30.11.2026", saat: "11:00" }]} sureler={[sure]} gorevler={[gorev]} notlar={[{ kayit: "N-1", metin: "Tanık listesi bekleniyor", kim: "AY", tarih: "20.11.2026" }]} para={["1 ödenmemiş ücret taksiti"]} ozet="Alacak davası." />);
    expect(yazdir).toHaveBeenCalledTimes(1);
    const m = document.querySelector(".hk-yazdir")?.textContent ?? "";
    for (const p of ["Ada Ltd. – Deniz A.Ş.", "İstanbul 1. İş", "2026/5", "Derdest", "30.11.2026 11:00", "07.12.2026", "Cevap süresi", "Dilekçe hazırla", "01.12.2026 · Dilekçe", "Tanık listesi", "ödenmemiş ücret", "Alacak davası."]) expect(m).toContain(p);
  });
  it("leaves out empty parts and says when nothing is open", () => {
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<DosyaCikti {...bos} />);
    const m = document.querySelector(".hk-yazdir")?.textContent ?? "";
    expect(m).toContain("Yaklaşan duruşma, açık süre ya da görev yok.");
    expect(m).not.toContain("Notlar");
  });
});

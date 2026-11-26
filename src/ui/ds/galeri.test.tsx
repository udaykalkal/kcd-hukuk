// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BosDurum, Dugme, Galeri, HataKutu, Pencere, Sayac, Sekmeler, altCubuk } from "./index";

afterEach(cleanup);

describe("design system gallery", () => {
  it("uses a bottom bar below 600 and the rail at 600", () => {
    expect(altCubuk(599)).toBe(true);
    expect(altCubuk(600)).toBe(false);
  });

  it("separates an empty list from a filtered-empty list", () => {
    const { rerender } = render(<BosDurum tur="bos" eylem="Yeni dosya" />);
    expect(screen.getByRole("status").textContent).toContain("Yeni dosya");
    expect(screen.queryByText("Bu filtreyle kayıt yok")).toBeNull();
    rerender(<BosDurum tur="suzulmus" />);
    expect(screen.getByRole("status").textContent).toBe("Bu filtreyle kayıt yok");
  });

  it("shows the reason and one retry, as a button", () => {
    const yeniden = vi.fn();
    render(<HataKutu neden="Büro kayıtlarına ulaşılamadı" onRetry={yeniden} />);
    expect(screen.getByRole("alert").textContent).toContain("Büro kayıtlarına ulaşılamadı");
    const dugme = screen.getByRole("button", { name: "Yeniden dene" });
    expect(dugme.getAttribute("type")).toBe("button");
    fireEvent.click(dugme);
    expect(yeniden).toHaveBeenCalledTimes(1);
  });

  it("shows an em dash when the table is not connected", () => {
    render(<Sayac bagli={false} n={4} />);
    expect(screen.getByRole("status").textContent).toBe("—");
  });

  it("shows the parts in the gallery", () => {
    render(<Galeri />);
    expect(screen.getByRole("button", { name: "Kaydet" })).toBeTruthy();
    expect(screen.getByText("Bu filtreyle kayıt yok")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });

  it("does not submit a form", () => {
    render(<Dugme onClick={() => undefined}>Kaydet</Dugme>);
    expect(screen.getByRole("button", { name: "Kaydet" }).getAttribute("type")).toBe("button");
  });

  it("draws an icon before the words of a button, which does not change its name, and the retry button has one", () => {
    const { container } = render(<Dugme ikon="yenile" onClick={() => undefined}>Yenile</Dugme>);
    const dugme = screen.getByRole("button", { name: "Yenile" });
    expect(dugme.firstElementChild?.tagName.toLowerCase()).toBe("svg");
    expect(container.querySelectorAll("svg").length).toBe(1);
    cleanup();
    render(<HataKutu neden="Okunamadı" onRetry={() => undefined} />);
    expect(screen.getByRole("button", { name: "Yeniden dene" }).querySelector("svg")).not.toBeNull();
  });

  it("draws a tab's icon before its name and keeps the tab's name the words", () => {
    render(<Sekmeler etiket="Mali sekmeleri" secili="gelir" onSec={() => undefined} sekmeler={[{ id: "gelir", ad: "Gelir", ikon: "tahsilat" }, { id: "masraf", ad: "Masraf" }]} />);
    expect(screen.getByRole("tab", { name: "Gelir" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("tab", { name: "Masraf" }).querySelector("svg")).toBeNull();
  });

  it("shows the kind of a window before its title", () => {
    render(<Pencere baslik="Tahsilat ekle" ikon="tahsilat" onKapat={() => undefined}>içerik</Pencere>);
    const baslik = screen.getByRole("heading", { name: "Tahsilat ekle" });
    expect(baslik.previousElementSibling?.querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("dialog", { name: "Tahsilat ekle" })).toBeTruthy();
  });

  it("draws a window title with no icon when no kind is given", () => {
    render(<Pencere baslik="Yeni" onKapat={() => undefined}>içerik</Pencere>);
    expect(screen.getByRole("heading", { name: "Yeni" }).previousElementSibling).toBeNull();
  });
});

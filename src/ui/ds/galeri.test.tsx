// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BosDurum, Dugme, Galeri, HataKutu, Sayac, altCubuk } from "./index";

afterEach(cleanup);

describe("design system gallery", () => {
  it("uses a bottom bar below 720 and the rail at 720", () => {
    expect(altCubuk(719)).toBe(true);
    expect(altCubuk(720)).toBe(false);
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
    render(<HataKutu neden="Tablolara ulaşılamadı" onRetry={yeniden} />);
    expect(screen.getByRole("alert").textContent).toContain("Tablolara ulaşılamadı");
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
});

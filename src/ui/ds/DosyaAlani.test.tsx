// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { boyutMetni, DosyaAlani, dosyaAdi } from "./DosyaAlani";

afterEach(cleanup);
const dosya = (ad: string, bayt = 2048) => new File([new Uint8Array(bayt)], ad);

describe("DosyaAlani (the program's own drop area, 19-DS-08)", () => {
  it("speaks Turkish and shows no browser text: a pressable area, not a native file button", () => {
    render(<DosyaAlani id="m" etiket="Makbuz" dosya={null} onDegis={() => undefined} />);
    expect(screen.getByRole("button", { name: /Dosyayı buraya bırakın ya da seçin/ })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Choose file|No file chosen/i);
    expect(document.querySelector('input[type="file"]')?.getAttribute("aria-hidden")).toBe("true");
  });

  it("pressing it opens the picker of the computer", () => {
    render(<DosyaAlani id="m" etiket="Makbuz" dosya={null} onDegis={() => undefined} />);
    const tik = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: /Makbuz/ }));
    expect(tik).toHaveBeenCalledTimes(1);
    tik.mockRestore();
  });

  it("a file chosen in the picker is taken; a file dropped on the area is taken", () => {
    const f = vi.fn();
    render(<DosyaAlani id="m" etiket="Makbuz" dosya={null} onDegis={f} />);
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [dosya("a.pdf")] } });
    expect(f).toHaveBeenLastCalledWith(expect.objectContaining({ name: "a.pdf" }));
    fireEvent.drop(screen.getByRole("button", { name: /Makbuz/ }), { dataTransfer: { files: [dosya("b.pdf")] } });
    expect(f).toHaveBeenLastCalledWith(expect.objectContaining({ name: "b.pdf" }));
  });

  it("a dropped file of the wrong kind is refused in words and not taken", () => {
    const f = vi.fn();
    render(<DosyaAlani id="m" etiket="Makbuz" dosya={null} onDegis={f} kabul=".pdf,.docx" />);
    fireEvent.drop(screen.getByRole("button", { name: /Makbuz/ }), { dataTransfer: { files: [dosya("c.exe")] } });
    expect(f).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("PDF, DOCX");
  });

  it("a chosen file shows its name without the extension and its size, and Kaldır only forgets it", () => {
    const f = vi.fn();
    render(<DosyaAlani id="m" etiket="Makbuz" dosya={dosya("Dekont Kasım.pdf", 3000)} onDegis={f} />);
    expect(screen.getByText(/Dekont Kasım/).textContent).not.toContain(".pdf");
    expect(screen.getByText("3 KB")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Makbuz: dosyayı kaldır" }));
    expect(f).toHaveBeenLastCalledWith(null);
  });

  it("helpers", () => {
    expect(dosyaAdi("a.b.pdf")).toBe("a.b");
    expect(dosyaAdi("adsiz")).toBe("adsiz");
    expect(boyutMetni(100)).toBe("1 KB");
    expect(boyutMetni(1.5 * 1024 * 1024)).toBe("1,5 MB");
  });
});

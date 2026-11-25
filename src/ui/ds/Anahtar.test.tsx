// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Anahtar } from "./Anahtar";

afterEach(cleanup);

function Deneme() {
  const [acik, setAcik] = useState(false);
  return <Anahtar etiket="Deneme kayıtlarını göster" aciklama="Listelerde görünür" acik={acik} onDegis={setAcik} />;
}

describe("Anahtar", () => {
  it("is a switch named by its visible text and toggles", () => {
    render(<Deneme />);
    const s = screen.getByRole("switch", { name: /Deneme kayıtlarını göster/ }) as HTMLInputElement;
    expect(s.checked).toBe(false);
    fireEvent.click(s);
    expect(s.checked).toBe(true);
    fireEvent.click(s);
    expect(s.checked).toBe(false);
  });

  it("is disabled for the keyboard and the pointer when `devre` is set", () => {
    render(<Anahtar etiket="Tutuklu" acik={false} onDegis={vi.fn()} devre />);
    const s = screen.getByRole("switch", { name: "Tutuklu" }) as HTMLInputElement;
    expect(s.disabled).toBe(true);
    expect(s.closest("label")?.className).toContain("devre");
  });
});

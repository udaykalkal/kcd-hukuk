// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { belgeAdiOku, useBelgeAdi } from "./belgeAdi";

beforeEach(() => {
  document.title = "KCD Hukuk";
});
afterEach(() => {
  cleanup();
  document.title = "";
});

function Deneme({ aktif }: { aktif: boolean }) {
  return <h1>{useBelgeAdi(aktif) || "Dosyalar"}</h1>;
}

describe("19-SB-06: the shell title on a document page is the document's name", () => {
  it("reads the name out of the page title the document sets", () => {
    expect(belgeAdiOku("Cevap dilekçesi · KCD Hukuk")).toBe("Cevap dilekçesi");
    expect(belgeAdiOku("KCD Hukuk")).toBe("");
    expect(belgeAdiOku("")).toBe("");
  });
  it("follows the title while a document page is open, and falls back to the place's name when not", async () => {
    const { rerender } = render(<Deneme aktif={false} />);
    expect(screen.getByRole("heading").textContent).toBe("Dosyalar");
    document.title = "Cevap dilekçesi · KCD Hukuk";
    rerender(<Deneme aktif />);
    expect(screen.getByRole("heading").textContent).toBe("Cevap dilekçesi");
    await act(async () => {
      document.title = "Sözleşme · KCD Hukuk";
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(screen.getByRole("heading").textContent).toBe("Sözleşme");
    rerender(<Deneme aktif={false} />);
    expect(screen.getByRole("heading").textContent).toBe("Dosyalar");
  });
});

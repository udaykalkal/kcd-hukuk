// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NedenFormu } from "./NedenFormu";

afterEach(cleanup);

describe("a form that asks for a reason", () => {
  it("shows what to look at first, only when there is something", () => {
    const g = render(<NedenFormu baslik="Dosyayı kapat" dugme="Kapat" mesgul={false} onGonder={async () => true} onKapat={() => undefined} uyari="Bu dosyada 1 açık süre var." />);
    expect(screen.getByRole("alert").textContent).toContain("1 açık süre");
    g.rerender(<NedenFormu baslik="Dosyayı kapat" dugme="Kapat" mesgul={false} onGonder={async () => true} onKapat={() => undefined} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("19-UA-07: a removing form has a red button that says the thing, no plain Kapat, and Vazgeç is the way out", () => {
    let kapandi = 0;
    render(<NedenFormu baslik="Dosyayı kapat" dugme="Dosyayı kapat" tehlike mesgul={false} onGonder={async () => true} onKapat={() => { kapandi++; }} />);
    const eylem = screen.getByRole("button", { name: "Dosyayı kapat" });
    expect(eylem.className).toContain("danger");
    expect(eylem.className).not.toContain("primary");
    expect(screen.queryByRole("button", { name: "Kapat" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(kapandi).toBe(1);
  });

  it("19-UA-07: without tehlike the one action stays the filled blue button (a safe form)", () => {
    render(<NedenFormu baslik="Yeniden aç" dugme="Yeniden aç" mesgul={false} onGonder={async () => true} onKapat={() => undefined} />);
    expect(screen.getByRole("button", { name: "Yeniden aç" }).className).toContain("primary");
  });

  it("19-SON-05: an empty reason is not sent; the field says 'Neden yazın' under itself and the line leaves when typing", async () => {
    let gonderilen = 0;
    render(<NedenFormu baslik="Dosyayı kapat" dugme="Dosyayı kapat" tehlike mesgul={false} onGonder={async () => { gonderilen++; return true; }} onKapat={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Dosyayı kapat" }));
    const alan = screen.getByLabelText("Neden");
    expect((await screen.findByRole("alert")).textContent).toBe("Neden yazın");
    expect(alan.getAttribute("aria-invalid")).toBe("true");
    expect(alan.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
    expect(gonderilen).toBe(0);
    fireEvent.change(alan, { target: { value: "Karar kesinleşti" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dosyayı kapat" }));
    await screen.findByLabelText("Neden");
    expect(gonderilen).toBe(1);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { YeniDugmesi } from "./YeniDugmesi";

afterEach(cleanup);
const ad = () => within(screen.getByRole("menu", { name: "Yeni" })).getAllByRole("menuitem").map((m) => m.textContent);

describe("Yeni: the one filled button of the side menu", () => {
  it("lists the thirteen kinds (2.21.1: Vekâletname), the page's own kind first and not twice", () => {
    const sec = vi.fn();
    render(<YeniDugmesi yer="mali" onSec={sec} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni" }));
    const adlar = ad();
    expect(adlar).toHaveLength(13);
    expect(adlar[0]).toBe("Tahsilat");
    expect(new Set(adlar).size).toBe(13);
    fireEvent.click(within(screen.getByRole("menu", { name: "Yeni" })).getByRole("menuitem", { name: "Tahsilat" }));
    expect(sec).toHaveBeenCalledWith("Tahsilat");
  });

  it.each([["dosyalar", "Dosya"], ["muvekkiller", "Müvekkil"], ["takvim", "Duruşma"], ["belgeler", "Belge"]] as const)("on %s the first kind is %s", (yer, kalem) => {
    render(<YeniDugmesi yer={yer} onSec={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni" }));
    expect(ad()[0]).toBe(kalem);
  });

  it("on a client's page the first line is a file for that client, and choosing it says so", () => {
    const sec = vi.fn();
    render(<YeniDugmesi yer="muvekkiller" muvekkilIcin onSec={sec} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni" }));
    expect(ad()[0]).toBe("Dosya · bu müvekkil için");
    expect(ad()).toHaveLength(13);
    fireEvent.click(within(screen.getByRole("menu", { name: "Yeni" })).getByRole("menuitem", { name: "Dosya · bu müvekkil için" }));
    expect(sec).toHaveBeenCalledWith("Dosya", true);
  });

  it("on a page with no kind of its own the menu keeps the usual order", () => {
    render(<YeniDugmesi yer="bugun" onSec={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Yeni" }));
    expect(ad()[0]).toBe("Duruşma");
    expect(ad()).toHaveLength(13);
  });

  it("the side menu's button is the filled one; the phone's plus is its own round button with the same menu", () => {
    render(<><YeniDugmesi yer="bugun" onSec={() => undefined} /><YeniDugmesi tur="fab" yer="bugun" onSec={() => undefined} /></>);
    const [yan, fab] = screen.getAllByRole("button", { name: "Yeni" });
    expect(yan?.className).toContain("primary");
    expect(fab?.className).toContain("fab");
    expect(fab?.getAttribute("data-yeni")).toBe("fab");
  });
});

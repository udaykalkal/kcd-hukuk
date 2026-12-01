// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BosAlan } from "./parcalar";

afterEach(cleanup);

describe("BosAlan (the one empty state)", () => {
  it("is one line and no action when there is nothing to do", () => {
    const { container } = render(<BosAlan metin="Bu hafta duruşma yok." />);
    expect(screen.getByRole("status").textContent).toBe("Bu hafta duruşma yok.");
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(container.querySelector("button, a, h1, h2, h3, img, svg")).toBeNull();
  });

  it("carries one action: a button", () => {
    const f = vi.fn();
    render(<BosAlan metin="Henüz görev yok." eylem={{ ad: "Görev ekle", onClick: f }} />);
    fireEvent.click(screen.getByRole("button", { name: "Görev ekle" }));
    expect(f).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("or one link when the action is a place", () => {
    render(<BosAlan metin="Henüz belge yok." eylem={{ ad: "Belgelere git", adres: "#belgeler" }} />);
    expect(screen.getByRole("link", { name: "Belgelere git" }).getAttribute("href")).toBe("#belgeler");
  });

  it("the quiet size is a class, not another component", () => {
    render(<BosAlan metin="x" boyut="satir" />);
    expect(screen.getByRole("status").className).toContain("satir");
  });
});

// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { YanitMetni, bloklar } from "./YanitMetni";

afterEach(cleanup);

describe("YanitMetni", () => {
  it("groups headings, paragraphs and lists", () => {
    const b = bloklar("## 1. ÖZET\nİlk satır\nikinci satır\n\n- bir\n- iki\n\n1. adım\n2) adım\n---\nson");
    expect(b.map((x) => x.tur)).toEqual(["h", "p", "ul", "ol", "hr", "p"]);
  });

  it("shows bold and italic as such and no asterisks; the text itself is unchanged", () => {
    const { container } = render(<YanitMetni metin={"*Not: Bu yanıt genel bilgidir.*\n\n**Dosya No:** D-0001 ve 3 * 4 = 12"} />);
    expect(container.querySelector("em")?.textContent).toBe("Not: Bu yanıt genel bilgidir.");
    expect(container.querySelector("strong")?.textContent).toBe("Dosya No:");
    expect(container.textContent).toContain("3 * 4 = 12");
    expect(container.textContent).not.toContain("**");
  });

  it("a numbered heading between paragraphs keeps its own number", () => {
    const { container } = render(<YanitMetni metin={"1. BAŞLANGIÇ\n\nAçıklama.\n\n2. UZATMA\n\nAçıklama."} />);
    expect([...container.querySelectorAll("ol")].map((o) => o.getAttribute("start"))).toEqual(["1", "2"]);
  });

  it("never turns the answer into markup", () => {
    const { container } = render(<YanitMetni metin={'<img src=x onerror="alert(1)"> <b>kalın değil</b>'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container.textContent).toContain("<b>kalın değil</b>");
  });
});

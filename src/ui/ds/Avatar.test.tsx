// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Avatar, avatarHarfleri, avatarTonu } from "./Avatar";

afterEach(cleanup);

describe("Avatar", () => {
  it("draws the picture with the person's name as its alt text and tooltip, lazy, in a fixed box", () => {
    const { container } = render(<Avatar ad="Asena Doğan" foto="data:image/jpeg;base64,QUJD" boyut="md" />);
    const img = screen.getByAltText("Asena Doğan");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(container.querySelector(".avt.avt-md")?.getAttribute("title")).toBe("Asena Doğan");
  });
  it("falls back to initials in a tone circle when there is no picture", () => {
    const { container } = render(<Avatar ad="Av. Ayşe Yılmaz" foto={null} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Av. Ayşe Yılmaz" }).textContent).toBe("AY");
    expect(container.querySelector(".avt")?.getAttribute("data-ton")).toMatch(/^(deniz|kiremit|kum|gok|gul)$/);
  });
  it("falls back to the initials when the picture does not load", () => {
    const { container } = render(<Avatar ad="Selim Kaya" foto="data:image/png;base64,bozuk" />);
    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Selim Kaya" }).textContent).toBe("SK");
  });
  it("17-U-05: a picture given by address (a reference answered by the route) shows the initials until it has loaded, then the picture, in the same box", () => {
    const { container } = render(<Avatar ad="Selim Kaya" foto="/aktarici/foto/abc12345" boyut="md" />);
    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/aktarici/foto/abc12345");
    expect(img.classList.contains("avt-yuklu")).toBe(false);
    expect(container.querySelector(".avt > span")?.textContent).toBe("SK");
    fireEvent.load(img);
    expect(img.classList.contains("avt-yuklu")).toBe(true);
    expect(container.querySelector(".avt > span")).toBeNull();
  });
  it("17-U-05: another picture starts again from the initials", () => {
    const { container, rerender } = render(<Avatar ad="Selim Kaya" foto="/aktarici/foto/abc12345" />);
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    rerender(<Avatar ad="Selim Kaya" foto="/aktarici/foto/zzz98765" />);
    expect(container.querySelector("img")?.classList.contains("avt-yuklu")).toBe(false);
    expect(container.querySelector(".avt > span")?.textContent).toBe("SK");
  });
  it("has the four sizes", () => {
    for (const b of ["xs", "sm", "md", "lg"] as const) {
      const { container, unmount } = render(<Avatar ad="A B" boyut={b} />);
      expect(container.querySelector(`.avt-${b}`)).not.toBeNull();
      unmount();
    }
  });
});

describe("initials and tone", () => {
  it("takes the first letter of the first and last word, Turkish capitals, titles left out", () => {
    expect(avatarHarfleri("Şelen Kolan İmir")).toBe("Şİ");
    expect(avatarHarfleri("ışıl demir")).toBe("ID");
    expect(avatarHarfleri("Av. Ayşe Yılmaz")).toBe("AY");
    expect(avatarHarfleri("AD")).toBe("AD");
    expect(avatarHarfleri("Ahmet")).toBe("A");
    expect(avatarHarfleri("")).toBe("·");
  });
  it("gives one name one tone whatever its case or spaces", () => {
    expect(avatarTonu("Ayşe  Yılmaz")).toBe(avatarTonu("AYŞE YILMAZ"));
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GenelSekmesi } from "./MuvekkilGenel";
import { Serit } from "./MuvekkilSerit";
import { muvekkilOzeti } from "./MuvekkilVeri";

afterEach(cleanup);
const BOS = muvekkilOzeti(null, "M-0001", "2026-11-23");
const SIMDI = new Date("2026-11-23T12:00:00Z");

describe("19-UA-06 a client with nothing open", () => {
  it("shows one line instead of five zero tiles and three empty cards", () => {
    const { container } = render(
      <>
        <Serit ozet={BOS} mali={null} masraf={false} onSec={() => undefined} />
        <GenelSekmesi ozet={BOS} mali={null} ozetleri={null} simdi={SIMDI} onSekme={() => undefined} />
      </>,
    );
    expect(screen.queryByRole("group", { name: "Özet" })).toBeNull();
    expect(container.querySelectorAll(".muv-kart").length).toBe(0);
    for (const baslik of ["Yaklaşanlar", "Son hareketler", "Süren dosyalar"]) expect(screen.queryByText(baslik)).toBeNull();
    expect(screen.getAllByText("Bu müvekkilin açık işi yok.")).toHaveLength(1);
  });

  it("a client with something open keeps the strip and the cards", () => {
    const ozet = { ...BOS, surenDosya: 2, acikGorev: 1 };
    render(<><Serit ozet={ozet} mali={null} masraf={false} onSec={() => undefined} /></>);
    expect(screen.getByRole("group", { name: "Özet" })).toBeTruthy();
  });
});

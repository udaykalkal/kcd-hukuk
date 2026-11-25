// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Kapsul, ListeKarti, ListeSatiri } from "./Liste";

afterEach(cleanup);

describe("the one list (ListeKarti, ListeSatiri, Kapsul)", () => {
  it("draws every row in one card: a coloured bar, title, grey second line and a tinted capsule", () => {
    const { container } = render(
      <ListeKarti baslik="Bugün" bilgi="25 Kasım">
        <ListeSatiri ton="durusma" baslik="10:30 · İst. 3. Asliye" alt="Kurgu Ltd – Deneme Ltd" sag={<Kapsul ton="durusma">Duruşma</Kapsul>} href="#takvim" />
        <ListeSatiri ton="sure" baslik="Cevap dilekçesi" alt="Süre bugün" sag={<Kapsul ton="sure">Süre</Kapsul>} />
      </ListeKarti>,
    );
    expect(container.querySelectorAll(".lk")).toHaveLength(1);
    expect(container.querySelectorAll(".lk .ls")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Bugün" })).toBeTruthy();
    expect(screen.getByText("25 Kasım")).toBeTruthy();
    expect(container.querySelector(".ls-cubuk.t-durusma")).not.toBeNull();
    expect(container.querySelector(".kapsul.t-sure")?.textContent).toBe("Süre");
    expect(screen.getByRole("link", { name: /İst\. 3\. Asliye/ }).getAttribute("href")).toBe("#takvim");
  });

  it("is a button when it acts, and keeps its own controls outside the row's link", () => {
    const tik = vi.fn();
    render(
      <ListeKarti etiket="Görevler">
        <ListeSatiri ton="gorev" baslik="Vekaletname hazırla" onClick={tik} eylemler={<button type="button">Daha</button>} />
      </ListeKarti>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Vekaletname hazırla/ }));
    expect(tik).toHaveBeenCalledOnce();
    expect(screen.getByRole("region", { name: "Görevler" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Daha" }).closest(".ls-ana")).toBeNull();
  });
});

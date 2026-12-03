// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "./AcilirMenu";

afterEach(cleanup);

function ac(ad = "Satır işlemleri") {
  fireEvent.click(screen.getByRole("button", { name: ad }));
}

describe("AcilirMenu", () => {
  it("opens under its own button, with its right edge on the button's right edge", () => {
    Object.defineProperty(window, "innerWidth", { value: 1000, configurable: true });
    render(
      <AcilirMenu etiket="⋯" ad="Satır işlemleri">
        {() => <MenuOgesi ikon="duzenle">Düzenle</MenuOgesi>}
      </AcilirMenu>,
    );
    const dugme = screen.getByRole("button", { name: "Satır işlemleri" });
    dugme.getBoundingClientRect = () => ({ top: 80, bottom: 100, left: 760, right: 800, width: 40, height: 20, x: 760, y: 80, toJSON: () => ({}) });
    ac();
    const menu = screen.getByRole("menu");
    expect(menu.style.top).toBe("104px");
    expect(menu.style.right).toBe("200px");
  });

  it("puts an icon in the left column of every item, and the words after it", () => {
    render(
      <AcilirMenu etiket="⋯" ad="Satır işlemleri">
        {() => (
          <>
            <MenuOgesi ikon="duzenle">Düzenle</MenuOgesi>
            <MenuOgesi ikon="drive" href="https://example.test/f" yeniSekme>Drive’da aç</MenuOgesi>
          </>
        )}
      </AcilirMenu>,
    );
    ac();
    const ogeler = screen.getAllByRole("menuitem");
    expect(ogeler.map((o) => o.textContent)).toEqual(["Düzenle", "Drive’da aç"]);
    for (const o of ogeler) {
      expect(o.firstElementChild?.querySelector("svg")).toBeTruthy(); // the tinted tile holds the icon
      expect(o.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    }
    const baglanti = screen.getByRole("menuitem", { name: "Drive’da aç" });
    expect(baglanti.tagName).toBe("A");
    expect(baglanti.getAttribute("target")).toBe("_blank");
    expect(baglanti.getAttribute("rel")).toBe("noopener");
  });

  it("puts the item that moves a record away last, coloured, after a divider", () => {
    render(
      <AcilirMenu etiket="⋯" ad="Satır işlemleri">
        {() => (
          <>
            <MenuOgesi ikon="duzenle">Düzenle</MenuOgesi>
            <MenuAyirac />
            <MenuOgesi ikon="arsiv" tehlikeli>Kaldır</MenuOgesi>
          </>
        )}
      </AcilirMenu>,
    );
    ac();
    const kutu = screen.getByRole("menu").querySelector(".menu");
    const cocuklar = [...(kutu?.children ?? [])];
    expect(cocuklar.map((c) => c.getAttribute("role"))).toEqual(["menuitem", "separator", "menuitem"]);
    expect(cocuklar[2]?.className).toContain("danger");
    expect(cocuklar[0]?.className).not.toContain("danger");
  });

  it("offers only what is valid for the state: an item that cannot work is not drawn", () => {
    function Menu({ sunuldu }: { sunuldu: boolean }) {
      return (
        <AcilirMenu etiket="⋯" ad="Satır işlemleri">
          {() => (
            <>
              <MenuOgesi ikon="duzenle">Düzenle</MenuOgesi>
              {sunuldu ? null : (
                <>
                  <MenuAyirac />
                  <MenuOgesi ikon="arsiv" tehlikeli>Kaldır</MenuOgesi>
                </>
              )}
            </>
          )}
        </AcilirMenu>
      );
    }
    render(<Menu sunuldu={false} />);
    ac();
    expect(screen.getAllByRole("menuitem").map((o) => o.textContent)).toEqual(["Düzenle", "Kaldır"]);
    cleanup();
    render(<Menu sunuldu />);
    ac();
    expect(screen.getAllByRole("menuitem").map((o) => o.textContent)).toEqual(["Düzenle"]);
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("runs the item's action and closes on Escape with the focus back on its button", () => {
    const yap = vi.fn();
    render(
      <AcilirMenu etiket="⋯" ad="Satır işlemleri">
        {(kapat) => <MenuOgesi ikon="duzenle" onClick={() => { kapat(); yap(); }}>Düzenle</MenuOgesi>}
      </AcilirMenu>,
    );
    ac();
    fireEvent.click(screen.getByRole("menuitem", { name: "Düzenle" }));
    expect(yap).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    ac();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Satır işlemleri" }));
  });
});

// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Besteci } from "./Besteci";

afterEach(cleanup);

const LISTE = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `s${n}`, ad: n === 6 ? "Tahliye İhtarnamesi.docx" : `Dilekçe ${n}.docx` }));

function ciz(liste = LISTE) {
  const onSablon = vi.fn();
  const gonder = vi.fn();
  const sablondanAc = vi.fn();
  render(
    <Besteci
      baglam={null} yazi="cevap dilekçesi yaz" onYazi={() => undefined} is="dilekce" onIs={() => undefined}
      komutlar={["dilekce"]} onAyarKomutu={() => undefined}
      rapor="Durum" raporlar={["Durum"]} onRapor={() => undefined}
      cipler={[]} ek={{ acik: false, ekler: [], hatalar: [], al: async () => undefined, kaldir: () => undefined } as never}
      kaynakMenusu={{ bilgisayardanEkle: false }} panel={null} onPanelKapat={() => undefined}
      eksik={null} gonderilebilir gonderiliyor={false} kapali={false} gonder={gonder}
      satir={{ parcalar: [], belgeSayisi: 0, sayiMetni: null, belgePaneli: null }}
      yaz={{ onElle: () => undefined, sablondanAc, sablon: { durum: "hazir", liste }, onSablon, sablonAdi: (a) => a.replace(/\.docx$/, "") }}
      baslangicSor={1} onBaslangicSoruldu={() => undefined} sablonIstendi={false}
      gizlilik="" odak={0} etiket="Asistana yazın"
    />,
  );
  const kutu = screen.getByLabelText("Asistana yazın");
  const tus = (key: string, hedef: Element = kutu) => fireEvent.keyDown(hedef, { key });
  const isaretli = () => document.querySelector('.bst-katman [data-secili="true"]')?.textContent ?? "";
  return { onSablon, gonder, sablondanAc, tus, isaretli };
}

describe("the lists below the box work from the keyboard", () => {
  it("the Şablonsuz / Şablonla question: Enter alone chooses nothing and sends nothing", () => {
    const s = ciz();
    s.tus("Enter");
    expect(s.onSablon).not.toHaveBeenCalled();
    expect(s.gonder).not.toHaveBeenCalled();
    expect(s.isaretli()).toBe("");
  });

  it("arrows mark a choice and Enter takes it", () => {
    const s = ciz();
    s.tus("ArrowDown");
    expect(s.isaretli()).toBe("Şablonsuz");
    s.tus("ArrowDown");
    expect(s.isaretli()).toBe("Şablonla");
    s.tus("ArrowUp");
    s.tus("Enter");
    expect(s.onSablon).toHaveBeenCalledWith(null);
    expect(s.gonder).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Şablonla, then a template, all from the keyboard", () => {
    const s = ciz();
    s.tus("ArrowUp");
    expect(s.isaretli()).toBe("Şablonla");
    s.tus("Enter");
    expect(s.isaretli()).toBe("");
    s.tus("ArrowDown");
    s.tus("Enter");
    expect(s.onSablon).toHaveBeenCalledWith("s1");
  });

  it("more than five templates can be searched; the press on the search box is not swallowed; Enter takes the first match", () => {
    const s = ciz();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const ara = screen.getByRole("searchbox", { name: "Şablon ara" });
    const bas = createEvent.mouseDown(ara);
    fireEvent(ara, bas);
    expect(bas.defaultPrevented).toBe(false);
    fireEvent.change(ara, { target: { value: "tahliye ih" } });
    expect(screen.queryByRole("menuitem", { name: "Dilekçe 1" })).toBeNull();
    expect(s.isaretli()).toBe("Tahliye İhtarnamesi");
    s.tus("Enter", ara);
    expect(s.onSablon).toHaveBeenCalledWith("s6");
  });

  it("a search that finds nothing says so and Enter does nothing; five or fewer templates have no search box", () => {
    const s = ciz();
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    const ara = screen.getByRole("searchbox", { name: "Şablon ara" });
    fireEvent.change(ara, { target: { value: "zzz" } });
    expect(screen.getByText("Bu aramada şablon yok.")).toBeTruthy();
    s.tus("Enter", ara);
    expect(s.onSablon).not.toHaveBeenCalled();
    cleanup();
    ciz(LISTE.slice(0, 5));
    fireEvent.click(screen.getByRole("menuitem", { name: "Şablonla" }));
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});

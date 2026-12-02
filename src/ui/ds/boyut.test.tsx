// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Ayirici, useBolme } from "./Ayirici";
import { Pencere } from "./Pencere";
import { Tablo } from "./Tablo";
import { useSaatYuksekligi } from "./useSaatYuksekligi";
import { useYogunluk } from "./yogunluk";
import { useYanKontrol, YanDugme, YanPanel } from "./YanPanel";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});
afterEach(() => cleanup());

/** a pointer event with a position (jsdom has no PointerEvent) */
function isaret(el: Element, tur: string, x: number) {
  fireEvent(el, new MouseEvent(tur, { clientX: x, bubbles: true }));
}

function Deneme({ yon = "sol" as "sol" | "sag" }) {
  const b = useBolme("deneme", { varsayilan: 360, min: 300, max: 640, seritBoy: 40 });
  return (
    <div>
      <Ayirici bolme={b} etiket="Deneme genişliği" yon={yon} />
      <output aria-label="boy">{b.etkin}</output>
    </div>
  );
}
const boy = () => Number(screen.getByLabelText("boy").textContent);

describe("Ayirici", () => {
  it("is a separator with value, range and a name", () => {
    render(<Deneme />);
    const s = screen.getByRole("separator", { name: "Deneme genişliği" });
    expect(s.getAttribute("aria-valuenow")).toBe("360");
    expect(s.getAttribute("aria-valuemin")).toBe("40");
    expect(s.getAttribute("aria-valuemax")).toBe("640");
  });
  it("mouse drag resizes within the range and is remembered under kcd2:boyut:<ad>", () => {
    render(<Deneme />);
    const s = screen.getByRole("separator");
    isaret(s, "pointerdown", 100);
    isaret(s, "pointermove", 150);
    expect(boy()).toBe(410);
    isaret(s, "pointermove", 5000);
    expect(boy()).toBe(640);
    isaret(s, "pointerup", 5000);
    expect(JSON.parse(localStorage.getItem("kcd2:boyut:deneme") ?? "null")).toEqual({ d: 640, k: false });
    cleanup();
    render(<Deneme />);
    expect(boy()).toBe(640);
  });
  it("keyboard: arrows 16 px, Home/End, Enter collapses to the strip and opens again; double click resets", () => {
    render(<Deneme yon="sag" />);
    const s = screen.getByRole("separator");
    fireEvent.keyDown(s, { key: "ArrowLeft" });
    expect(boy()).toBe(376);
    fireEvent.keyDown(s, { key: "Home" });
    expect(boy()).toBe(300);
    fireEvent.keyDown(s, { key: "End" });
    expect(boy()).toBe(640);
    fireEvent.keyDown(s, { key: "Enter" });
    expect(boy()).toBe(40);
    expect(s.getAttribute("aria-valuetext")).toBe("Daraltıldı");
    fireEvent.keyDown(s, { key: "Enter" });
    expect(boy()).toBe(640);
    fireEvent.doubleClick(s);
    expect(boy()).toBe(360);
  });
});

/** A panel with its header button, the way a page draws them. */
function Sayfa({ serit }: { serit?: boolean }) {
  const k = useYanKontrol("dosya-yan");
  return (
    <>
      <YanDugme kontrol={k} />
      <YanPanel kontrol={k} etiket="Dosya paneli" baslik="Asistan" {...(serit ? { serit: <button type="button">Not</button> } : {})}><p>İçerik</p></YanPanel>
    </>
  );
}

describe("YanPanel on a narrow window", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is not drawn beside the page, and opens from the header button as a sheet that Escape and Kapat close", () => {
    render(<Sayfa />);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByText("İçerik")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Asistan'ı göster" }));
    const sayfa = screen.getByRole("dialog", { name: "Dosya paneli" });
    expect(sayfa.textContent).toContain("İçerik");
    expect(screen.queryByRole("separator")).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Asistan'ı göster" }));
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("YanPanel", () => {
  it("collapses to a strip with its icons and reopens, from the header button and from the strip", () => {
    render(<Sayfa serit />);
    expect(screen.getByText("İçerik")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Asistan'ı gizle" }));
    expect(screen.queryByText("İçerik")).toBeNull();
    expect(screen.getByRole("button", { name: "Not" })).toBeTruthy();
    expect((screen.getByRole("complementary", { name: "Dosya paneli" }) as HTMLElement).style.width).toBe("40px");
    expect(screen.getByRole("button", { name: "Asistan'ı göster" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Dosya paneli panelini aç" }));
    expect(screen.getByText("İçerik")).toBeTruthy();
  });

  it("remembers open or closed on this device", () => {
    const { unmount } = render(<Sayfa />);
    fireEvent.click(screen.getByRole("button", { name: "Asistan'ı gizle" }));
    unmount();
    render(<Sayfa />);
    expect(screen.queryByText("İçerik")).toBeNull();
    expect(screen.getByRole("button", { name: "Asistan'ı göster" })).toBeTruthy();
  });

  it("toggles with ⌘⌥0 and with ⌘\\", () => {
    render(<Sayfa />);
    fireEvent.keyDown(document, { key: "º", code: "Digit0", metaKey: true, altKey: true });
    expect(screen.queryByText("İçerik")).toBeNull();
    fireEvent.keyDown(document, { key: "\\", code: "Backslash", metaKey: true });
    expect(screen.getByText("İçerik")).toBeTruthy();
  });
});

const SATIRLAR = [
  { id: "a", ad: "Birinci", n: 1 },
  { id: "b", ad: "İkinci", n: 2 },
];
const sutunlar = [
  { id: "ad", baslik: "Ad", hucre: (s: (typeof SATIRLAR)[number]) => s.ad },
  { id: "sayi", baslik: "Sayı", sag: true, hucre: (s: (typeof SATIRLAR)[number]) => s.n },
  { id: "kod", baslik: "Kod", hucre: (s: (typeof SATIRLAR)[number]) => s.id },
];

describe("Tablo", () => {
  it("drags a column wider, remembers it and keeps the header's name", () => {
    render(<Tablo ad="deneme" etiket="Deneme tablosu" sutunlar={sutunlar} satirlar={SATIRLAR} anahtar={(s) => s.id} />);
    expect(screen.getByRole("columnheader", { name: "Ad" })).toBeTruthy();
    const tut = screen.getByRole("separator", { name: "Ad sütun genişliği" });
    isaret(tut, "pointerdown", 100);
    isaret(tut, "pointermove", 180);
    isaret(tut, "pointerup", 180);
    const kayit = JSON.parse(localStorage.getItem("kcd2:boyut:tablo:-:deneme") ?? "null") as { g: Record<string, number> };
    expect(kayit.g.ad).toBe(80);
    cleanup();
    const { container } = render(<Tablo ad="deneme" etiket="Deneme tablosu" sutunlar={sutunlar} satirlar={SATIRLAR} anahtar={(s) => s.id} />);
    expect((container.querySelector("col") as HTMLElement).style.width).toBe("80px");
    fireEvent.doubleClick(screen.getByRole("separator", { name: "Ad sütun genişliği" }));
    expect(JSON.parse(localStorage.getItem("kcd2:boyut:tablo:-:deneme") ?? "null").g).toEqual({});
  });
  it("arrow keys on the edge change the width by 16 px", () => {
    render(<Tablo ad="klavye" etiket="Klavye" sutunlar={sutunlar} satirlar={SATIRLAR} anahtar={(s) => s.id} />);
    const tut = screen.getByRole("separator", { name: "Sayı sütun genişliği" });
    fireEvent.keyDown(tut, { key: "ArrowRight" });
    fireEvent.keyDown(tut, { key: "ArrowRight" });
    expect(JSON.parse(localStorage.getItem("kcd2:boyut:tablo:-:klavye") ?? "null").g.sayi).toBe(72);
  });
  it("Görünen sütunlar hides a column, remembers it and never hides the last one", () => {
    render(<Tablo ad="gizle" etiket="Gizle" sutunlar={sutunlar} satirlar={SATIRLAR} anahtar={(s) => s.id} />);
    fireEvent.click(screen.getByRole("button", { name: "Görünen sütunlar" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Kod" }));
    expect(screen.queryByRole("columnheader", { name: "Kod" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("kcd2:boyut:tablo:-:gizle") ?? "null").h).toEqual(["kod"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Sayı" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ad" }));
    expect(screen.getByRole("columnheader", { name: "Ad" })).toBeTruthy();
    cleanup();
    render(<Tablo ad="gizle" etiket="Gizle" sutunlar={sutunlar} satirlar={SATIRLAR} anahtar={(s) => s.id} />);
    expect(screen.queryByRole("columnheader", { name: "Kod" })).toBeNull();
  });
});

describe("yoğunluk", () => {
  it("sets one class on the page root, remembered per device", () => {
    const { result } = renderHook(() => useYogunluk());
    expect(document.documentElement.classList.contains("yog-rahat")).toBe(true);
    act(() => result.current[1]("siki"));
    expect(document.documentElement.classList.contains("yog-siki")).toBe(true);
    expect(document.documentElement.classList.contains("yog-rahat")).toBe(false);
    expect(localStorage.getItem("kcd2:boyut:yogunluk")).toBe("siki");
    act(() => result.current[1]("rahat"));
  });
});

describe("Takvim saat yüksekliği", () => {
  it("⌘+ and ⌘− move it within 40–72 and it is remembered", () => {
    const { result } = renderHook(() => useSaatYuksekligi());
    expect(result.current.px).toBe(44);
    const olay = (key: string, meta = true) => ({ key, metaKey: meta, ctrlKey: false, preventDefault: () => undefined }) as never;
    act(() => result.current.tusla(olay("+")));
    expect(result.current.px).toBe(48);
    act(() => result.current.tusla(olay("-", false)));
    expect(result.current.px).toBe(48);
    for (let i = 0; i < 10; i++) act(() => result.current.tusla(olay("-")));
    expect(result.current.px).toBe(40);
    expect(localStorage.getItem("kcd2:boyut:takvim-saat")).toBe("40");
  });
});

describe("Pencere boyut sınıfları", () => {
  it("S, M, L and XL give a size class", () => {
    const sinif = (b: "S" | "M" | "L" | "XL") => {
      const { unmount } = render(<Pencere baslik="Deneme" boyut={b} onKapat={() => undefined}>x</Pencere>);
      const c = screen.getByRole("dialog").className;
      unmount();
      return c;
    };
    expect(sinif("S")).toContain("pw-s");
    expect(sinif("M")).toContain("pw-m");
    expect(sinif("L")).toContain("pw-l");
    expect(sinif("XL")).toContain("pw-xl");
    render(<Pencere baslik="Varsayılan" onKapat={() => undefined} alt={<button type="button">Kaydet</button>}>x</Pencere>);
    expect(screen.getByRole("dialog", { name: "Varsayılan" }).className).toContain("pw-m");
    expect(screen.getByRole("button", { name: "Kaydet" }).closest("footer")).toBeTruthy();
  });
});

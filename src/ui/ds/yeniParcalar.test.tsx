// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AsamaHaplari, BasHarfler, Dugme, FormAlani, FormIzgara, IkiSatir, KisiAdi, Kutucuk, MenuAyirici, MenuSatiri, Para, Pencere, PencereAlt, Rozet, SayfaBasligi, SayiRozeti, Tablo, TarihHucresi } from "./index";

afterEach(cleanup);

describe("SayfaBasligi", () => {
  it("is one heading with the small line above and the actions on the same header", () => {
    render(<SayfaBasligi baslik="Dosyalar" ustSatir="7 açık dosya" eylemler={<button type="button">Yeni dosya</button>} />);
    const h = screen.getByRole("heading", { level: 1, name: "Dosyalar" });
    expect(h.parentElement?.querySelector(".sayfa-basligi-ust")?.textContent).toBe("7 açık dosya");
    expect(h.closest("header")?.querySelector(".sayfa-basligi-eylem button")?.textContent).toBe("Yeni dosya");
  });
});

describe("Rozet, SayiRozeti, Kutucuk, BasHarfler", () => {
  it("a pill carries its family and a dot; without the dot it has none", () => {
    const { container, rerender } = render(<Rozet ton="purple">Karar</Rozet>);
    expect(container.querySelector(".rozet.tn-purple .rozet-nokta")).not.toBeNull();
    rerender(<Rozet ton="grey" nokta={false}>Dilekçeler</Rozet>);
    expect(container.querySelector(".rozet-nokta")).toBeNull();
  });
  it("a count is grey at zero and tinted otherwise, in Turkish digits", () => {
    const { container, rerender } = render(<SayiRozeti n={0} />);
    expect(container.querySelector(".tn-grey")).not.toBeNull();
    rerender(<SayiRozeti n={1234} />);
    expect(container.querySelector(".tn-blue")?.textContent).toBe("1.234");
  });
  it("a tile holds an icon on a tint and is hidden from a screen reader; initials come from the name", () => {
    const { container } = render(<><Kutucuk ikon="mahkeme" ton="teal" /><BasHarfler ad="Av. Deniz Aydın" ton="green" /></>);
    expect(container.querySelector(".kutucuk.tn-teal svg")).not.toBeNull();
    expect(container.querySelector(".kutucuk")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".bas-harfler.tn-green")?.textContent).toBe("DA");
  });
});

describe("AsamaHaplari", () => {
  const A = [{ id: "d", ad: "Dilekçeler" }, { id: "t", ad: "Tahkikat" }, { id: "k", ad: "Karar" }];
  it("finished = green with a tick, current = filled, not started = grey: one colour per state", () => {
    const { container } = render(<AsamaHaplari asamalar={A} simdiki="t" />);
    const li = [...container.querySelectorAll("li")];
    expect(li.map((x) => x.className)).toEqual(["asama-hap asama-bitti", "asama-hap asama-simdiki", "asama-hap asama-bekler"]);
    expect(li[0]?.querySelector("svg")).not.toBeNull();
    expect(li[1]?.getAttribute("aria-current")).toBe("step");
    expect(li[1]?.querySelector("svg")).toBeNull();
  });
  it("a closed file (unknown stage) shows every stage finished", () => {
    const { container } = render(<AsamaHaplari asamalar={A} simdiki="kapali" />);
    expect(container.querySelectorAll(".asama-bitti").length).toBe(3);
  });
});

describe("FormIzgara", () => {
  it("puts the label in one column and the control and its helper in the other, helper after the control", () => {
    const { container } = render(<FormIzgara etiket="Hesap"><FormAlani etiket="Tutar" htmlFor="t" yardim="Tabloda yazan değer"><input id="t" className="input" /></FormAlani><FormAlani etiket="Açık" etiketsiz><span>Anahtar</span></FormAlani></FormIzgara>);
    const a = container.querySelectorAll(".form-alani");
    expect(a[0]?.querySelector("label.form-etiket")?.getAttribute("for")).toBe("t");
    const d = a[0]?.querySelector(".form-denetim");
    expect(d?.children[0]?.tagName).toBe("INPUT");
    expect(d?.children[1]?.className).toBe("form-yardim");
    expect(a[1]?.classList.contains("form-alani-tam")).toBe(true);
    expect(screen.getByRole("group", { name: "Hesap" })).toBeTruthy();
  });
});

describe("Dugme kinds", () => {
  it.each([["dolu", "btn primary"], ["acik", "btn tint"], ["cerceveli", "btn"], ["yazi", "btn link"], ["tehlike", "btn danger"], ["tehlikeDolu", "btn danger dolu"], ["simge", "btn ghost icon"], ["menu", "btn acilir"]] as const)("%s is %s", (tur, sinif) => {
    render(<Dugme tur={tur} onClick={() => undefined} {...(tur === "simge" ? { etiket: "Diğer", ikon: "more" as const } : {})}>{tur === "simge" ? null : "Ad"}</Dugme>);
    expect(screen.getByRole("button").className).toBe(sinif);
  });
  it("a busy button cannot be pressed again and says so; an icon button is named", () => {
    const f = vi.fn();
    render(<><Dugme tur="dolu" calisiyor onClick={f}>Kaydediliyor</Dugme><Dugme tur="simge" ikon="more" etiket="Diğer işlemler" onClick={f} /></>);
    const k = screen.getByRole("button", { name: "Kaydediliyor" });
    expect(k.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(k);
    expect(f).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Diğer işlemler" }).getAttribute("title")).toBe("Diğer işlemler");
  });
});

describe("Pencere: one filled button (development warning)", () => {
  it("warns when a window holds two filled buttons, and not for one", () => {
    const uyari = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { unmount } = render(<Pencere baslik="Not" onKapat={() => undefined} alt={<PencereAlt onVazgec={() => undefined} eylem="Kaydet" onEylem={() => undefined} />}>x</Pencere>);
    expect(uyari).not.toHaveBeenCalled();
    unmount();
    render(<Pencere baslik="İki" onKapat={() => undefined} alt={<PencereAlt onVazgec={() => undefined} eylem="Kaydet" onEylem={() => undefined} />}><button type="button" className="btn primary">Başka</button></Pencere>);
    expect(uyari).toHaveBeenCalledTimes(1);
    expect(String(uyari.mock.calls[0]?.[0])).toContain("tek dolu düğme");
    uyari.mockRestore();
  });
});

describe("MenuSatiri", () => {
  it("is an icon tile and the label; a destructive line is red, a chosen one is ticked", () => {
    render(<div role="menu"><MenuSatiri ad="Dosyayı düzenle" ikon="duzenle" /><MenuSatiri ad="Sırala" secili /><MenuAyirici /><MenuSatiri ad="Dosyayı kapat" ikon="arsiv" tehlike /></div>);
    const duzenle = screen.getByRole("menuitem", { name: "Dosyayı düzenle" });
    expect(duzenle.querySelector(".kutucuk-sm")).not.toBeNull();
    expect(screen.getByRole("menuitemradio", { name: "Sırala" }).getAttribute("aria-checked")).toBe("true");
    const kapat = screen.getByRole("menuitem", { name: "Dosyayı kapat" });
    expect(kapat.className).toContain("danger");
    expect(kapat.querySelector(".tn-red")).not.toBeNull();
  });
});

describe("Tablo parts and group rows", () => {
  type S = { ad: string; tur: string; g?: string };
  const satirlar: S[] = [{ ad: "Lodos", tur: "Dava" }, { ad: "Doruk", tur: "Dava", g: "dikkat" }, { ad: "Mavi", tur: "İcra" }];
  it("a pinned group comes first with its heading and count; the others follow under their own heading", () => {
    render(<Tablo<S> ad="dosyalar" etiket="Dosyalar" satirlar={satirlar} anahtar={(s) => s.ad} gruplar={[{ id: "tum", baslik: "Tüm dosyalar" }, { id: "dikkat", baslik: "Dikkat bekleyen", sabit: true }]} grup={(s) => s.g ?? "tum"}
      sutunlar={[{ id: "ad", baslik: "Dosya", satirBasi: true, hucre: (s) => <IkiSatir baslik={s.ad} alt="İstanbul" ikon="mahkeme" /> }, { id: "tur", baslik: "Tür", hucre: (s) => <Rozet ton="blue">{s.tur}</Rozet> }]} />);
    const g = [...document.querySelectorAll("tbody tr")].map((r) => (r.classList.contains("tablo-grup") ? `G:${r.textContent}` : (r.querySelector(".iki-satir-baslik")?.textContent ?? "")));
    expect(g).toEqual(["G:Dikkat bekleyen · 1", "Doruk", "G:Tüm dosyalar · 2", "Lodos", "Mavi"]);
    expect(document.querySelector(".tablo-grup-sabit")).not.toBeNull();
  });
  it("cells: a two-line name, a person with an avatar, money on the right, a date in tabular figures", () => {
    const { container } = render(<><IkiSatir baslik="Doruk Endüstri" alt="2025/306 E." harfler="Doruk Endüstri" ton="purple" /><KisiAdi ad="Av. Deniz Aydın" /><Para metin="12.500,00 ₺" ton="bad" /><TarihHucresi metin="30.11.2026" alt="Duruşma" ton="warn" /></>);
    expect(container.querySelector(".iki-satir .bas-harfler")?.textContent).toBe("DE");
    expect(within(container).getByText("Av. Deniz Aydın").className).toBe("kisi-adi-ad");
    expect(container.querySelector(".para-hucre.para-bad.num")?.textContent).toBe("12.500,00 ₺");
    expect(container.querySelector(".tarih-hucre-ust.num.tarih-warn")?.textContent).toBe("30.11.2026");
  });
});

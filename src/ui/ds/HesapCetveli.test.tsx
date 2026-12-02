// @vitest-environment jsdom
import { readFileSync, writeFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HesapSonucu } from "../../alan/hesap/sonuc";
import { CETVEL_KIMLIKLERI, CETVEL_ORNEKLERI, cetvelSonucu } from "./cetvelOrnekleri";
import { HesapCetveli } from "./HesapCetveli";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const EYLEMLER = [
  { anahtar: "kopyala", ad: "Paragraf olarak kopyala", onClick: () => undefined },
  { anahtar: "yazdir", ad: "Yazdır" },
  { anahtar: "rapor", ad: "Hesap raporu oluştur", onClick: () => undefined },
  { anahtar: "kaydet", ad: "Dosyaya kaydet", onClick: () => undefined, ana: true },
];

// one calculator of each screen kind: module (harc), general (kidem), the two Hesapla-page ones (asgari, bilirkisi)
const TURLER = ["harc", "faiz-kismi", "kidem", "bruttennete", "asgari", "bilirkisi"];

describe("HesapCetveli: the one result of every calculator (C-sonuc)", () => {
  it.each(TURLER)("%s: the main figure, at most three summary figures, the table and the basis", (id) => {
    const s = cetvelSonucu(id);
    const { container } = render(<HesapCetveli sonuc={s} />);
    expect(container.querySelector(".hc-buyuk")?.textContent).toBe(s.buyuk);
    expect(container.querySelectorAll(".hc-ozet-kutu").length).toBeLessThanOrEqual(3);
    const satirlar = container.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)");
    expect(satirlar.length).toBe(s.adimlar.length);
    for (const d of s.dayanak) expect(container.textContent).toContain(d);
    for (const u of s.uyarilar) expect(container.textContent).toContain(u);
  });

  it("draws the table as no · step and formula · basis · amount, amounts right-aligned in tabular figures", () => {
    const s = cetvelSonucu("harc");
    const { container } = render(<HesapCetveli sonuc={s} />);
    const basliklar = [...container.querySelectorAll(".hc-tablo .hc-bas > *")].map((t) => t.textContent);
    expect(basliklar).toEqual(["No", "Adım", "Dayanak", "Tutar"]);
    const ilk = container.querySelector(".hc-tablo .hc-satir:not(.hc-bas)") as HTMLElement;
    expect(ilk.querySelector(".hc-no")?.textContent).toBe("1");
    // the formula sits under the step, the closing amount in the amount column, not twice in the line
    expect(ilk.querySelector(".hc-adim")?.textContent).toBe("Dava değeri");
    expect(ilk.querySelector(".hc-formul")?.textContent).toBe("100.000,00 TL × %6,831");
    const tutar = ilk.querySelector(".hc-tutar") as HTMLElement;
    expect(tutar.textContent).toBe("6.831,00 TL");
    expect(tutar.className).toContain("num");
    expect(ilk.querySelector(".hc-dayanak")?.textContent).toContain("Harçlar Kanunu");
  });

  it("splits a step that reads 'name = formula = amount' at the first figure: the name, the formula under it, the amount in its column", () => {
    const s = cetvelSonucu("harc");
    const { container } = render(<HesapCetveli sonuc={s} />);
    const son = container.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)")[3] as HTMLElement;
    expect(son.querySelector(".hc-adim")?.textContent).toBe("Tamamlanacak karar ve ilam harcı");
    expect(son.querySelector(".hc-formul")?.textContent).toBe("6.831,00 TL - 100.000,00 TL");
    expect(son.querySelector(".hc-tutar")?.textContent).toBe("0,00 TL");
  });

  it("never cuts a formula in the middle: '3 yıl × …' stays one line with its amount", () => {
    const k = cetvelSonucu("kidem");
    const { container } = render(<HesapCetveli sonuc={k} />);
    const satir = [...container.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)")].find((r) => r.querySelector(".hc-adim")?.textContent?.startsWith("3 yıl")) as HTMLElement;
    expect(satir.querySelector(".hc-adim")?.textContent).toMatch(/^3 yıl × 64\.948,77 TL/);
    expect(satir.querySelector(".hc-formul")).toBeNull();
    expect(satir.querySelector(".hc-tutar")?.textContent).toBe("195.913,96 TL");
  });

  it("a step without an amount stays calm: an empty cell, no dash, no zero", () => {
    const s = cetvelSonucu("kidem");
    const { container } = render(<HesapCetveli sonuc={s} />);
    const bos = [...container.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)")].find((_r, i) => s.adimlar[i]?.tutar === undefined);
    expect(bos).toBeTruthy();
    const hucre = bos!.querySelector(".hc-tutar") as HTMLElement;
    expect(hucre.textContent).toBe("");
    expect(hucre.className).toContain("hc-bos");
  });

  it("says the tariff day once, not per row, and says when a lawyer's confirmation is waiting", () => {
    const { container, rerender } = render(<HesapCetveli sonuc={cetvelSonucu("harc")} />);
    const gun = container.querySelectorAll(".hc-tarife");
    expect(gun.length).toBe(1);
    expect(gun[0]?.textContent).toBe("Tarife günü: 23.11.2026 (hesap günü) · avukat onayı bekliyor");
    expect(container.querySelectorAll(".hc-tablo .hc-tarife").length).toBe(0);
    rerender(<HesapCetveli sonuc={cetvelSonucu("vekalet")} />);
    expect(container.querySelector(".hc-tarife")?.textContent).toBe("Tarife günü: 23.11.2026 (hesap günü)");
    rerender(<HesapCetveli sonuc={cetvelSonucu("faiz-kismi")} />);
    expect(container.querySelector(".hc-tarife")).toBeNull();
  });

  it("says one day once even when several tables were read for it", () => {
    const s = { ...cetvelSonucu("kidem"), tarifeGunleri: ["Tarife günü: 23.11.2026 (hesap günü)", "Tarife günü: 23.11.2026 (hesap günü) · tarife günü: avukat onayı bekliyor"] };
    const { container } = render(<HesapCetveli sonuc={s} />);
    expect(container.querySelectorAll(".hc-tarife").length).toBe(1);
    expect(container.querySelector(".hc-tarife")?.textContent).toBe("Tarife günü: 23.11.2026 (hesap günü) · avukat onayı bekliyor");
  });

  it("carries the temporary-figure note once, in its own line, not among the warnings", () => {
    const harc = cetvelSonucu("harc");
    const not = "Resmî tablo yerine bu hesaba özel değer kullanıldı: Karar ve ilam harcı oranı";
    const s: HesapSonucu = { ...harc, geciciDegerler: ["Karar ve ilam harcı oranı"], uyarilar: [...harc.uyarilar, not] };
    const { container } = render(<HesapCetveli sonuc={s} />);
    expect(container.querySelectorAll(".hc-gecici").length).toBe(1);
    expect(container.querySelector(".hc-gecici")?.textContent).toBe(not);
    expect(container.querySelectorAll(".hc-uyarilar li").length).toBe(harc.uyarilar.length);
    expect((container.textContent ?? "").split(not).length - 1).toBe(1);
  });

  it("draws no compare box without a second scenario, and A · B · Fark of the RESULTS with one", () => {
    const a = cetvelSonucu("harc");
    const { container, rerender } = render(<HesapCetveli sonuc={a} />);
    expect(container.querySelector(".hc-karsi")).toBeNull();
    const b = CETVEL_ORNEKLERI["_harcB"]!.sonuc as HesapSonucu;
    rerender(<HesapCetveli sonuc={a} ad="Bugünkü tablo" karsi={{ ad: "Yeni oran", sonuc: b }} />);
    const kutu = container.querySelector(".hc-karsi") as HTMLElement;
    const basliklar = [...kutu.querySelectorAll(".hc-bas > *")].map((t) => t.textContent);
    expect(basliklar).toEqual(["", "Bugünkü tablo", "Yeni oran", "Fark"]);
    const ilk = kutu.querySelector(".hc-satir:not(.hc-bas)") as HTMLElement;
    expect([...ilk.children].map((t) => t.textContent)).toEqual(["Sonuç", "6.831,00 TL", "17.077,50 TL", "+10.246,50 TL"]);
    // every summary figure of the results is compared, a figure only one side has has no difference
    expect(kutu.querySelectorAll(".hc-satir:not(.hc-bas)").length).toBe(1 + (a.ikinci ? 1 : 0) + a.kalemler.length);
    // a decrease reads with a minus
    rerender(<HesapCetveli sonuc={b} ad="Yeni oran" karsi={{ ad: "Bugünkü tablo", sonuc: a }} />);
    expect(container.querySelector(".hc-karsi .hc-satir:not(.hc-bas) > :last-child")?.textContent).toBe("−10.246,50 TL");
  });

  it("draws the four actions passed in, once each, with one filled button at most, and no other control", () => {
    const { container } = render(<HesapCetveli sonuc={cetvelSonucu("harc")} eylemler={EYLEMLER} yazdir={{ baslik: "Harç hesabı", simdi: new Date("2026-11-26T09:00:00Z") }} />);
    const dugmeler = [...container.querySelectorAll("button")];
    expect(dugmeler.map((d) => d.textContent)).toEqual(["Paragraf olarak kopyala", "Yazdır", "Hesap raporu oluştur", "Dosyaya kaydet"]);
    expect(container.querySelectorAll("button.primary").length).toBe(1);
    expect(screen.getByRole("button", { name: "Dosyaya kaydet" }).className).toContain("primary");
    // two filled buttons asked for: only the first is filled
    cleanup();
    const iki = EYLEMLER.map((e) => ({ ...e, ana: true }));
    const r = render(<HesapCetveli sonuc={cetvelSonucu("harc")} eylemler={iki} yazdir={{ baslik: "Harç hesabı", simdi: new Date() }} />);
    expect(r.container.querySelectorAll("button.primary").length).toBe(1);
  });

  it("with no action passed it has no control at all", () => {
    const { container } = render(<HesapCetveli sonuc={cetvelSonucu("kidem")} />);
    expect(container.querySelectorAll("button, a, input, select, table").length).toBe(0);
  });

  it("prints on A4: the sheet is drawn only while printing, with the table, and carries the tariff day and the warnings", () => {
    const yazdir = vi.fn();
    vi.stubGlobal("print", yazdir);
    const s = cetvelSonucu("harc");
    render(<HesapCetveli sonuc={s} eylemler={EYLEMLER} yazdir={{ baslik: "Harç hesabı", girdiler: [{ ad: "Dava değeri", deger: "100.000,00" }], simdi: new Date("2026-11-26T09:00:00Z") }} />);
    expect(document.querySelector(".hk-yazdir-kok")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    const kok = document.querySelector(".hk-yazdir-kok") as HTMLElement;
    expect(kok.parentElement).toBe(document.body);
    expect(kok.querySelector("h1")?.textContent).toBe("Harç hesabı");
    expect(kok.textContent).toContain("26.11.2026");
    expect(kok.querySelector(".hk-yazdir-buyuk")?.textContent).toBe(s.buyuk);
    expect(kok.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)").length).toBe(s.adimlar.length);
    expect(kok.textContent).toContain("Tarife günü: 23.11.2026 (hesap günü) · avukat onayı bekliyor");
    expect(kok.textContent).toContain("Dava değeri 100.000,00");
    expect(kok.querySelector("button")).toBeNull();
    expect(yazdir).toHaveBeenCalledTimes(1);
  });

  it("a refusal is one calm line with its reason: no figure, no table, no actions", () => {
    for (const [anahtar, metin] of [["_red", /Girdileri tamamlayın/], ["_eksikTablo", /Kıdem tazminatı tavanı/]] as const) {
      const { container, unmount } = render(<HesapCetveli sonuc={CETVEL_ORNEKLERI[anahtar]!.sonuc} eylemler={EYLEMLER} />);
      expect(container.querySelector(".hc-red")?.textContent).toMatch(metin);
      expect(container.querySelector(".hc-buyuk, .hc-tablo, button")).toBeNull();
      unmount();
    }
  });

  it("on a phone a quiet line with the main figure shows while the result is out of view, and is not read twice", () => {
    let gozle: ((g: { isIntersecting: boolean }[]) => void) | undefined;
    vi.stubGlobal("IntersectionObserver", class { constructor(f: (g: { isIntersecting: boolean }[]) => void) { gozle = f; } observe() {} disconnect() {} });
    const { container } = render(<HesapCetveli sonuc={cetvelSonucu("harc")} />);
    expect(container.querySelector(".hc-yapiskan")).toBeNull();
    act(() => gozle?.([{ isIntersecting: false }]));
    const cizgi = container.querySelector(".hc-yapiskan") as HTMLElement;
    expect(cizgi.textContent).toBe("6.831,00 TL");
    expect(cizgi.getAttribute("aria-hidden")).toBe("true");
    act(() => gozle?.([{ isIntersecting: true }]));
    expect(container.querySelector(".hc-yapiskan")).toBeNull();
  });
});

describe("HesapCetveli: all 74 calculators", () => {
  it("renders every golden result without error and shows its main figure", () => {
    expect(CETVEL_KIMLIKLERI.length).toBe(74);
    const eksik: string[] = [];
    for (const id of CETVEL_KIMLIKLERI) {
      try {
        const s = cetvelSonucu(id);
        const { container, unmount } = render(<HesapCetveli sonuc={s} />);
        if (container.querySelector(".hc-buyuk")?.textContent !== s.buyuk || container.querySelectorAll(".hc-tablo .hc-satir:not(.hc-bas)").length !== s.adimlar.length) eksik.push(id);
        unmount();
      } catch {
        eksik.push(id);
        cleanup();
      }
    }
    // the count script (araclar/hesapSayim.mjs, "cetvel-bilesen") reads this file
    const cikti = process.env.HESAP_CETVEL_CIKTI;
    if (cikti) writeFileSync(cikti, JSON.stringify({ n: CETVEL_KIMLIKLERI.length - eksik.length, toplam: 74, eksik }));
    expect(eksik).toEqual([]);
  });

  it("in a table-less summary no figure is drawn twice: the main figure is never also a summary tile", () => {
    for (const id of CETVEL_KIMLIKLERI) {
      const { container, unmount } = render(<HesapCetveli sonuc={cetvelSonucu(id)} />);
      const buyuk = container.querySelector(".hc-buyuk")!.textContent;
      const tiles = [...container.querySelectorAll(".hc-ozet-kutu .hc-ozet-deger")].map((t) => t.textContent);
      expect(tiles, id).not.toContain(buyuk);
      unmount();
    }
  });
});

describe("HesapCetveli: print and phone styles", () => {
  const css = readFileSync("src/ui/gorunum/components.css", "utf8");
  it("the printed ledger keeps its header row and its columns on a wide sheet, rows that do not break, in the sheet that hesapYazdir.css shows alone", () => {
    expect(css).toMatch(/@media print \{[\s\S]*\.hc-kagit \.hc-tablo \.hc-satir \{ display: grid; grid-template-columns: 8mm[^}]*break-inside: avoid;/);
    expect(css).toMatch(/\.hc-kagit \.hc-tablo \.hc-bas \{ display: grid; \}/);
    expect(readFileSync("src/ui/gorunum/hesapYazdir.css", "utf8")).toContain("body:has(> .hk-yazdir-kok) > *:not(.hk-yazdir-kok)");
  });
  it("the amounts are right-aligned tabular figures and the phone line sits above the tab bar", () => {
    expect(css).toMatch(/\.hc-tutar, \.hc-sag \{ text-align: right;/);
    expect(css).toMatch(/\.hc-tablo, \.hc-karsi \{[^}]*font-variant-numeric: tabular-nums/);
    expect(css).toMatch(/\.hc-yapiskan \{ display: block; position: fixed;[^}]*bottom: calc\(76px/);
  });
});

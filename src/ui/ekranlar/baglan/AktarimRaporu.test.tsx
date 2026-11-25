// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AktarimSonucu } from "../../../servis/aktarim";
import { bicimOzeti, KisaListelerSekmesi } from "./AktarimRaporu";

afterEach(cleanup);

/** Only the parts these tabs read; the rest of a real report is not needed here. */
const sonuc = (k: Partial<AktarimSonucu["kisaListeler"]>, rapor: Record<string, unknown> = {}): AktarimSonucu =>
  ({ koleksiyonlar: {}, kisaListeler: { sureler: [], gorevler: [], durusmalar: [], ...k }, rapor: { bicimCevirileri: {}, donusumler: {}, ...rapor } }) as unknown as AktarimSonucu;

describe("Kısa listeler", () => {
  it("each list is a table with the day as GG.AA.YYYY and a link to the dosya", () => {
    render(<KisaListelerSekmesi sonuc={sonuc({ sureler: [{ id: "S-0001", gun: "2026-11-10", ozet: "Cevap süresi", dosya: "D-0001", sorumlu: "AY" }] })} />);
    const tablo = within(screen.getByRole("table", { name: /Süresi son 30 günde dolmuş/ }));
    expect(tablo.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Kayıt", "Gün", "Metin", "Dosya", "Sorumlu"]);
    expect(tablo.getByText("10.11.2026")).toBeTruthy();
    expect(tablo.queryByText("2026-11-10")).toBeNull();
    expect(tablo.getByRole("link", { name: "D-0001" }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(screen.getAllByText("Yok.")).toHaveLength(2);
  });

  it("a long list is searched and paged 50 a page", () => {
    const sureler = Array.from({ length: 120 }, (_, i) => ({ id: `S-${String(i + 1).padStart(4, "0")}`, gun: "2026-11-10", ozet: i === 70 ? "Özel cevap" : "Süre" }));
    render(<KisaListelerSekmesi sonuc={sonuc({ sureler })} />);
    expect(within(screen.getByRole("table", { name: /Süresi son 30 günde/ })).getAllByRole("row")).toHaveLength(51);
    expect(screen.getByText("Sayfa 1 / 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    expect(screen.getByText("Sayfa 2 / 3")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Süresi son 30 günde dolmuş, hâlâ açık süreler: ara/), { target: { value: "özel" } });
    expect(within(screen.getByRole("table", { name: /Süresi son 30 günde/ })).getAllByRole("row")).toHaveLength(2);
    expect(screen.queryByText(/Sayfa \d \//)).toBeNull();
  });
});

describe("Biçim çevirileri", () => {
  it("the kinds carry their Turkish names, never the program's keys", () => {
    const o = bicimOzeti(sonuc({}, { bicimCevirileri: { tarih: 5 }, donusumler: { bag: 1946, secim: 828, sayi: 753, evetHayir: 2 } }));
    expect(o.toplam).toBe(5 + 1946 + 828 + 753 + 2);
    expect(o.metin).toContain("bağlantı 1.946");
    expect(o.metin).toContain("seçim 828");
    expect(o.metin).toContain("sayı 753");
    expect(o.metin).not.toMatch(/\b(bag|secim|sayi|evetHayir) \d/);
  });
});

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HesapGirdileri, girdiAdaylari } from "./HesapGirdileri";
afterEach(cleanup);
const alanlar = [
  { ad: "borc", etiket: "İşlem bedeli", tur: "para" },
  { ad: "onayli", etiket: "Tarife", tur: "para", tablo: {} },
  { ad: "gun", etiket: "Hesap günü", tur: "tarih" },
];
it("keeps official figures out of case input suggestions and reads a late passage", () => {
  const text = "x".repeat(170000) + "\nTarife: 5\nİşlem bedeli: 1.200,75 TL\nHesap günü: 31.02.2030";
  expect(girdiAdaylari(text, alanlar).map((x) => x.value)).toEqual(["1.200,75"]);
});
it("shows conflicting candidates, waits for a source and records the choice", () => {
  const uygula = vi.fn();
  render(<HesapGirdileri alanlar={alanlar} uygula={uygula} />);
  fireEvent.click(screen.getByText("Belgeden girdi öner"));
  fireEvent.change(screen.getByLabelText("Kaynak pasajı"), { target: { value: "İşlem bedeli: 10\nİşlem bedeli: 20" } });
  expect(screen.getAllByText(/Çelişen değer/)).toHaveLength(2);
  expect((screen.getAllByRole("button")[0] as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Belge adı ve sayfa"), { target: { value: "Ek 1 s.4" } });
  fireEvent.click(screen.getAllByRole("button")[1]!);
  expect(uygula).toHaveBeenCalledWith("borc", "20,00", "Ek 1 s.4 · İşlem bedeli: 20");
});

// 16-U-13: legal synonyms and conflicting values
const iskAlanlar = [
  { ad: "giris", etiket: "İşe giriş tarihi", tur: "tarih" },
  { ad: "cikis", etiket: "İşten çıkış tarihi", tur: "tarih" },
  { ad: "brut", etiket: "Aylık giydirilmiş brüt ücret", tur: "para" },
  { ad: "alacak", etiket: "Asıl alacak", tur: "para" },
];
it("understands the legal synonyms: sigorta başlangıcı = işe giriş, son brüt = giydirilmiş brüt, takip çıkışı = asıl alacak", () => {
  const metin = "Sigorta başlangıcı: 05.03.2018\nSigorta çıkışı: 30.06.2024\nSon brüt: 45.000,00 TL\nTakip çıkışı: 120.000,00 TL";
  expect(girdiAdaylari(metin, iskAlanlar).map((x) => [x.alan.ad, x.value])).toEqual([["giris", "2018-03-05"], ["cikis", "2024-06-30"], ["brut", "45.000,00"], ["alacak", "120.000,00"]]);
});

it("a synonym that could mean two fields of the form nominates none (never a guess)", () => {
  const iki = [...iskAlanlar, { ad: "brut2", etiket: "Aylık brüt ücret", tur: "para" }];
  expect(girdiAdaylari("Son brüt: 45.000,00 TL", iki)).toEqual([]);
  // the exact label still works
  expect(girdiAdaylari("Aylık brüt ücret: 45.000,00 TL", iki).map((x) => x.alan.ad)).toEqual(["brut2"]);
});

it("two names of one date with different values are flagged as conflicting, and each row says which field it would fill", () => {
  render(<HesapGirdileri alanlar={iskAlanlar} uygula={vi.fn()} />);
  fireEvent.click(screen.getByText("Belgeden girdi öner"));
  fireEvent.change(screen.getByLabelText("Kaynak pasajı"), { target: { value: "Sigorta başlangıcı: 05.03.2018\nİşe giriş tarihi: 01.04.2018" } });
  expect(screen.getAllByText(/Çelişen değer/)).toHaveLength(2);
  expect(screen.getAllByText(/Sigorta başlangıcı: 05\.03\.2018/).find((e) => e.tagName === "P")?.textContent).toContain("İşe giriş tarihi alanına");
  expect(screen.getAllByRole("status").map((e) => e.textContent).join(" ")).toContain("Aynı girdi için farklı değerler");
});


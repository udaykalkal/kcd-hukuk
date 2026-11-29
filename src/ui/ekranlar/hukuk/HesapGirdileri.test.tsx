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

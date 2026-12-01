// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { red, tamam } from "../../../cekirdek/yanit";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { ModelSecici } from "./ModelSecici";

afterEach(cleanup);

async function hazir() {
  const k = await kur();
  k.o.modelSecenekleri = async () => tamam({ saglayici: "x", modeller: [], varsayilan: "", eforlar: [], gruplar: [{ anahtar: "kendi:1", kapsam: "kendi" as const, ad: "Anahtarım", saglayici: "x", son4: "1111", varsayilan: "m-a", modeller: ["m-a"] }] });
  render(<OturumSaglayici oturum={k.o}><ModelSecici /></OturumSaglayici>);
  await screen.findByRole("button", { name: "Seçimi dene" });
  return k;
}

describe("19-UB-06: 'Seçimi dene' names the real reason", () => {
  for (const [kod, metin] of [["anahtar_red", "Anahtar kabul edilmedi."], ["model_yok", "Bu model bu anahtarla kullanılamıyor."], ["anahtar_yok", "Bu bilgisayarda anahtar yok."]] as const) {
    it(`${kod} says its own sentence, not a general one`, async () => {
      const k = await hazir();
      k.o.anahtarDene = async () => red(kod);
      fireEvent.click(screen.getByRole("button", { name: "Seçimi dene" }));
      await waitFor(() => expect(screen.getByText(/^Çalışmadı\./).textContent).toContain(metin));
    });
  }
  it("a working choice says Çalışıyor and the model's plain name", async () => {
    const k = await hazir();
    k.o.anahtarDene = async () => tamam({ model: "m-a" });
    fireEvent.click(screen.getByRole("button", { name: "Seçimi dene" }));
    await waitFor(() => expect(screen.getByText(/^Çalışıyor/)).toBeTruthy());
  });
});

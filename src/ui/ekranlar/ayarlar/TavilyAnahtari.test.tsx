// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { anahtarKasasiSahte } from "../../../oturum/sahteAnahtarKasasi";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";

afterEach(cleanup);

describe("2.22.3: a Tavily key in Ayarlar", () => {
  it("is added without an address, stands on its own row, opens no model window, and can be removed", async () => {
    const kasa = anahtarKasasiSahte({ yonetici: true });
    const k = await kur({}, undefined, { yonetici: true });
    k.o.anahtarDurumu = kasa.durum;
    k.o.anahtarKoy = kasa.koy;
    k.o.anahtarSil = kasa.sil;
    render(<OturumSaglayici oturum={k.o}><Anahtarlar /></OturumSaglayici>);
    fireEvent.click(await screen.findByRole("button", { name: "Anahtar ekle" }));
    const pencere = screen.getByRole("dialog", { name: "Anahtar ekle" });
    fireEvent.click(within(pencere).getByRole("button", { name: "Ofisin" }));
    fireEvent.change(within(pencere).getByLabelText("Anahtar"), { target: { value: "tvly-deneme-anahtari-000000000001" } });
    fireEvent.change(within(pencere).getByLabelText("Sağlayıcı"), { target: { value: "tavily" } });
    expect(within(pencere).queryByLabelText("Sağlayıcı adresi")).toBeNull();
    expect(pencere.textContent).toContain("Adres gerekmez");
    fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByText("Tavily (web araması)")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.textContent).toContain("Web’de ara");
    fireEvent.click(screen.getByRole("button", { name: "Tavily işlemleri" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Kaldır" }));
    fireEvent.click(screen.getByRole("button", { name: "Evet" }));
    await waitFor(() => expect(screen.queryByText("Tavily (web araması)")).toBeNull());
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { anahtarKasasiSahte } from "../../oturum/sahteAnahtarKasasi";
import { sahteOturum } from "../../oturum/sahteOturum";
import { Anahtarlar } from "../ekranlar/ayarlar/Anahtarlar";
import { OturumSaglayici } from "../kancalar";

afterEach(cleanup);
const ZAI = "0123456789abcdef0123456789abcdef.AbCdEfGh";

function kur(ofis: { ad?: string; saglayici?: string; anahtar: string }[]) {
  const kasa = anahtarKasasiSahte({ yonetici: true, ofis });
  const t = sahteOturum({ kimlik: "ayse@example.test", anahtarKasasi: kasa });
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Anahtarlar />
    </OturumSaglayici>,
  );
  return kasa;
}

describe("Anahtarlar: any provider, and the short question that is never automatic", () => {
  it("a key that cannot be tried for free offers 'Kısa bir soruyla dene'; nothing is sent until the explicit second click, after the cost sentence", async () => {
    const kasa = kur([{ ad: "Z.AI", saglayici: "zai", anahtar: ZAI }]);
    fireEvent.click(await screen.findByRole("button", { name: "Z.AI işlemleri" }));
    fireEvent.click(await screen.findByText("Kısa bir soruyla dene"));
    expect(await screen.findByText(/gerçek bir istek gönderir/)).toBeTruthy();
    expect(screen.getByText(/ücret alabilir/)).toBeTruthy();
    expect(kasa.cagri.some((c) => c.startsWith("dene:"))).toBe(false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
    });
    await waitFor(() => expect(kasa.cagri.some((c) => c.startsWith("dene:") && c.endsWith(":kisa"))).toBe(true));
    expect((await screen.findAllByText("Çalışıyor")).length).toBeGreaterThan(0);
  });

  it("a key that CAN be tried for free is not offered the short question", async () => {
    kur([{ ad: "Nvidia", saglayici: "nvidia", anahtar: "nvapi-deneme-anahtari-000000002-WXYZ" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Nvidia işlemleri" }));
    await screen.findByText("Dene");
    expect(screen.queryByText("Kısa bir soruyla dene")).toBeNull();
  });

  it("'Başka' asks for the address with an example; an address without a model list then asks for a model name and keeps 'Henüz denenmedi'", async () => {
    const kasa = kur([]);
    fireEvent.click(await screen.findByRole("button", { name: "Anahtar ekle" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ofisin" }));
    fireEvent.change(screen.getByLabelText("Sağlayıcı"), { target: { value: "diger" } });
    expect((screen.getByLabelText("Sağlayıcı adresi") as HTMLInputElement).placeholder).toMatch(/^https:\/\/…\/v1$/);
    expect(screen.queryByLabelText("Model adı")).toBeNull();
    fireEvent.change(screen.getByLabelText("Anahtar"), { target: { value: "baska-saglayici-anahtari-0000000001" } });
    fireEvent.change(screen.getByLabelText("Sağlayıcı adresi"), { target: { value: "https://listesiz.ornek.com/v1/chat/completions" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    });
    expect(await screen.findByText(/model listesi vermiyor/)).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Model adı"), { target: { value: "yazilan-model" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    });
    expect(await screen.findByText(/model listesi yok/)).toBeTruthy();
    expect(kasa.cagri.filter((c) => c.startsWith("koy:")).length).toBe(2); // the first answered "model_gerek", nothing was stored
    expect((await screen.findAllByText("Henüz denenmedi")).length).toBeGreaterThan(0);
  });
});

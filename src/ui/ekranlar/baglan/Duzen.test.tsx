// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { ListeKarti } from "../../ds";
import { DuzenPaneli } from "./Duzen";

afterEach(cleanup);

async function ac(secim = true) {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  if (secim) await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(
    <OturumSaglayici oturum={t.oturum}>
      <ListeKarti etiket="Araçlar"><DuzenPaneli /></ListeKarti>
    </OturumSaglayici>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Tablo düzeni/ }));
  return t;
}

describe("Tablo düzeni panel", () => {
  it("is not there before a connection", async () => {
    const t = sahteOturum();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <ListeKarti etiket="Araçlar"><DuzenPaneli /></ListeKarti>
      </OturumSaglayici>,
    );
    expect(screen.queryByRole("button", { name: /Tablo düzeni/ })).toBeNull();
  });

  it("shows the plan with counts and writes nothing", async () => {
    const t = await ac();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tablo düzenini denetle" }));
    });
    const durum = (await screen.findAllByText(/adım yapılacak/))[0] as HTMLElement;
    expect(durum.textContent).toMatch(/\d+ adım yapılacak · \d+ yalnız kaydedilecek/);
    expect(t.sheets.yapiOku("dosyaListesiId0000001").meta["kcd-duzen"]).toBeUndefined();
  });

  it("asks the chosen person to type their own short name, then reports every step", async () => {
    const t = await ac();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tablo düzenini denetle" }));
    });
    // the files, the confirmation and the result are in the same window
    const kutu = await screen.findByLabelText(/Onaylamak için kısa adınızı yazın \(AY\)/);
    fireEvent.change(kutu, { target: { value: "SK" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Güncelle" }));
    });
    expect((await screen.findByRole("alert")).textContent).toContain("Onaylamak için bir kez daha basın");
    fireEvent.change(screen.getByLabelText(/Onaylamak için kısa adınızı yazın/), { target: { value: "AY" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Güncelle" }));
    });
    const sonuc = await screen.findByRole("list", { name: "Düzen sonucu" });
    await waitFor(() => expect(sonuc.textContent).toContain("dosya.etiketler@davalar"));
    expect(sonuc.textContent).not.toContain("yapılamadı");
    expect(t.sheets.yapiOku("dosyaListesiId0000001").meta["kcd-duzen"]).toContain("dosya.etiketler@davalar");
  });

  it("asks to choose the person first when none is chosen", async () => {
    await ac(false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tablo düzenini denetle" }));
    });
    expect(await screen.findByText(/önce kimin çalıştığını seçin/)).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Düzen onayı" })).toBeNull();
  });
});

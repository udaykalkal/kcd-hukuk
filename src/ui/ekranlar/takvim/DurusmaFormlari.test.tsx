// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { YeniBaglam } from "../../app/yeniBaglam";
import { OturumSaglayici } from "../../kancalar";
import { SonucFormu } from "./DurusmaFormlari";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("Duruşma sonucu keeps the dosya of the hearing", () => {
  it("result 'Ara karar' on a hearing of D-0001 opens the deadline form on D-0001", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-20", saat: "10:30", sekil: "Fiziki", kuskuOnay: true });
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const kayitNo = String(g[1]?.[0] ?? "");
    expect(kayitNo).not.toBe("");
    const ac = vi.fn();
    const kapat = vi.fn();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <YeniBaglam.Provider value={{ ac }}>
          <SonucFormu kayitNo={kayitNo} onKapat={kapat} />
        </YeniBaglam.Provider>
      </OturumSaglayici>,
    );
    const f = await screen.findByRole("form", { name: "Duruşma sonucu" });
    fireEvent.click(within(f).getByRole("radio", { name: "Ara karar" }));
    fireEvent.change(within(f).getByLabelText("Kısa özet"), { target: { value: "Bilirkişi raporu için süre verildi" } });
    fireEvent.click(within(f).getByRole("button", { name: /Kaydet/ }));
    const adim = await screen.findByRole("group", { name: "Sonraki adım" });
    fireEvent.click(within(adim).getByRole("button", { name: "Süre ekle" }));
    await waitFor(() => expect(ac).toHaveBeenCalledWith("Süre", { dosya: "D-0001" }));
    // an interim ruling often needs both: the offer stays under the Yeni window until the lawyer says it is done (05.12.2026)
    expect(kapat).not.toHaveBeenCalled();
    fireEvent.click(within(adim).getByRole("button", { name: "Görev ekle" }));
    expect(ac).toHaveBeenCalledWith("Görev", { dosya: "D-0001" });
    expect(within(adim).queryByRole("button", { name: "Gerekmiyor" })).toBeNull();
    fireEvent.click(within(adim).getByRole("button", { name: "Bitti" }));
    expect(kapat).toHaveBeenCalledTimes(1);
  });
});

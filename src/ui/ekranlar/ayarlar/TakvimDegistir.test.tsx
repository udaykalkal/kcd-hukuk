// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { anahtarKasasiSahte } from "../../../oturum/sahteAnahtarKasasi";
import { SAHTE_BAGLANTI_DOSYASI as BAG, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { sahteTakvimKatmani } from "../../../oturum/sahteTakvimKatmani";
import { OturumSaglayici } from "../../kancalar";
import { TakvimSatiri } from "./TakvimKarti";

afterEach(cleanup);

async function ac(yonetici = true) {
  const t = sahteOturum({ anahtarKasasi: anahtarKasasiSahte({ yonetici }) });
  // two hearings ahead: the fake layer types one of them into the real calendar by hand
  const g = t.sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR")[0] as string[];
  [["E-0001", "01.12.2099", "09:30"], ["E-0002", "02.12.2099", "10:00"]].forEach(([no, tarih, saat], i) => {
    for (const [baslik, v] of [["KCD NO", no], ["TARİH", tarih], ["SAAT", saat], ["DOSYA KCD NO", "D-0001"]] as const) t.sheets.elleYaz(SAHTE_DOSYA.durusma as string, "DURUŞMALAR", i + 2, g.indexOf(baslik) + 1, v as string);
  });
  sahteTakvimKatmani(t.sheets, t.takvim);
  await t.oturum.dosyaSec(BAG);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(
    <OturumSaglayici oturum={t.oturum}>
      <TakvimSatiri />
    </OturumSaglayici>,
  );
  return t;
}
const dugme = (ad: string) => screen.getByRole("button", { name: ad });
const tablo = (t: Awaited<ReturnType<typeof ac>>) => JSON.stringify(t.sheets.hucreler(BAG, "TAKVİMLER"));

describe("Ayarlar › Ofis › Takvimleri değiştir", () => {
  it("is not offered to a member", async () => {
    await ac(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: "Takvimleri değiştir" })).toBeNull();
  });

  it("choose, preview, confirm: nothing is written before the confirmation, which a double press sends once", async () => {
    const t = await ac();
    const once = tablo(t);
    fireEvent.click(await screen.findByRole("button", { name: "Takvimleri değiştir" }));
    const secim = await screen.findByRole("combobox", { name: "KCD · Duruşma takvimi" });
    expect(within(secim).getAllByRole("option").map((x) => x.textContent)).toEqual(["Takvim yok", "Deneme takvimi", "Deneme takvimi (görev)", "Başka büro takvimi", "Büro duruşma takvimi", "Büro yapılacaklar"]);
    fireEvent.change(secim, { target: { value: "asil.durusma@group.calendar.example.test" } });
    expect(screen.getByText(/Seçildiği için o bağlantı kaldırılır/)).toBeTruthy();
    fireEvent.click(dugme("Önizle"));
    await screen.findByRole("list", { name: "Takvimde girişi olmayan kayıtlar" });
    expect(tablo(t)).toBe(once);
    const kutular = screen.getAllByRole("checkbox", { name: /^Takvime ekle:/ }) as HTMLInputElement[];
    expect(kutular.map((k) => k.checked)).toEqual([false, true]);
    for (const k of kutular) {
      const satir = k.closest("li") as HTMLElement;
      expect((k as HTMLInputElement).checked).toBe(!within(satir).queryByText(/^Takvimde var/));
    }
    fireEvent.click(dugme("Devam"));
    expect(screen.getByText(/Onaylarsanız takvimler aşağıdaki gibi değişir/)).toBeTruthy();
    expect(tablo(t)).toBe(once);
    const onay = dugme("Onayla ve uygula");
    fireEvent.click(onay);
    fireEvent.click(onay);
    await waitFor(() => expect(screen.getByText(/Takvimler değiştirildi/)).toBeTruthy());
    expect(t.sheets.hucreler(BAG, "TAKVİMLER")[1]?.[2]).toBe("asil.durusma@group.calendar.example.test");
    expect(screen.queryByText(/zaten sürüyor/)).toBeNull();
  });

  it("when the calendars can not be read there is no way to confirm", async () => {
    const t = await ac();
    fireEvent.click(await screen.findByRole("button", { name: "Takvimleri değiştir" }));
    await screen.findByRole("combobox", { name: "KCD · Duruşma takvimi" });
    t.takvim.gorunenler = async () => ({ ok: false, kod: "baglanti_yok" });
    fireEvent.click(dugme("Önizle"));
    expect(await screen.findByText(/Takvimler okunmadan değişiklik yapılamaz/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Devam" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Onayla ve uygula" })).toBeNull();
  });
});

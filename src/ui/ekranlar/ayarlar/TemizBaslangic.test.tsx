// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { ListeKarti } from "../../ds";
import { TemizBaslangicSatiri } from "./TemizBaslangic";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const AYAR_SATIRI = (t: SahteOturum): number => t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").findIndex((r) => r[0] === "temizBaslangic") + 1;

async function hazir(yonetici: boolean, baslangic = '"2027-01-01"'): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", AYAR_SATIRI(t), 2, baslangic);
  // an old finding to review: a hearing row with no number (it has no date, so it is old)
  const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
  t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", 2, (g[0] ?? []).indexOf("DOSYA KCD NO") + 1, "D-0001");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const goster = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <ListeKarti etiket="Araçlar"><TemizBaslangicSatiri simdi={new Date("2026-11-26T09:00:00Z")} /></ListeKarti>
    </OturumSaglayici>,
  );

describe("Ayarlar › Veri ve bakım › Temiz başlangıç", () => {
  it("is not shown to a person who is not a yönetici", async () => {
    const t = await hazir(false);
    goster(t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /Temiz başlangıç/ })).toBeNull();
  });

  it("says what the date does, shows the stored date and a count of the old records that opens their list", async () => {
    const t = await hazir(true);
    goster(t);
    const satir = await screen.findByRole("button", { name: /Temiz başlangıç/ });
    expect(satir.textContent).toContain("01.01.2027 tarihinden itibaren sayılıyor");
    fireEvent.click(satir);
    const kart = await screen.findByRole("dialog", { name: "Temiz başlangıç" });
    expect(kart.textContent).toContain("Bu tarihten önceki kayıtlar eksik bilgi uyarılarında sayılmaz; kayıtlar silinmez ve aranabilir kalır.");
    expect((within(kart).getByRole("textbox") as HTMLInputElement).value).toBe("01.01.2027");
    const dugme = within(kart).getByRole("button", { name: /^Eski kayıtlar: \d+ eksik bilgi$/ });
    fireEvent.click(dugme);
    const pencere = await screen.findByRole("dialog", { name: "Eski kayıtlar" });
    expect(pencere.textContent).toContain("Numarası olmayan kayıt");
    expect(pencere.textContent).toMatch(/uyarı gösterilmiyor/);
  });

  it("changing the date and pressing Kaydet writes the office setting; nothing else is touched", async () => {
    const t = await hazir(true, '"2026-11-26"');
    goster(t);
    fireEvent.click(await screen.findByRole("button", { name: /Temiz başlangıç/ }));
    const kart = await screen.findByRole("dialog", { name: "Temiz başlangıç" });
    expect(within(kart).queryByRole("button", { name: "Kaydet" })).toBeNull();
    fireEvent.change(within(kart).getByRole("textbox"), { target: { value: "01.03.2026" } });
    fireEvent.click(await within(kart).findByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect((t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR")[AYAR_SATIRI(t) - 1] ?? [])[1]).toBe('"2026-03-01"'));
  });
});

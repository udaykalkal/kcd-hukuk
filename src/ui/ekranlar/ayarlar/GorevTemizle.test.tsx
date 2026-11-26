// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { GorevTemizleKarti } from "./GorevTemizle";

const UYG = SAHTE_DOSYA.uygulama ?? "";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const SATIRLAR: string[][] = [
  ["G-0101-k1", "Açık", "", "", "17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)"],
  ["G-0102-k1", "Açık", "", "", "17/11/2026 09:25 duruşma hazırlığı"],
  ["G-0103-k1", "Açık", "2026-12-01", "", "Bilirkişi raporunu oku (Drive incelemesi — kontrol edin)"],
  ["G-0104-k1", "Açık", "2026-11-21", "", "20.11.2026 Keşif için yer görme"],
];

async function hazir(yonetici: boolean, satirlar: string[][] = SATIRLAR): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  satirlar.forEach((r, i) => r.forEach((v, c) => v !== "" && t.sheets.elleYaz(UYG, "GÖREVLER", i + 2, c + 1, v)));
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const kart = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><ListeKarti etiket="Yönetim araçları"><GorevTemizleKarti /></ListeKarti></OturumSaglayici>);
const baslik = (t: SahteOturum, i: number) => (t.sheets.hucreler(UYG, "GÖREVLER")[i + 1] ?? [])[4] ?? "";

describe("İçe aktarılan görevleri düzenle", () => {
  it("is not shown to a person who is not a yönetici", async () => {
    const t = await hazir(false);
    kart(t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /İçe aktarılan görevleri düzenle/ })).toBeNull();
  });

  it("the card counts the görev; the window shows the counts, Önce | Sonra | Gün, and ticks every row except the one to look at", async () => {
    const t = await hazir(true);
    kart(t);
    const k = await screen.findByRole("button", { name: /İçe aktarılan görevleri düzenle/ });
    expect(within(k).getByText("4 görev")).toBeTruthy();
    fireEvent.click(k);
    const p = await screen.findByRole("dialog", { name: "İçe aktarılan görevleri düzenle" });
    const ozet = within(p).getByRole("region", { name: "Özet" });
    expect(within(ozet).getByText("düzenlenecek görev").nextSibling?.textContent).toBe("4");
    expect(within(ozet).getByText("kontrol edilecek").nextSibling?.textContent).toBe("1");
    expect(within(ozet).getByText("tamamlandı önerisi").nextSibling?.textContent).toBe("1");
    expect(within(ozet).getByText("gün başlıktan alınacak")).toBeTruthy();
    expect(within(p).queryByText(/çıkarılacak/)).toBeNull();
    expect(within(p).getByText("Eski başlık görevin notunda kalır; tiki kaldırılan görev değişmez.")).toBeTruthy();
    const tablo = within(p).getByRole("table", { name: "Düzenlenecek görevler" });
    expect(within(tablo).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Seç", "Önce", "Sonra", "Gün"]);
    expect(within(tablo).getByText("17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)")).toBeTruthy();
    expect(within(tablo).getByText("17.11.2026 11:15")).toBeTruthy();
    expect((within(tablo).getByRole("checkbox", { name: "Cevap dilekçesi hazırlanacak görevini seç" }) as HTMLInputElement).checked).toBe(true);
    expect((within(tablo).getByRole("checkbox", { name: "Keşif için yer görme görevini seç" }) as HTMLInputElement).checked).toBe(false);
    // the "tamamlandı" option is a separate tick and starts unticked
    expect((within(tablo).getByRole("checkbox", { name: "Tamamlandı olarak işaretle" }) as HTMLInputElement).checked).toBe(false);
    expect(within(p).getByRole("button", { name: "Seçilenleri uygula (3)" })).toBeTruthy();
    // search
    fireEvent.change(within(p).getByRole("searchbox", { name: "Görevler: ara" }), { target: { value: "bilirkişi" } });
    expect(within(p).queryByText("Cevap dilekçesi hazırlanacak")).toBeNull();
    expect(within(p).getByText("Bilirkişi raporunu oku", { selector: "td" })).toBeTruthy();
  });

  it("asks once, writes the ticked rows into the sheet, keeps the old title in the note, and Geri al restores them; no row is removed", async () => {
    const t = await hazir(true);
    kart(t);
    fireEvent.click(await screen.findByRole("button", { name: /İçe aktarılan görevleri düzenle/ }));
    const p = await screen.findByRole("dialog", { name: "İçe aktarılan görevleri düzenle" });
    fireEvent.click(within(p).getByRole("checkbox", { name: "Tamamlandı olarak işaretle" }));
    fireEvent.click(within(p).getByRole("button", { name: "Seçilenleri uygula (3)" }));
    expect(baslik(t, 0)).toContain("17.11.2026");
    fireEvent.click(within(p).getByRole("button", { name: "Evet, uygula" }));
    await waitFor(() => expect(within(p).getByText("Kaydedildi: 3 görev düzenlendi.")).toBeTruthy());
    const g = t.sheets.hucreler(UYG, "GÖREVLER");
    expect(g).toHaveLength(5);
    expect(baslik(t, 0)).toBe("Cevap dilekçesi hazırlanacak");
    expect(g[1]?.[2]).toBe("2026-11-17");
    expect(g[1]?.[3]).toBe("11:15");
    expect(g[1]?.[13]).toBe("Önceki başlık: 17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)");
    expect(g[2]?.[1]).toBe("Tamamlandı");
    // the row that needed a look is untouched
    expect(baslik(t, 3)).toBe("20.11.2026 Keşif için yer görme");
    fireEvent.click(within(p).getByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(within(p).getByText("Geri alındı.")).toBeTruthy());
    expect(baslik(t, 0)).toBe("17.11.2026 11:15 Cevap dilekçesi hazırlanacak (Drive incelemesi — kontrol edin)");
    expect(t.sheets.hucreler(UYG, "GÖREVLER")[2]?.[1]).toBe("Açık");
    expect(t.sheets.hucreler(UYG, "GÖREVLER")).toHaveLength(5);
  });

  it("with nothing to clean the card says so and the window shows the empty state", async () => {
    const t = await hazir(true, [["G-0101-k1", "Açık", "", "", "Dilekçe hazırla"]]);
    kart(t);
    const k = await screen.findByRole("button", { name: /İçe aktarılan görevleri düzenle/ });
    expect(within(k).getByText("Düzenlenecek görev yok")).toBeTruthy();
    fireEvent.click(k);
    const p = await screen.findByRole("dialog", { name: "İçe aktarılan görevleri düzenle" });
    expect(within(p).getByText("Düzenlenecek görev yok.")).toBeTruthy();
    expect((within(p).getByRole("button", { name: "Seçilenleri uygula (0)" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

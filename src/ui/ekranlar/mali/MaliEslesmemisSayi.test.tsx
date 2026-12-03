// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#mali";
});
afterEach(() => { cleanup(); localStorage.clear(); });

const MASRAF = SAHTE_DOSYA.masraf ?? "";
type Satir = readonly [no: string, tarih: string, ad: string, aciklama: string, tutar: string, durum?: string];

async function hazir(baslangic: string | null, satirlar: readonly Satir[]): Promise<SahteOturum> {
  const t = sahteOturum();
  if (baslangic) {
    const a = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", a.findIndex((r) => r[0] === "temizBaslangic") + 1, 2, `"${baslangic}"`);
  }
  satirlar.forEach(([no, tarih, ad, aciklama, tutar, durum], i) => {
    const s = i + 4;
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 1, no);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 2, tarih);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 4, ad);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 6, aciklama);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 9, tutar);
    if (durum) t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 17, durum);
  });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);

/** The line "Masrafta N eşleşmemiş · tüm yıllar" in the banner window, then the window it opens: the number of records it lists. */
async function sayilar(): Promise<{ satir: number; bos: boolean; chip: number }> {
  fireEvent.click(await screen.findByRole("button", { name: /Gözden geçir ›$/ }));
  const bag = await screen.findByRole("link", { name: /^Masrafta \d+ eşleşmemiş · tüm yıllar$/ });
  const N = Number(/(\d+)/.exec(bag.textContent ?? "")?.[1]);
  fireEvent.click(bag);
  const pencere = await screen.findByRole("dialog", { name: "Eşleşmemiş masraf" });
  await waitFor(() => expect(pencere.textContent).toBeTruthy());
  const bos = within(pencere).queryByText("Eşleşmemiş kayıt yok.") !== null;
  const chip = within(pencere).queryByRole("button", { name: /^Masraf \(\d+\)$/ });
  return { satir: N, bos, chip: chip ? Number(/\((\d+)\)/.exec(chip.textContent ?? "")?.[1]) : 0 };
}

describe("2.22.2 item 2: a line with N opens a window with N", () => {
  const SENARYOLAR: [string, string | null, readonly Satir[]][] = [
    ["her kayıt adsız, başlangıç tarihi eskiye alınmış", "2026-01-01", [["X-0301-a", "06.11.2026", "", "Konya 3. İcra Müdürlüğü 2026/10435 Esas · Tebligat masrafı", "373,10"], ["X-0302-b", "07.11.2026", "", "Tebligat masrafı", "373,10"]]],
    ["tarihsiz kayıtlar (yalnız ay)", null, [["X-0311-a", "", "Kurgu Holding", "Harç", "10,00"], ["X-0312-b", "01.12.2026", "Kurgu Holding", "Posta", "20,00"]]],
    ["iptal edilmiş ve silinmiş satırlar", null, [["X-0321-a", "01.12.2026", "Kurgu Holding", "Harç", "10,00", "İptal"], ["X-0322-b", "02.12.2026", "Modavizyon", "Posta", "20,00", "Silindi"], ["X-0323-c", "03.12.2026", "Modavizyon", "Posta", "25,00"]]],
  ];
  for (const [ad, bas, satirlar] of SENARYOLAR) {
    it(`${ad}: the window lists exactly what the line counts`, async () => {
      ac(await hazir(bas, satirlar));
      const r = await sayilar();
      expect(r.satir).toBeGreaterThan(0);
      expect(r.bos).toBe(false);
      expect(r.chip).toBe(r.satir);
    });
  }
});

describe("2.22.2 item 2: with nothing new, no line is drawn and the old records stay one press away", () => {
  it("a clean start date after every record: no 'Masrafta N' line (the count is the list's own function)", async () => {
    ac(await hazir("2027-06-01", [["X-0331-a", "01.12.2026", "Kurgu Holding", "Harç", "10,00"]]));
    await screen.findByRole("tab", { name: "Özet" });
    expect(screen.queryByRole("link", { name: /^Masrafta \d+ eşleşmemiş/ })).toBeNull();
  });
});

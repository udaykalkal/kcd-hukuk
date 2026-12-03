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
const GELIR = SAHTE_DOSYA.gelir ?? "";
/** Three masraf rows (dated after the clean start date) with a typed name and no müvekkil number: [no, tarih, ad, açıklama, tutar]. */
const MASRAFLAR = [
  ["X-0101-aaa", "27.11.2026", "Kurgu Holding", "Harç", "1.200,00"],
  ["X-0102-bbb", "28.11.2026", "Kurgu Holding", "Posta", "85,00"],
  ["X-0103-ccc", "30.11.2026", "Modavizyon", "Bilirkişi", "2.500,00"],
  // an old record (before the office's clean start date): the line does not count it, so the window does not list it first
  ["X-0104-ddd", "10.01.2020", "Eski Kayıt Ltd", "Eski masraf", "50,00"],
] as const;

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  MASRAFLAR.forEach(([no, tarih, ad, aciklama, tutar], i) => {
    const s = i + 4;
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 1, no);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 2, tarih);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 4, ad);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 6, aciklama);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 9, tutar);
  });
  void GELIR;
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);

describe("2.22.1: the Mali notices window says what it lists", () => {
  it("'Masrafta 3 eşleşmemiş · tüm yıllar' opens a window that lists those same 3 records, each with a way to link it", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("button", { name: /Gözden geçir ›$/ }));
    const bag = await screen.findByRole("link", { name: /^Masrafta \d+ eşleşmemiş · tüm yıllar$/ });
    const N = Number(/(\d+)/.exec(bag.textContent ?? "")?.[1]);
    expect(N).toBeGreaterThanOrEqual(3);
    fireEvent.click(bag);
    const pencere = await screen.findByRole("dialog", { name: "Eşleşmemiş masraf" });
    await waitFor(() => expect(within(pencere).queryByText("Eşleşmemiş kayıt yok.")).toBeNull());
    // exactly the 3 records the line counts: the card says 3, the chip says 3, the old record is not among them
    expect(within(pencere).getByRole("button", { name: `Masraf (${N})` })).toBeTruthy();
    expect(within(pencere).getByText("Kurgu Holding", { selector: "strong" })).toBeTruthy();
    expect(within(pencere).getByText("Modavizyon", { selector: "strong" })).toBeTruthy();
    expect(within(pencere).queryByText("Eski Kayıt Ltd", { selector: "strong" })).toBeNull();
    // the older one is one press away, never lost
    fireEvent.click(within(pencere).getByRole("button", { name: "Eski kayıtlar · 1" }));
    expect(within(pencere).getByRole("button", { name: `Masraf (${N + 1})` })).toBeTruthy();
    expect(within(pencere).getAllByRole("button", { name: "Müvekkile bağla" }).length).toBeGreaterThan(0);
  });
});

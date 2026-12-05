// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

/**
 * 20-UB-01 (the owner's rule: all of the catalogue, not two): every one of the 74 calculators is opened from a file of the
 * fitting kind of the made-up office. Each must open without an error, show the one way back to the file, and show its form.
 * With HESAP_YOLCULUK_CIKTI set it writes the count `araclar/hesapSayim.mjs` prints.
 */
beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  location.hash = "";
});

type Tur = "icra" | "dava" | "sorusturma" | "arabuluculuk";
const DOSYA: Record<Tur, string> = { icra: "İ-0901", dava: "D-0901", sorusturma: "S-0901", arabuluculuk: "A-0901" };

/** The kind of file each calculator is used on (the file's own menu offers the same pairs). */
function dosyaTuru(id: string, grup: string): Tur {
  if (id === "arabuluculuk-dilimli") return "arabuluculuk";
  if (id === "icra-paketi") return "icra";
  if (grup === "Ceza") return "sorusturma";
  if (grup === "İcra ve iflas" || id === "faiz-kismi" || id === "kamu-gecikme") return "icra";
  return "dava";
}

/** Writes one row of a list tab of the made-up office under its own header (a header that is missing is added). */
function satirYaz(t: SahteOturum, sekme: string, deger: Record<string, string>): void {
  const d = SAHTE_DOSYA.dosya ?? "";
  const tablo = t.sheets.hucreler(d, sekme) as string[][];
  const baslik = [...(tablo[0] ?? [])];
  const satir = Math.max(tablo.length, 1) + 1;
  for (const [ad, v] of Object.entries(deger)) {
    let s = baslik.findIndex((b) => b.trim() === ad) + 1;
    if (s === 0) {
      baslik.push(ad);
      s = baslik.length;
      t.sheets.elleYaz(d, sekme, 1, s, ad);
    }
    t.sheets.elleYaz(d, sekme, satir, s, v);
  }
}

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  satirYaz(t, "İCRA", { "KCD NO": DOSYA.icra, MÜVEKKİL: "Kurgu Ltd", "TAKİP TARİHİ": "12.11.2026", "ALACAK TUTARI": "120.000,00 TL", "KARŞI TARAF": "Ece İnşaat" });
  satirYaz(t, "DAVALAR", { "KCD NO": DOSYA.dava, MÜVEKKİL: "Kurgu Ltd", "DAVA TARİHİ": "03.03.2026", "DAVA DEĞERİ": "250.000,00", MAHKEME: "İstanbul 3. Asliye Hukuk Mahkemesi", DURUM: "Derdest" });
  satirYaz(t, "SORUŞTURMA", { "KCD NO": DOSYA.sorusturma, MÜVEKKİL: "Kurgu Ltd", "SORUŞTURMA NO": "2026/55", DURUM: "Derdest" });
  satirYaz(t, "ARABULUCULUK", { "KCD NO": DOSYA.arabuluculuk, MÜVEKKİL: "Kurgu Ltd", DURUM: "Derdest" });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("20-UB-01: all 74 calculators, opened from a file", () => {
  it("each opens with no error, the way back to its file in the header once, and its form", async () => {
    const konsol = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const t = await hazir();
    const tum = hesapKatalogu();
    const liste = tum.filter((h) => !h.paket);
    expect(liste.length).toBe(74);
    expect(tum.filter((h) => h.paket).length).toBe(3);
    location.hash = `#hukuk?s=hesap&modul=${liste[0]?.id}&dosya=${encodeURIComponent(DOSYA[dosyaTuru(liste[0]?.id ?? "", liste[0]?.grup ?? "")])}`;
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    const acilan: string[] = [];
    const hatalar: string[] = [];
    for (const h of tum) {
      const no = DOSYA[dosyaTuru(h.id, h.grup)];
      location.hash = `#hukuk?s=hesap&modul=${h.id}&dosya=${encodeURIComponent(no)}`;
      // the entry that is left is the file's, as when its menu opens the calculator ("Back" leads there)
      fireEvent(window, new HashChangeEvent("hashchange", { oldURL: `${location.origin}/#dosyalar?k=${encodeURIComponent(no)}`, newURL: location.href }));
      try {
        const sayfa = await screen.findByRole("region", { name: h.ad }, { timeout: 4000 });
        const geri = within(sayfa).getAllByRole("link").filter((a) => a.textContent?.includes(no));
        if (geri.length !== 1) throw new Error(`the way back to ${no} is shown ${geri.length} times`);
        if (within(sayfa).queryByRole("button", { name: "← Hesaplamalar" })) throw new Error("two ways back");
        if (!sayfa.querySelector("input, select, textarea")) throw new Error("no form");
        if (sayfa.querySelector("[role=alert]")) throw new Error("an error is shown");
        acilan.push(h.id);
      } catch (e) {
        hatalar.push(`${h.id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
    }
    if (process.env.HESAP_YOLCULUK_CIKTI) writeFileSync(process.env.HESAP_YOLCULUK_CIKTI, JSON.stringify({ n: acilan.filter((i) => liste.some((h) => h.id === i)).length, toplam: 74, eksik: liste.map((h) => h.id).filter((i) => !acilan.includes(i)), paket: { n: acilan.filter((i) => !liste.some((h) => h.id === i)).length, toplam: 3, eksik: tum.filter((h) => h.paket).map((h) => h.id).filter((i) => !acilan.includes(i)) } }));
    expect(hatalar).toEqual([]);
    expect(acilan.length).toBe(77);
    await waitFor(() => expect(konsol).not.toHaveBeenCalled());
    konsol.mockRestore();
  }, 180_000);
});

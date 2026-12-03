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
const DOSYA = SAHTE_DOSYA.dosya ?? "";
const ACIKLAMA = "Konya 3. İcra Müdürlüğü 2026/10435 Esas · Tebligat masrafı";

/**
 * 2.22.2 item 1, the owner's situation: masraf records dated 06.11.2026 with a court and esas in their words and 373,10 TL, tied to no
 * file; the files of the office hold that court and esas (and one that does not).
 */
async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  // the clean start date is earlier than the records, as in her office
  const a = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", a.findIndex((r) => r[0] === "temizBaslangic") + 1, 2, '"2026-01-01"');
  // D-0001 (Kurgu Ltd, M-0001) is the Konya icra file; D-0002 another court
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 11, "Konya 3. İcra Müdürlüğü");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 12, "2026/10435");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 3, 11, "İstanbul 5. Asliye Hukuk Mahkemesi");
  t.sheets.elleYaz(DOSYA, "DAVALAR", 3, 12, "2024/77");
  ["X-0201-aaa", "X-0202-bbb"].forEach((no, i) => {
    const s = i + 4;
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 1, no);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 2, "06.11.2026");
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 6, ACIKLAMA);
    t.sheets.elleYaz(MASRAF, "MASRAF DEFTERİ", s, 9, "373,10");
  });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);

describe("2.22.2 item 1: 'Dosyaya bağla' opens a file picker and links", () => {
  it("clicking it opens a picker that offers the file with the same court and esas first; choosing it links the record, says so, and the record leaves the list", async () => {
    ac(await hazir());
    fireEvent.click(await screen.findByRole("button", { name: /Gözden geçir ›$/ }));
    const liste = await screen.findByRole("dialog", { name: "Dosyaya bağlanmamış kayıtlar" });
    const once = within(liste).getAllByRole("button", { name: "Dosyaya bağla" }).length;
    expect(once).toBeGreaterThanOrEqual(2);
    fireEvent.click(within(liste).getAllByRole("button", { name: "Dosyaya bağla" })[0] as HTMLElement);
    // something happened: a picker of files, with the record it is for
    const secici = await screen.findByRole("dialog", { name: "Dosyaya bağla" });
    expect(within(secici).getByText(/373,10/)).toBeTruthy();
    const alan = within(secici).getByRole("combobox", { name: "Dosya" });
    fireEvent.focus(alan);
    fireEvent.keyDown(alan, { key: "ArrowDown" });
    const secenekler = within(secici).getAllByRole("option");
    expect(secenekler[0]?.textContent).toContain("D-0001"); // the Konya file is the first offer
    expect(secenekler[0]?.textContent).toMatch(/mahkeme ve esas uyuyor/i);
    fireEvent.click(secenekler[0] as HTMLElement);
    fireEvent.click(within(secici).getByRole("button", { name: "Bağla" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Dosyaya bağla" })).toBeNull());
    // said once, plainly
    expect(await screen.findByText(/Müvekkile bağlandı|Dosyaya bağlandı/)).toBeTruthy();
    // the record left the list of records not tied to a file
    await waitFor(() => expect(within(screen.getByRole("dialog", { name: "Dosyaya bağlanmamış kayıtlar" })).getAllByRole("button", { name: "Dosyaya bağla" }).length).toBe(once - 1));
  });

  it("a refusal is shown in the picker, never silent: a file with no müvekkil cannot be tied, and the window says why", async () => {
    const t = await hazir();
    t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 3, "");
    await t.oturum.baglan();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: /Gözden geçir ›$/ }));
    const liste = await screen.findByRole("dialog", { name: "Dosyaya bağlanmamış kayıtlar" });
    fireEvent.click(within(liste).getAllByRole("button", { name: "Dosyaya bağla" })[0] as HTMLElement);
    const secici = await screen.findByRole("dialog", { name: "Dosyaya bağla" });
    // nothing chosen: the button is off and the window says what to do, not a silent no-op
    expect((within(secici).getByRole("button", { name: "Bağla" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(secici).getByText(/Bir dosya seçin/)).toBeTruthy();
    const alan = within(secici).getByRole("combobox", { name: "Dosya" });
    fireEvent.keyDown(alan, { key: "ArrowDown" });
    fireEvent.click(within(secici).getAllByRole("option")[0] as HTMLElement);
    fireEvent.click(within(secici).getByRole("button", { name: "Bağla" }));
    expect((await within(secici).findByRole("alert")).textContent).toMatch(/müvekkil/);
    expect(screen.getByRole("dialog", { name: "Dosyaya bağla" })).toBeTruthy();
  });
});

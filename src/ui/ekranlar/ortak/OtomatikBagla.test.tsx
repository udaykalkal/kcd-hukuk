// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { Eslesmemis } from "./Eslesmemis";
import { calismaSifirla } from "./eslesmemisCalisma";

/** docs/VERITABANI.md §8.2d: the rows the program ties by itself are shown for review; "Doğru" writes the number, "Yanlış — ayır" sends them back for good. */
beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#mali";
});
afterEach(() => {
  cleanup();
  calismaSifirla();
  localStorage.clear();
});

const GELIR = SAHTE_DOSYA.gelir ?? "";
const SATIRLAR: readonly (readonly [string, string])[] = [
  ["Borsan", "1.000,00"],
  ["Borsan", "500,00"],
  ["Cengiz", "200,00"],
];

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  SATIRLAR.forEach(([ad, net], i) => {
    const s = i + 2;
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 1, `T-${String(i + 1).padStart(4, "0")}`);
    // rows are dated on or after the clean start (an undated row counts as old and is not nagged about)
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 2, "01.12.2026");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 4, ad);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 8, net);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 19, "Tahsil edildi");
  });
  const muv = SAHTE_DOSYA.muvekkil ?? "";
  for (const [satir, no, ad] of [[3, "M-0003", "BORSAN CNC SANAYİ"], [4, "M-0004", "MEHMET CENGİZ YILMAZ"]] as const) {
    t.sheets.elleYaz(muv, "MÜVEKKİLLER", satir, 1, no);
    t.sheets.elleYaz(muv, "MÜVEKKİLLER", satir, 2, ad);
    t.sheets.elleYaz(muv, "MÜVEKKİLLER", satir, 3, "Aktif");
  }
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const satirlar = (t: SahteOturum) => t.sheets.hucreler(GELIR, "KCD Tahsilatlar");
/** The Eşleşmemiş button opens the pop-up; its chip "Otomatik bağlananlar" shows the automatic ties. */
const otomatigeAc = async () => {
  fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
  fireEvent.click(await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ }));
  const p = await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" });
  fireEvent.click(await within(p).findByRole("button", { name: /^Otomatik bağlananlar \(\d+\)$/ }));
  return p;
};

/** The row of an automatic group, found by the words of its title (a list row has no name of its own). */
const satir = (p: HTMLElement, ad: RegExp): HTMLElement => {
  const l = within(p).getAllByRole("listitem").find((x) => ad.test(x.textContent ?? ""));
  if (!l) throw new Error(`no row ${ad}`);
  return l;
};

describe("Mali › Otomatik bağlananlar", () => {
  it("the badge counts only the truly unmatched; the pop-up has a chip for the automatic ties", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Gelir" }));
    const dugme = await screen.findByRole("button", { name: /^Eşleşmemiş \d+/ });
    expect(dugme.textContent).toContain("1");
    expect(dugme.getAttribute("title")).toMatch(/^1 tahsilat/);
    const p = await otomatigeAc();
    expect(within(p).getByRole("button", { name: "Otomatik bağlananlar (2)" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(p).getByRole("button", { name: "Tahsilat (1)" }).getAttribute("aria-pressed")).toBe("false");
    const g = satir(p, /Borsan → BORSAN CNC SANAYİ/);
    expect(g.textContent).toContain("M-0003");
    expect(g.textContent).toContain("1.500,00 TL");
    expect(g.textContent).toContain("2 tahsilat");
    expect(g.textContent).toContain("Neden: ");
    expect(g.textContent).toContain("Kayıtta yazanMüvekkil: Borsan");
    expect(within(g).getByRole("button", { name: "Doğru" })).toBeTruthy();
    expect(within(g).getByRole("button", { name: "Yanlış — ayır" })).toBeTruthy();
    expect(within(p).getByRole("button", { name: "Hepsini doğrula" })).toBeTruthy();
    // nothing is written by looking
    expect(satirlar(t)[1]?.[4] ?? "").toBe("");
    // the unmatched chip still lists Cengiz only
    fireEvent.click(within(p).getByRole("button", { name: "Tahsilat (1)" }));
    expect(within(p).getByText("Cengiz", { selector: "strong" })).toBeTruthy();
    expect(within(p).queryByText("Borsan", { selector: "strong" })).toBeNull();
  });

  it("each automatic group opens its rows (date, amount, açıklama) before \"Doğru\" is pressed", async () => {
    const t = await hazir();
    ac(t);
    const p = await otomatigeAc();
    const g = satir(p, /Borsan →/);
    expect(within(g).queryByRole("table")).toBeNull();
    fireEvent.click(within(g).getByRole("button", { name: "Kayıtları göster" }));
    const tablo = within(g).getByRole("table", { name: "Borsan kayıtları" });
    expect(within(tablo).getAllByRole("row")).toHaveLength(3);
    expect(tablo.textContent).toContain("1.000,00 TL");
    expect(tablo.textContent).toContain("500,00 TL");
    expect(satirlar(t)[1]?.[4] ?? "").toBe("");
  });

  it("\"Doğru\" writes MÜVEKKİL NO into the group's rows; it becomes an ordinary tie and the group leaves the list", async () => {
    const t = await hazir();
    ac(t);
    const p = await otomatigeAc();
    fireEvent.click(within(satir(p, /Borsan →/)).getByRole("button", { name: "Doğru" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4]).toBe("M-0003"));
    expect(satirlar(t)[2]?.[4]).toBe("M-0003");
    expect(satirlar(t)[3]?.[4] ?? "").toBe("");
    await waitFor(() => expect(screen.queryByRole("button", { name: /otomatik bağlandı/ })).toBeNull());
  });

  it("\"Yanlış — ayır\" sends the group back to Eşleşmemiş, keeps the pair in the settings, and nothing in the rows changes", async () => {
    const t = await hazir();
    ac(t);
    const p = await otomatigeAc();
    fireEvent.click(within(satir(p, /Borsan →/)).getByRole("button", { name: "Yanlış — ayır" }));
    await waitFor(() => expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))).toContain("borsan|M-0003"));
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))).toContain("eslesmeReddedilen");
    expect(satirlar(t)[1]?.[4] ?? "").toBe("");
    const d = await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" });
    await waitFor(() => expect(within(d).queryByRole("button", { name: /^Otomatik bağlananlar/ })).toBeNull());
    fireEvent.click(await within(d).findByRole("button", { name: "Tahsilat (3)" }));
    expect(within(d).getByText("Borsan", { selector: "strong" })).toBeTruthy();
    expect(d.textContent).toContain("Borsan CNC Sanayi");
  });

  it("\"Yanlış — ayır\" updates the open pop-up at once even when the sheet cannot be read again: group leaves, counts and badge change, a notice with Geri al appears, and Geri al takes the pair back", async () => {
    const t = await hazir();
    ac(t);
    const p = await otomatigeAc();
    t.istek.sifirla();
    t.hava.yazdiktanSonraOku = 1; // the read-back of the write is answered; the later reload is refused (request budget)
    const g = satir(p, /Borsan →/);
    fireEvent.click(within(g).getByRole("button", { name: "Yanlış — ayır" }));
    expect(within(g).getByRole("button", { name: "Doğru" }).hasAttribute("disabled")).toBe(true);
    expect(within(g).getByRole("button", { name: "Yanlış — ayır" }).hasAttribute("disabled")).toBe(true);
    const d = await screen.findByRole("dialog", { name: "Eşleşmemiş gelir" });
    await waitFor(() => expect(within(d).getByRole("status").textContent).toContain("Borsan ayrıldı; artık otomatik bağlanmayacak."));
    expect(within(d).queryByRole("button", { name: /^Otomatik bağlananlar/ })).toBeNull();
    expect(within(d).getByRole("button", { name: "Tahsilat (3)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Eşleşmemiş \d+/ }).textContent).toContain("3");
    t.hava.yazdiktanSonraOku = null;
    fireEvent.click(within(d).getByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(within(d).getByRole("button", { name: /Otomatik bağlananlar/ }), d.textContent ?? "").toBeTruthy());
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))).not.toContain("borsan|M-0003");
  });

  it("\"Hepsini doğrula\" asks once, then writes every automatic row, and one undo is offered", async () => {
    const t = await hazir();
    ac(t);
    const p = await otomatigeAc();
    fireEvent.click(within(p).getByRole("button", { name: "Hepsini doğrula" }));
    const o = await screen.findByRole("dialog", { name: "Hepsini doğrula" });
    expect(o.textContent).toContain("2 kayıt");
    expect(satirlar(t)[1]?.[4] ?? "").toBe("");
    fireEvent.click(within(o).getByRole("button", { name: "Hepsini doğrula (2)" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4]).toBe("M-0003"));
    expect(satirlar(t)[2]?.[4]).toBe("M-0003");
    expect(await screen.findByRole("button", { name: "Son bağlamayı geri al" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Son bağlamayı geri al" }));
    await waitFor(() => expect(satirlar(t)[1]?.[4] ?? "").toBe(""));
  });

  it("a reader without rights sees the automatic groups and no action", async () => {
    const t = await hazir();
    render(<OturumSaglayici oturum={t.oturum}><Eslesmemis yazabilir={false} tur="tahsilat" otomatikAc /></OturumSaglayici>);
    expect(await screen.findByText(/Borsan → BORSAN CNC SANAYİ/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Doğru" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hepsini doğrula" })).toBeNull();
  });
});

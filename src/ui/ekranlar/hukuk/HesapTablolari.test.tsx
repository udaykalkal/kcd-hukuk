// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { HesapEkrani } from "./HesapEkrani";

/** 20-UB-03 (the temporary figure and the table line): asked for on the field's own line, never standing; the ledger prints the note; an administrator can open the table. */
beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function bagli(yonetici: boolean): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum, id: string) => render(<OturumSaglayici oturum={t.oturum}><HesapEkrani id={id} onTablolar={() => undefined} simdi={new Date("2026-11-23T07:00:00Z")} onGeri={() => undefined} /></OturumSaglayici>);

describe("20-UB-03: the temporary figure", () => {
  it("every table-fed field of all 74 shows the table's figure and offers the one quiet line; nothing is an open box until asked", async () => {
    const t = await bagli(false);
    const hatalar: string[] = [];
    for (const h of hesapKatalogu().filter((x) => !x.paket)) {
      ac(t, h.id);
      const sayfa = screen.getByRole("region", { name: h.ad });
      const cikti = sayfa.querySelectorAll(".fk-s output").length;
      const dugme = within(sayfa).queryAllByRole("button", { name: "Bu hesapta farklı değer kullan" }).length;
      if (cikti !== dugme) hatalar.push(`${h.id}: ${cikti} table lines, ${dugme} buttons`);
      const beklenen = h.alanlar.filter((a) => a.tablo && a.tur !== "evet" && a.tur !== "liste" && (!a.gorunur || a.gorunur({}))).length;
      if (beklenen > 0 && cikti === 0) hatalar.push(`${h.id}: table-fed fields but no table line`);
      cleanup();
    }
    expect(hatalar).toEqual([]);
  }, 30_000); // 74 calculators rendered one after another: slower than 5 s on a busy publish machine (2.21.1 run 1)

  it("a figure typed for this calculation is used, and the ledger says so once", async () => {
    const t = await bagli(false);
    ac(t, "ayrimcilik");
    fireEvent.change(screen.getByLabelText("Aylık ücret"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("Tazminat (ay)"), { target: { value: "3" } });
    expect(screen.queryByText(/Resmî tablo yerine bu hesaba özel değer kullanıldı/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Bu hesapta farklı değer kullan" }));
    fireEvent.change(screen.getByLabelText("Damga vergisi oranı (%)"), { target: { value: "0,759" } });
    const defter = await screen.findByRole("region", { name: "Sonuç" });
    expect(within(defter).getAllByText(/Resmî tablo yerine bu hesaba özel değer kullanıldı/)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Tablodaki değeri kullan" }));
    expect(screen.queryByText(/Resmî tablo yerine bu hesaba özel değer kullanıldı/)).toBeNull();
  });
});

describe("20-UB-03: the table line", () => {
  it("names the table and the period it read; only an administrator is offered the table itself", async () => {
    const t = await bagli(false);
    await t.oturum.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "50.000,50" });
    ac(t, "kidem");
    fireEvent.change(screen.getByLabelText("İşten çıkış tarihi"), { target: { value: "15.09.2026" } });
    expect(await screen.findByText(/Kıdem tazminatı tavanı · 01\.07\.2026 – 31\.12\.2026 dönemi/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tabloyu düzelt" })).toBeNull();
  });

  it("an administrator opens the table beside the calculation (the in-place editor)", async () => {
    const t = await bagli(true);
    ac(t, "kidem");
    // the table the calculation waits for is named in the one waiting line; for an administrator its name opens the table
    fireEvent.click(await screen.findByRole("button", { name: /^Kıdem tazminatı tavanı/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});

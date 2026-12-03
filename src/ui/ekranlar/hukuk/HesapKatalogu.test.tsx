// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { HesapKatalogu, KATALOG_GRUPLARI, PAKETLER_ACIK, aramaUyar, katalogGruplari, satirPilGoster } from "./HesapKatalogu";

afterEach(cleanup);

const ac = (aranan = "", onAc = vi.fn()) => {
  render(<OturumSaglayici oturum={sahteOturum().oturum}><HesapKatalogu aranan={aranan} onAra={vi.fn()} gorunum={null} onAc={onAc} /></OturumSaglayici>);
  return onAc;
};

describe("20-UB-03: the catalogue of the calculators", () => {
  it("lists every calculator of the catalogue exactly once, by field of law (the packages when their page exists)", () => {
    const beklenen = hesapKatalogu().filter((h) => PAKETLER_ACIK || !h.paket);
    const g = katalogGruplari("");
    expect(g.flatMap((x) => x.hesaplar.map((h) => h.id)).sort()).toEqual(beklenen.map((h) => h.id).sort());
    expect(g.map((x) => x.ad)).toEqual(KATALOG_GRUPLARI.filter((ad) => ad !== "Paketler" || PAKETLER_ACIK));
    // every group a calculator names is a group of the page: nothing falls out of the list
    expect(new Set(hesapKatalogu().map((h) => h.grup))).toEqual(new Set(KATALOG_GRUPLARI));
  });

  it("the packages are the first group", () => {
    expect(KATALOG_GRUPLARI[0]).toBe("Paketler");
    expect(hesapKatalogu().filter((h) => h.paket).map((h) => h.grup)).toEqual(["Paketler", "Paketler", "Paketler"]);
  });

  it("search finds by name, by what it works out and by field of law, and says so when nothing matches", () => {
    expect(aramaUyar("kidem", { ad: "Kıdem tazminatı", ne: "", grup: "İş hukuku" })).toBe(true);
    expect(aramaUyar("is hukuku tazminat", { ad: "Kıdem tazminatı", ne: "", grup: "İş hukuku" })).toBe(true);
    expect(aramaUyar("kira ceza", { ad: "Kıdem tazminatı", ne: "", grup: "İş hukuku" })).toBe(false);
    expect(katalogGruplari("kıdem").flatMap((x) => x.hesaplar.map((h) => h.id))).toContain("kidem");
    ac("zzzz");
    expect(screen.getByText("Eşleşen hesap yok.")).toBeTruthy();
  });

  it("at most seven controls stand before the first calculator, and there is no row of filter chips", () => {
    ac();
    const ilk = screen.getAllByRole("button").find((b) => b.closest(".lk"));
    const oncesi = Array.from(document.querySelectorAll("button, input, select, textarea, a[href]")).filter((e) => ilk && (e.compareDocumentPosition(ilk) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    expect(oncesi.length).toBeLessThanOrEqual(7);
    expect(document.querySelector(".chip, [role=tablist]")).toBeNull();
  });

  it("when every calculator waits there is no pill on the lines, only the tool line's count; a row opens its calculator", () => {
    const onAc = ac();
    const bolum = screen.getByRole("rowgroup", { name: "İş hukuku" });
    expect(within(bolum).queryAllByText("Ofis onayı bekliyor")).toHaveLength(0);
    expect(screen.getByText(/^\d+ hesap ofis onayı bekliyor$/)).toBeTruthy();
    expect(screen.queryByText(/Ofis onayladı/)).toBeNull();
    fireEvent.click(within(bolum).getByRole("button", { name: /^Kıdem tazminatı/ }));
    expect(onAc).toHaveBeenCalledWith("kidem");
  });

  it("the pill rule: drawn only when fewer than half of the lines wait", () => {
    expect(satirPilGoster(0, 77)).toBe(false);
    expect(satirPilGoster(2, 77)).toBe(true);
    expect(satirPilGoster(38, 77)).toBe(true);
    expect(satirPilGoster(39, 77)).toBe(false);
    expect(satirPilGoster(77, 77)).toBe(false);
  });

  it("with most calculators approved the few that wait carry the pill (and no approved one is labelled)", async () => {
    localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
    const t = sahteOturum();
    const bekleyenler = new Set(["kidem", "fazlamesai"]);
    const satirlar = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
    const deger = JSON.stringify(Object.fromEntries(hesapKatalogu().filter((h) => !bekleyenler.has(h.id)).map((h) => [h.id, { kim: "AY", zaman: "2099-01-01T09:00:00Z" }])));
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirlar.length + 1, 1, "ofisOnay");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirlar.length + 1, 2, deger);
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    render(<OturumSaglayici oturum={t.oturum}><HesapKatalogu aranan="" onAra={vi.fn()} gorunum={null} onAc={vi.fn()} /></OturumSaglayici>);
    const bolum = await screen.findByRole("rowgroup", { name: "İş hukuku" });
    expect(within(bolum).getAllByText("Ofis onayı bekliyor").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Ofis onayladı/)).toBeNull();
  });
});

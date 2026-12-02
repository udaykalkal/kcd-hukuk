// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { HesapKatalogu, KATALOG_GRUPLARI, PAKETLER_ACIK, aramaUyar, katalogGruplari } from "./HesapKatalogu";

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

  it("only a calculator that waits for approval is marked; approved is not labelled, and a row opens its calculator", () => {
    const onAc = ac();
    const bolum = screen.getByRole("rowgroup", { name: "İş hukuku" });
    expect(within(bolum).getAllByText("Ofis onayı bekliyor").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Ofis onayladı/)).toBeNull();
    fireEvent.click(within(bolum).getByRole("button", { name: /^Kıdem tazminatı/ }));
    expect(onAc).toHaveBeenCalledWith("kidem");
  });
});

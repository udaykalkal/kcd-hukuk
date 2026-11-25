// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { YazimDuzeltmePaneli } from "./YazimDuzeltme";

afterEach(cleanup);

const DAVALAR = "DAVALAR"; // katman: baslik-degil
const satirlar = (g: unknown[][]): Record<string, string>[] => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [String(b), String(r[i] ?? "")])));

/** 60 dosyalar whose court is typed in capitals, beside the office's own few rows. */
const cok: Satir[] = Array.from({ length: 60 }, (_, i) => ({ kayit: `D-${String(301 + i).padStart(4, "0")}`, buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "ISTANBUL 5 IS MAH.", esas: `2026/${i + 1}`, muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }));

const ac = (o: Parameters<typeof OturumSaglayici>[0]["oturum"]) =>
  render(
    <OturumSaglayici oturum={o}>
      <YazimDuzeltmePaneli />
    </OturumSaglayici>,
  );

describe("Yazım düzeltme", () => {
  it("is not there before the tables are read", () => {
    ac(sahteOturum().oturum);
    expect(screen.queryByRole("region", { name: "Yazım düzeltme" })).toBeNull();
  });

  it("nothing runs by itself: the list comes only on demand and nothing is written", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: cok });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    ac(o);
    expect(screen.queryByRole("list", { name: "Önerilen düzeltmeler" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Yazımı denetle" }));
    expect(await screen.findByRole("list", { name: "Önerilen düzeltmeler" })).toBeTruthy();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
  });

  it("shows counts per kind, 50 a page, a filter by kind and Tümünü seç", async () => {
    const { o } = await kur({}, undefined, { dava: cok });
    ac(o);
    fireEvent.click(await screen.findByRole("button", { name: "Yazımı denetle" }));
    const sayilar = within(await screen.findByRole("list", { name: "Türe göre düzeltme sayısı" }));
    expect(sayilar.getByText("Dosya").parentElement?.textContent).toMatch(/\d+ düzeltme · \d+ kayıt/);
    const liste = () => within(screen.getByRole("list", { name: "Önerilen düzeltmeler" })).getAllByRole("listitem");
    expect(liste()).toHaveLength(50);
    expect(screen.getByText(/Sayfa 1 \/ 3/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    expect(screen.getByText(/Sayfa 2 \/ 3/)).toBeTruthy();
    expect(liste().length).toBeGreaterThan(0);
    // filter by kind, then select everything of it
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "dosya" } });
    fireEvent.click(screen.getByLabelText(/Tümünü seç/));
    expect(screen.getByRole("button", { name: /Seçilenleri düzelt \(\d+\)/ })).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Tümünü seç/));
    expect(screen.getByRole("button", { name: "Seçilenleri düzelt (0)" }).hasAttribute("disabled")).toBe(true);
  });

  it("writes the ticked corrections and leaves an unticked one alone; a person must be chosen to see the apply button", async () => {
    const { o, sheets } = await kur();
    ac(o);
    fireEvent.click(await screen.findByRole("button", { name: "Yazımı denetle" }));
    const kutu = (ad: string) => screen.getByRole("checkbox", { name: ad });
    fireEvent.click(kutu("D-0118 Mahkeme / daire"));
    fireEvent.click(kutu("M-0007 Ad / unvan"));
    fireEvent.click(screen.getByRole("button", { name: "Seçilenleri düzelt (2)" }));
    await waitFor(() => expect(screen.getByText(/2 düzeltme yazıldı/)).toBeTruthy());
    const dava = satirlar(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR) as unknown[][]);
    expect(dava.find((x) => x["KCD NO"] === "D-0118")?.MAHKEME).toBe("İstanbul 3. Asliye Hukuk");
    expect(dava.find((x) => x["KCD NO"] === "D-0119")?.MAHKEME).toBe("İst. 9. Asliye Hukuk");
    const muv = satirlar(sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER") as unknown[][]);
    expect(muv.find((x) => x["KCD NO"] === "M-0007")?.["AD / UNVAN"]).toBe("Kurgu Ltd.");
    // the list is made again: the two written ones are gone from it
    expect(screen.queryByRole("checkbox", { name: "D-0118 Mahkeme / daire" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "D-0119 Mahkeme / daire" })).toBeTruthy();
  });

  it("lists the questions apart and offers no tick for them", async () => {
    const dava: Satir[] = [{ kayit: "D-0401", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "İstanbul 1. İş Mahkemesi", esas: "2026/1", muvekkil: "1- ALİ VELİ 2- AYŞE VELİ", muvekkilNo: "M-0007" }];
    const { o } = await kur({}, undefined, { dava });
    ac(o);
    fireEvent.click(await screen.findByRole("button", { name: "Yazımı denetle" }));
    const sorular = within(await screen.findByRole("list", { name: "Karar bekleyenler" }));
    expect(sorular.getByText(/1- ALİ VELİ 2- AYŞE VELİ/)).toBeTruthy();
    expect(sorular.getByText(/Önerilen ayrı adlar: Ali Veli · Ayşe Veli/)).toBeTruthy();
    expect(sorular.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("a person who is not chosen can read the list but has no apply button", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec((await import("../../../oturum/sahteOfis")).SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    ac(t.oturum);
    fireEvent.click(await screen.findByRole("button", { name: "Yazımı denetle" }));
    expect(await screen.findByRole("list", { name: "Önerilen düzeltmeler" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Seçilenleri düzelt/ })).toBeNull();
    expect(screen.getByText(/önce kimin çalıştığını seçin/)).toBeTruthy();
  });
});

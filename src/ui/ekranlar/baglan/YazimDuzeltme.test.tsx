// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Satir } from "../../../alan/dosya/sahteDepo";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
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
      <ListeKarti etiket="Yönetim araçları"><YazimDuzeltmePaneli /></ListeKarti>
    </OturumSaglayici>,
  );

/** The tool's row opens the window of the tool. */
const pencereAc = async () => {
  fireEvent.click(await screen.findByRole("button", { name: /Yazım düzeltme/ }));
  return screen.findByRole("dialog", { name: "Yazımı denetle" });
};
const denetle = async () => {
  await pencereAc();
  fireEvent.click(screen.getByRole("button", { name: "Yazımı denetle" }));
};

const metinde = (r: RegExp | string) => (_: string, el: Element | null) => !!el && (typeof r === "string" ? el.textContent === r : r.test(el.textContent ?? "")) && ![...el.children].some((c) => (typeof r === "string" ? c.textContent === r : r.test(c.textContent ?? ""))); // a meta line is split into spans (2.22)

describe("Yazım düzeltme", () => {
  it("is not there before the tables are read", () => {
    ac(sahteOturum().oturum);
    expect(screen.queryByRole("button", { name: /Yazım düzeltme/ })).toBeNull();
  });

  it("the row is one line (name, state) and the whole row opens the window", async () => {
    const { o } = await kur();
    ac(o);
    const satir = await screen.findByRole("button", { name: /Yazım düzeltme/ });
    expect(within(satir).getByText("Henüz denetlenmedi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    await pencereAc();
    expect(screen.getByRole("button", { name: "Yazımı denetle" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("nothing runs by itself: the list comes only on demand and nothing is written", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: cok });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    ac(o);
    await pencereAc();
    expect(screen.queryByRole("list", { name: "Önerilen düzeltmeler" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yazımı denetle" }));
    expect(await screen.findByRole("table", { name: "Önerilen düzeltmeler" })).toBeTruthy();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
  });

  it("shows counts per kind, 50 a page, a filter by kind and Tümünü seç", async () => {
    const { o } = await kur({}, undefined, { dava: cok });
    ac(o);
    await denetle();
    const sayilar = within(await screen.findByRole("region", { name: "Türe göre düzeltme sayısı" }));
    expect(sayilar.getByText("Dosya düzeltmesi").parentElement?.textContent).toMatch(/\d+ kayıtta/);
    const liste = () => within(screen.getByRole("table", { name: "Önerilen düzeltmeler" })).getAllByRole("row").slice(1);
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

  it("the search box narrows the list over the text and puts it back on the first page", async () => {
    const { o } = await kur({}, undefined, { dava: cok });
    ac(o);
    await denetle();
    await screen.findByRole("table", { name: "Önerilen düzeltmeler" });
    fireEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    fireEvent.change(screen.getByLabelText("Düzeltmeler: ara"), { target: { value: "D-0305" } });
    const liste = within(screen.getByRole("table", { name: "Önerilen düzeltmeler" })).getAllByRole("row").slice(1);
    expect(liste.length).toBeGreaterThan(0);
    expect(liste.length).toBeLessThan(5);
    expect(liste.every((li) => (li.textContent ?? "").includes("D-0305"))).toBe(true);
    expect(screen.queryByText(/Sayfa \d+ \//)).toBeNull();
    // "Tümünü seç" counts what the search left
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "dosya" } });
    fireEvent.change(screen.getByLabelText("Düzeltmeler: ara"), { target: { value: "D-0305" } });
    expect(screen.getByLabelText(/Tümünü seç \(\d+\)/).parentElement?.textContent).toContain(`(${liste.length})`);
    fireEvent.change(screen.getByLabelText("Düzeltmeler: ara"), { target: { value: "böyle bir şey yok" } });
    expect(screen.getByText("Aramaya uyan kayıt yok.")).toBeTruthy();
  });

  it("writes the ticked corrections and leaves an unticked one alone; a person must be chosen to see the apply button", async () => {
    const { o, sheets } = await kur();
    ac(o);
    await denetle();
    const kutu = (ad: string) => screen.getByRole("checkbox", { name: ad });
    fireEvent.click(await screen.findByRole("checkbox", { name: "D-0118 Mahkeme / daire" }));
    fireEvent.click(kutu("M-0007 Ad / unvan"));
    fireEvent.click(screen.getByRole("button", { name: "Seçilenleri düzelt (2)" }));
    await waitFor(() => expect(screen.getByText("düzeltme yazıldı").nextSibling?.textContent).toBe("2"));
    const dava = satirlar(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR) as unknown[][]);
    expect(dava.find((x) => x["KCD NO"] === "D-0118")?.MAHKEME).toBe("İstanbul 3. Asliye Hukuk");
    expect(dava.find((x) => x["KCD NO"] === "D-0119")?.MAHKEME).toBe("İst. 9. Asliye Hukuk");
    const muv = satirlar(sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER") as unknown[][]);
    expect(muv.find((x) => x["KCD NO"] === "M-0007")?.["AD / UNVAN"]).toBe("Kurgu Ltd.");
    // the list is made again: the two written ones are gone from it
    expect(screen.queryByRole("checkbox", { name: "D-0118 Mahkeme / daire" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "D-0119 Mahkeme / daire" })).toBeTruthy();
  });

  it("lists what is kept as typed apart, by kind then by value, and offers no tick for it", async () => {
    const dava: Satir[] = [{ kayit: "D-0401", buro: "KCD", durum: "Derdest", sorumlu: "MEHMET ZORLU", merci: "İstanbul 1. İş Mahkemesi", esas: "2026/1", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007" }];
    const { o } = await kur({}, undefined, { dava });
    ac(o);
    await denetle();
    fireEvent.click(await screen.findByRole("tab", { name: /^Olduğu gibi bırakılanlar/ }));
    const turler = within(screen.getByRole("list", { name: "Olduğu gibi bırakılanlar" }));
    fireEvent.click(turler.getAllByRole("button", { name: /^Göster / })[0] as HTMLElement);
    // the distinct values come first, with their counts; the lines only when a value is opened
    expect(screen.getAllByText(/MEHMET ZORLU: 1 kayıt/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /^Göster .*: MEHMET ZORLU$/ })[0] as HTMLElement);
    expect(screen.getByText(/D-0401 · Sorumlu: MEHMET ZORLU/)).toBeTruthy();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  // thousands of corrections must not be written by one press, whoever presses
  it("there is no apply-everything button, for a yönetici either; select-all comes with a chosen kind", async () => {
    const { o } = await kur({}, undefined, { dava: cok, yonetici: true });
    ac(o);
    await denetle();
    await screen.findByRole("table", { name: "Önerilen düzeltmeler" });
    expect(screen.queryByRole("button", { name: "Tümünü uygula" })).toBeNull();
    expect(screen.queryByLabelText(/Tümünü seç/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Tür"), { target: { value: "dosya" } });
    fireEvent.click(screen.getByLabelText(/Tümünü seç \(\d+\)/));
    expect(screen.getByRole("button", { name: /^Seçilenleri düzelt \([1-9]\d*\)$/ })).toBeTruthy();
  });

  it("closing the window and opening it again shows the same list without running it again", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: cok });
    ac(o);
    await denetle();
    await screen.findByRole("table", { name: "Önerilen düzeltmeler" });
    fireEvent.click(screen.getByRole("tab", { name: /^Olduğu gibi bırakılanlar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // the card carries the last result in its one line
    expect(screen.getByText(metinde(/Son denetim: \d+ düzeltme · \d+ olduğu gibi bırakılan/))).toBeTruthy();
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    await pencereAc();
    expect(screen.getByRole("tab", { name: /^Olduğu gibi bırakılanlar/ }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: /^Düzeltmeler/ }));
    expect(screen.getByRole("table", { name: "Önerilen düzeltmeler" })).toBeTruthy();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
  });

  it("a person who is not chosen can read the list but has no apply button", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec((await import("../../../oturum/sahteOfis")).SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    ac(t.oturum);
    await denetle();
    expect(await screen.findByRole("table", { name: "Önerilen düzeltmeler" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Seçilenleri düzelt/ })).toBeNull();
    expect(screen.getByText(/önce kimin çalıştığını seçin/)).toBeTruthy();
  });
});

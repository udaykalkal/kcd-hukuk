// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { oranTamiYaz } from "../../app/oranKontrol";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import type { OranGetir } from "../../../servis/resmiOran";
import { OturumSaglayici } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { OranKarari } from "./OranKarari";

beforeEach(() => oranTamiYaz(null)); // the page keeps one copy of the relay's status; every test starts without it
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ayarlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1);
const satirYazildi = (t: SahteOturum, tablo: string) => ayarlar(t).some((r) => r[0] === `resmiTablo.${tablo}`);
const yanit = (govde: unknown) => ({ status: 200, json: async () => govde });

/** A little relay: it keeps the rejections the way the real one does (office-wide), and answers every route the sheet uses. */
function role(oneriler: unknown[], ek: Record<string, unknown> = {}) {
  const red: { anahtar: string; neden: string }[] = [];
  const cagrilar: { url: string; govde: unknown }[] = [];
  const getir: OranGetir = async (url, init) => {
    const govde = init.body ? JSON.parse(init.body) : undefined;
    cagrilar.push({ url, govde });
    if (url.endsWith("/oran/reddet")) red.push({ anahtar: govde.anahtar, neden: govde.neden ?? "" });
    if (url.endsWith("/oran/red-geri-al")) red.splice(0, red.length, ...red.filter((r) => r.anahtar !== govde.anahtar));
    return yanit({ acik: true, son4: "1234", sonKontrol: "2026-12-02T06:12:00.000Z", hata: null, oneriler, reddedilenler: red.map((r) => ({ ...r, tablo: "x", a: "x", b: 0, kaynak: "x", kim: "ayse@example.test", tarih: "2026-12-02T06:00:00Z" })), ...ek });
  };
  return { getir, cagrilar, red };
}
const anahtar = (o: { tablo: string; a: string; b: number }) => `${o.tablo}|${o.a}|${o.b}`;

function ac(t: SahteOturum, getir: OranGetir, ozellik: { tablo?: string; yalnizGecmis?: boolean } = {}) {
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <ToastSaglayici>
        <OranKarari acik kapat={() => undefined} getir={getir} {...ozellik} />
      </ToastSaglayici>
    </OturumSaglayici>,
  );
}

const TAVAN = (n: number) => ({ tablo: "ticari-avans", a: `${2027 + Math.floor(n / 2)}-0${n % 2 ? 7 : 1}-01`, b: 40 + n, kaynak: "TCMB EVDS · TP.APIFON4" });

describe("20-UB-04: the decision sheet", () => {
  it("each proposal reads in a lawyer's words: the period, Yeni, the source's name, the calculators; nothing is written by opening it", async () => {
    const t = await hazir();
    const once = ayarlar(t).length;
    ac(t, role([{ tablo: "yasal-faiz", a: "2026-07-01", b: 10.75, kaynak: "3095 m.2/2 · 31.12: %10.75 (2022-12-31)" }]).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    expect(await within(dlg).findByText("Yeni: %10,75")).toBeTruthy();
    expect(within(dlg).getByText("3095 sayılı Kanun")).toBeTruthy();
    expect(dlg.textContent).not.toMatch(/Kayıt yok|TP\.|m\.2\/2|EVDS/);
    expect(within(dlg).getByText(/hesabı etkiler/)).toBeTruthy();
    expect(ayarlar(t).length).toBe(once);
  });

  it("Onayla writes the row with its source and the approver, and only then", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0)]).getir);
    fireEvent.click(await screen.findByRole("button", { name: /onayla$/ }));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toEqual([{ a: "2027-01-01", b: 40000 }]);
    expect(j.gecmis[0].ne).toMatch(/TCMB EVDS/);
    await waitFor(() => expect(screen.queryByText("Yeni: %40")).toBeNull());
  });

  it("Düzelt: the value is changed in place and saved with the note elle düzeltildi", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0)]).getir);
    fireEvent.click(await screen.findByRole("button", { name: /düzelt$/ }));
    const f = await screen.findByRole("form", { name: /düzelt$/ });
    fireEvent.change(within(f).getByLabelText("Değer"), { target: { value: "41,5" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar[0].b).toBe(41500);
    expect(j.gecmis[0].ne).toMatch(/elle düzeltildi/);
  });

  it("Reddet is office-wide (the relay is told, with the reason) and has an undo; nothing is written to the table", async () => {
    const t = await hazir();
    const r = role([TAVAN(0), TAVAN(1)]);
    ac(t, r.getir);
    fireEvent.click((await screen.findAllByRole("button", { name: /reddet$/ }))[0]!);
    const f = await screen.findByRole("form", { name: /reddet$/ });
    fireEvent.change(within(f).getByLabelText("Neden (isteğe bağlı)"), { target: { value: "yanlış dönem" } });
    fireEvent.click(within(f).getByRole("button", { name: "Reddet" }));
    await waitFor(() => expect(r.red).toEqual([{ anahtar: anahtar(TAVAN(0)), neden: "yanlış dönem" }]));
    expect(await screen.findByText(/Reddedildi\./)).toBeTruthy();
    expect(satirYazildi(t, "ticari-avans")).toBe(false);
    expect(screen.queryByText("Yeni: %40")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(r.red).toEqual([]));
    expect(await screen.findByText("Yeni: %40")).toBeTruthy();
  });

  it("a proposal the publisher replaced meanwhile is refused with the reason, nothing written", async () => {
    const t = await hazir();
    const oneri = TAVAN(0);
    let b = oneri.b;
    const getir: OranGetir = async () => yanit({ acik: true, son4: "", sonKontrol: null, hata: null, oneriler: [{ ...oneri, b }] });
    ac(t, getir);
    const onayla = await screen.findByRole("button", { name: /onayla$/ });
    b = 99;
    fireEvent.click(onayla);
    expect(await screen.findByText(/Öneri değişti/)).toBeTruthy();
    expect(satirYazildi(t, "ticari-avans")).toBe(false);
  });
});

describe("20-UB-10: bulk review of proposals", () => {
  const oniki = Array.from({ length: 12 }, (_, n) => (n < 8 ? TAVAN(n) : { tablo: "tufe", a: `2026-0${n - 7}-01`, b: 3100 + n, kaynak: "TCMB EVDS" }));

  it("Hepsini incele lists all twelve with their sources, all ticked; unticked ones are left alone; ONE confirmation writes the rest and says so", async () => {
    const t = await hazir();
    const once = ayarlar(t).length;
    ac(t, role(oniki).getir);
    fireEvent.click(await screen.findByRole("button", { name: "Hepsini incele (12)" }));
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    const kutular = within(dlg).getAllByRole("checkbox") as HTMLInputElement[];
    expect(kutular).toHaveLength(12);
    expect(kutular.every((k) => k.checked)).toBe(true); // the list is shown, all ticked, BEFORE anything is written
    expect(within(dlg).getByText("TCMB")).toBeTruthy(); // sources first
    expect(ayarlar(t).length).toBe(once);
    // untick the four TÜFE rows
    for (const k of kutular.slice(8)) fireEvent.click(k);
    fireEvent.click(within(dlg).getByRole("button", { name: "8 öneriyi onayla" }));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    expect(satirYazildi(t, "tufe")).toBe(false);
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toHaveLength(8);
    expect(j.gecmis).toHaveLength(8); // every item is still recorded singly
    expect(await screen.findByText("8 onaylandı")).toBeTruthy();
  });

  it("an item that no longer stands waits with the reason; the rest is written; the line says 9 onaylandı · 1 bekliyor", async () => {
    const t = await hazir();
    const liste = oniki.slice(0, 10).map((o) => ({ ...o }));
    let ilkB = liste[9]!.b;
    const getir: OranGetir = async (url) => {
      const o = liste.map((x, i) => (i === 9 ? { ...x, b: ilkB } : x));
      return yanit({ acik: true, son4: "", sonKontrol: null, hata: null, oneriler: o, ...(url.includes("kesin") ? {} : {}) });
    };
    ac(t, getir);
    fireEvent.click(await screen.findByRole("button", { name: "Hepsini incele (10)" }));
    ilkB = 77; // the publisher replaces the last one while the list is open
    fireEvent.click(await screen.findByRole("button", { name: "10 öneriyi onayla" }));
    expect(await screen.findByText(/^9 onaylandı · 1 bekliyor: .*(Öneri değişti)/)).toBeTruthy();
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toHaveLength(8);
  });

  it("per table: Hepsini incele of one table lists only its rows", async () => {
    const t = await hazir();
    ac(t, role(oniki).getir);
    fireEvent.click(await screen.findByRole("button", { name: "Ticari avans faizi: hepsini incele" }));
    const dlg = await screen.findByRole("dialog", { name: "Ticari avans faizi" });
    expect(within(dlg).getAllByRole("checkbox")).toHaveLength(8);
  });

  it("rows that only fill past periods are marked as such and can be taken together", async () => {
    const t = await hazir();
    const gecmis = [2023, 2024].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2023, kaynak: "TCMB EVDS" }));
    ac(t, role([], { gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: gecmis }] }).getir, { yalnizGecmis: true });
    expect(await screen.findAllByText(/geçmiş dönem/)).toHaveLength(3); // two rows and the header
    fireEvent.click(screen.getByRole("button", { name: "Hepsini incele (2)" }));
    fireEvent.click(await screen.findByRole("button", { name: "2 öneriyi onayla" }));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    expect(await screen.findByText("2 onaylandı")).toBeTruthy();
  });

  it("2.20: waiting and past periods are two numbers: the header says both, Hepsini incele takes only the waiting, past periods are a separate opt-in", async () => {
    const t = await hazir();
    const gecmis = [2023, 2024, 2025].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2023, kaynak: "TCMB EVDS" }));
    ac(t, role([TAVAN(0), TAVAN(1), TAVAN(2)], { gecmisDonemler: [{ tablo: "ticari-avans", adet: 3, satirlar: gecmis }] }).getir);
    expect(await screen.findByText("3 bekliyor · 3 geçmiş dönem")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hepsini incele \(6\)/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Hepsini incele (3)" }));
    expect(await screen.findByRole("button", { name: "3 öneriyi onayla" })).toBeTruthy();
  });

  it("2.20: past periods alone: the header says only the past periods", async () => {
    const t = await hazir();
    const gecmis = [2023, 2024].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2023, kaynak: "TCMB EVDS" }));
    ac(t, role([], { gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: gecmis }] }).getir);
    expect(await screen.findByText("2 geçmiş dönem")).toBeTruthy();
  });

  it("with nothing waiting: one line", async () => {
    const t = await hazir();
    ac(t, role([]).getir);
    expect(await screen.findByText("Bekleyen öneri yok.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hepsini incele/ })).toBeNull();
  });
});

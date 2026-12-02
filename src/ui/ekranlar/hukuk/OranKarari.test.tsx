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

const dialog = () => screen.getByRole("dialog", { name: "Resmî oran önerileri" });
const kaydet = (t: string) => screen.findByRole("button", { name: new RegExp(`^Kaydet · ${t}$`) });
const yanlis = (t: string) => screen.findByRole("button", { name: new RegExp(`^Yanlış · ${t}$`) });

describe("2.20.1: the decision sheet reads in a lawyer's words and has two buttons", () => {
  it("each proposal is one sentence: table, the day it holds from, the new figure, what it is now; the source in words under it; no ISO date, no raw source", async () => {
    const t = await hazir();
    const once = ayarlar(t).length;
    ac(t, role([{ tablo: "yasal-faiz", a: "2026-07-01", b: 10.75, kaynak: "3095 m.2/2 · 31.12: %10.75 (2022-12-31)" }]).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    const satir = (await within(dlg).findByText(/^Yasal faiz: /)).closest("li")!;
    expect(satir.textContent).toContain("Yasal faiz: 01.07.2026 tarihinden itibaren %10,75");
    expect(satir.textContent).not.toContain("(şimdi"); // no current value: no "şimdi"
    expect(within(satir).getByText("3095 sayılı Kanun")).toBeTruthy();
    expect(within(satir).getByText(/hesabı etkiler/)).toBeTruthy();
    expect(dlg.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}|Kayıt yok|TP\.|m\.2\/2|EVDS|Yeni:/);
    expect(ayarlar(t).length).toBe(once);
  });

  it("ONE filled button in the window: Hepsini kaydet; every line's Kaydet is the tinted one, past periods included", async () => {
    const t = await hazir();
    const gecmis = [2023, 2024].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2023, kaynak: "TCMB EVDS" }));
    ac(t, role([TAVAN(0), TAVAN(1), TAVAN(2)], { gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: gecmis }] }).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    await within(dlg).findByRole("button", { name: "Hepsini kaydet (3)" });
    fireEvent.click(within(dlg).getByText("Geçmiş dönemler (2)"));
    await within(dlg).findByRole("button", { name: "Hepsini kaydet (2)" });
    const dolu = [...dlg.querySelectorAll("button.primary")].map((b) => b.textContent);
    expect(dolu).toEqual(["Hepsini kaydet (3)"]);
  });

  it("under a table heading the sentence does not repeat the table's name; with one table (no heading) and in the confirmation it starts with it", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0), { tablo: "yasal-faiz", a: "2026-07-01", b: 10.75, kaynak: "3095 m.2/2" }]).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    await within(dlg).findByText("Ticari avans faizi", { selector: "h3" });
    const cumleler = [...dlg.querySelectorAll("li.ok-satir .ok-c")].map((c) => c.textContent);
    expect(cumleler[0]).toMatch(/^01\.01\.2027 tarihinden itibaren %40/);
    expect(cumleler[1]).toMatch(/^01\.07\.2026 tarihinden itibaren %10,75/);
    fireEvent.click(within(dlg).getByRole("button", { name: "Hepsini kaydet (2)" }));
    const onay = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    expect(onay.textContent).toMatch(/Ticari avans faizi: 01\.01\.2027 tarihinden itibaren %40/);
    expect(onay.textContent).toMatch(/Yasal faiz: 01\.07\.2026 tarihinden itibaren %10,75/);
  });

  it("with a current value the sentence says (şimdi …)", async () => {
    const t = await hazir();
    await t.oturum.komut("resmiTabloSatirEkle", { komutId: "t1", tablo: "ticari-avans", a: "01.07.2026", b: "37" });
    ac(t, role([{ tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS · TP.X" }]).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    const satir = (await within(dlg).findByText(/^Ticari avans faizi: /)).closest("li")!;
    expect(satir.textContent).toMatch(/01\.01\.2027 tarihinden itibaren %48,25 \(şimdi %37(,00)?\)/);
  });

  it("the two buttons are Kaydet and Yanlış on every line, in that order, and no other action word is on the sheet", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0), TAVAN(1)]).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    await within(dlg).findAllByText(/^Ticari avans faizi: /);
    for (const li of dlg.querySelectorAll("li.ok-satir")) {
      const d = [...li.querySelectorAll("button")].filter((b) => !b.classList.contains("ok-deger"));
      expect(d.map((b) => b.textContent)).toEqual(["Kaydet", "Yanlış"]);
    }
    expect(dlg.textContent).not.toMatch(/Onayla|Düzelt|Reddet|Hepsini incele/);
  });

  it("Kaydet writes the row with its source and the approver, the line leaves at once and one calm line says Kaydedildi", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0), TAVAN(1)]).getir);
    fireEvent.click(await kaydet("Ticari avans faizi 01\\.01\\.2027"));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toEqual([{ a: "2027-01-01", b: 40000 }]);
    expect(j.gecmis[0].ne).toMatch(/TCMB EVDS/);
    await waitFor(() => expect(dialog().textContent).not.toMatch(/01\.01\.2027 tarihinden itibaren %40(?!\d)/));
    expect(await screen.findByText("Kaydedildi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Geri al" })).toBeNull(); // no command removes a saved row: no undo is offered
  });

  it("tap the figure: it becomes a field in place; Kaydet saves the typed figure, marked elle düzeltildi; ‰ is read exactly", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0), TAVAN(1)]).getir);
    fireEvent.click((await screen.findAllByRole("button", { name: /değeri değiştir$/ }))[0]!);
    const alan = await screen.findByLabelText("Yeni değer");
    fireEvent.change(alan, { target: { value: "415,5‰" } });
    fireEvent.click(await kaydet("Ticari avans faizi 01\\.01\\.2027"));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar[0].b).toBe(41550);
    expect(j.gecmis[0].ne).toMatch(/elle düzeltildi/);
  });

  it("Esc or emptying the field restores the proposed figure", async () => {
    const t = await hazir();
    ac(t, role([TAVAN(0), TAVAN(1)]).getir);
    fireEvent.click((await screen.findAllByRole("button", { name: /değeri değiştir$/ }))[0]!);
    fireEvent.change(await screen.findByLabelText("Yeni değer"), { target: { value: "99" } });
    fireEvent.keyDown(screen.getByLabelText("Yeni değer"), { key: "Escape" });
    expect(screen.queryByLabelText("Yeni değer")).toBeNull();
    expect(screen.getAllByRole("button", { name: /değeri değiştir$/ })[0]?.textContent).toBe("%40");
    fireEvent.click(screen.getAllByRole("button", { name: /değeri değiştir$/ })[0]!);
    fireEvent.change(await screen.findByLabelText("Yeni değer"), { target: { value: "" } });
    fireEvent.blur(screen.getByLabelText("Yeni değer"));
    expect(screen.getAllByRole("button", { name: /değeri değiştir$/ })[0]?.textContent).toBe("%40");
    fireEvent.click(await kaydet("Ticari avans faizi 01\\.01\\.2027"));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    expect(JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1])).satirlar[0].b).toBe(40000);
  });

  it("Yanlış is office-wide at once (no second step), nothing is written, and the calm line has Geri al", async () => {
    const t = await hazir();
    const r = role([TAVAN(0), TAVAN(1)]);
    ac(t, r.getir);
    fireEvent.click(await yanlis("Ticari avans faizi 01\\.01\\.2027"));
    await waitFor(() => expect(r.red).toEqual([{ anahtar: anahtar(TAVAN(0)), neden: "" }]));
    expect(await screen.findByText(/Yanlış olarak işaretlendi/)).toBeTruthy();
    expect(satirYazildi(t, "ticari-avans")).toBe(false);
    expect(dialog().textContent).not.toMatch(/01\.01\.2027 tarihinden itibaren %40(?!\d)/);
    fireEvent.click(screen.getByRole("button", { name: "Geri al" }));
    await waitFor(() => expect(r.red).toEqual([]));
    await waitFor(() => expect(dialog().textContent).toMatch(/01\.01\.2027 tarihinden itibaren %40(?!\d)/));
  });

  it("a proposal the publisher replaced meanwhile is refused with the reason, nothing written", async () => {
    const t = await hazir();
    const oneri = TAVAN(0);
    let b = oneri.b;
    const getir: OranGetir = async () => yanit({ acik: true, son4: "", sonKontrol: null, hata: null, oneriler: [{ ...oneri, b }] });
    ac(t, getir);
    const k = await kaydet("Ticari avans faizi 01\\.01\\.2027");
    b = 99;
    fireEvent.click(k);
    expect(await screen.findByText(/Öneri değişti/)).toBeTruthy();
    expect(satirYazildi(t, "ticari-avans")).toBe(false);
  });
});

describe("2.20.1: Hepsini kaydet", () => {
  const oniki = Array.from({ length: 12 }, (_, n) => (n < 8 ? TAVAN(n) : { tablo: "tufe", a: `2026-0${n - 7}-01`, b: 3100 + n, kaynak: "TCMB EVDS" }));

  it("the button says N, exactly the waiting count; one confirmation lists what will be written; no per-group button, no grouping switch", async () => {
    const t = await hazir();
    const once = ayarlar(t).length;
    ac(t, role(oniki).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    await within(dlg).findByRole("button", { name: "Hepsini kaydet (12)" });
    expect(within(dlg).queryByRole("radiogroup", { name: "Grupla" })).toBeNull();
    expect(within(dlg).queryByText("Tabloya göre")).toBeNull();
    expect(within(dlg).getAllByRole("button", { name: /Hepsini kaydet/ })).toHaveLength(1);
    fireEvent.click(within(dlg).getByRole("button", { name: "Hepsini kaydet (12)" }));
    const onay = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    expect(onay.querySelectorAll("li")).toHaveLength(12);
    expect(onay.textContent).toMatch(/Ticari avans faizi: 01\.01\.2027 tarihinden itibaren %40/);
    expect(within(onay).getByRole("button", { name: "Vazgeç" })).toBeTruthy();
    expect(ayarlar(t).length).toBe(once); // listed, nothing written yet
    fireEvent.click(within(onay).getByRole("button", { name: "12 öneriyi kaydet" }));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    expect(satirYazildi(t, "tufe")).toBe(true);
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.gecmis).toHaveLength(8); // every item is still recorded singly
    expect(await screen.findByText("12 öneri kaydedildi")).toBeTruthy();
  });

  it("a failure names which were not saved and leaves exactly those in the list", async () => {
    const t = await hazir();
    const liste = oniki.slice(0, 10).map((o) => ({ ...o }));
    let ilkB = liste[9]!.b;
    const getir: OranGetir = async () => yanit({ acik: true, son4: "", sonKontrol: null, hata: null, oneriler: liste.map((x, i) => (i === 9 ? { ...x, b: ilkB } : x)) });
    ac(t, getir);
    fireEvent.click(await screen.findByRole("button", { name: "Hepsini kaydet (10)" }));
    ilkB = 77; // the publisher replaces the last one while the list is open
    fireEvent.click(await screen.findByRole("button", { name: "10 öneriyi kaydet" }));
    expect(await screen.findByText(/^9 kaydedildi · 1 kaydedilemedi: .*TÜFE.*(Öneri değişti)/)).toBeTruthy();
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toHaveLength(8);
  });

  it("past periods are one closed line at the bottom, never in N; opened they have the same sentence, the same two buttons and their own Hepsini kaydet (M)", async () => {
    const t = await hazir();
    const gecmis = [2023, 2024].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2023, kaynak: "TCMB EVDS" }));
    ac(t, role([TAVAN(0), TAVAN(1), TAVAN(2)], { gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: gecmis }] }).getir);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    await within(dlg).findByRole("button", { name: "Hepsini kaydet (3)" });
    expect(within(dlg).getByText("3 bekliyor")).toBeTruthy();
    const ozet = within(dlg).getByText("Geçmiş dönemler (2)");
    expect(ozet.closest("details")?.open).toBe(false);
    fireEvent.click(ozet);
    expect(within(dlg).getByRole("button", { name: "Hepsini kaydet (2)" })).toBeTruthy();
    fireEvent.click(await kaydet("Ticari avans faizi 01\\.01\\.2023"));
    await waitFor(() => expect(satirYazildi(t, "ticari-avans")).toBe(true));
    expect(await screen.findByText("Geçmiş dönemler (1)")).toBeTruthy();
  });

  it("with nothing waiting: one line", async () => {
    const t = await hazir();
    ac(t, role([]).getir);
    expect(await screen.findByText("Bekleyen öneri yok.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hepsini|Kaydet/ })).toBeNull();
  });
});

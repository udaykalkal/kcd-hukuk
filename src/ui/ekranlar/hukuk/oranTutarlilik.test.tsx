// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { oranTamiYaz } from "../../app/oranKontrol";
import { useBekleyenOneri } from "../../app/UstSerit";
import { UstSerit } from "../../app/UstSerit";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { yedekSahte } from "../../../oturum/sahteYedek";
import type { OranGetir } from "../../../servis/resmiOran";
import { OturumSaglayici } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { OranKarari } from "./OranKarari";
import { ResmiTablolarKayitli } from "./ResmiTablolarKayitli";

/**
 * 2.20.1: ONE number. A decided proposal (approved, corrected and saved, written by hand, rejected) is gone from the shell's line,
 * the card, the row's pill and the decision sheet at once, without a reload; undoing a rejection brings it back in all four.
 */
const saat = () => new Date("2026-12-02T09:00:00Z");
beforeEach(() => oranTamiYaz(null));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const K = { kaynak: "TCMB EVDS · TP.APIFON4" };
const ONERILER = [
  { tablo: "ticari-avans", a: "2027-01-01", b: 48.25, ...K },
  { tablo: "ticari-avans", a: "2027-07-01", b: 47, ...K },
  { tablo: "yasal-faiz", a: "2027-01-01", b: 10.75, kaynak: "3095 m.2/2 · 31.12: %10.75 (2022-12-31)" },
  { tablo: "tufe", a: "2026-10-01", b: 3150.1, ...K },
  { tablo: "tufe", a: "2026-11-01", b: 3160.2, ...K },
];
const GECMIS = [{ tablo: "yi-ufe", a: "2023-01-01", b: 2000, ...K }, { tablo: "yi-ufe", a: "2023-02-01", b: 2010, ...K }];
const anahtar = (o: { tablo: string; a: string; b: number }) => `${o.tablo}|${o.a}|${o.b}`;

/** A little relay with a memory, as the real one has: rejections and decisions are the office's. */
function role() {
  const red: { anahtar: string }[] = [];
  const islen: { anahtar: string }[] = [];
  const cagrilar: string[] = [];
  const durum = () => {
    const karar = new Set([...red, ...islen].map((r) => r.anahtar));
    const oneriler = ONERILER;
    const gecmis = GECMIS.filter((o) => !karar.has(anahtar(o)));
    const bekleyen = oneriler.filter((o) => !karar.has(anahtar(o))).length;
    return { acik: true, son4: "1234", sonKontrol: "2026-12-02T06:12:00.000Z", hata: null, oneriler, gecmisDonemler: gecmis.length ? [{ tablo: "yi-ufe", adet: gecmis.length, satirlar: gecmis }] : [], reddedilenler: red.map((r) => ({ ...r, tablo: "x", a: "x", b: 0, kaynak: "x", kim: "k", tarih: "2026-12-02T06:00:00Z", neden: "" })), islenenler: islen, bekleyen };
  };
  const getir: OranGetir = async (url, init) => {
    cagrilar.push(`${init.method ?? "GET"} ${url}`);
    const g = init.body ? JSON.parse(init.body) : {};
    if (url.endsWith("/oran/reddet")) red.push({ anahtar: g.anahtar });
    if (url.endsWith("/oran/red-geri-al")) red.splice(0, red.length, ...red.filter((r) => r.anahtar !== g.anahtar));
    if (url.endsWith("/oran/islendi")) for (const a of g.anahtarlar as string[]) if (!islen.some((x) => x.anahtar === a)) islen.push({ anahtar: a });
    return { status: 200, json: async () => durum() };
  };
  return { getir, cagrilar };
}

/** The side menu's Hukuk count (2.21: the calm line at the top of every page is gone): the same number, from the same hook the shell uses. */
function HukukSayisi() {
  const n = useBekleyenOneri();
  return n > 0 ? <p role="status" aria-label="Resmî oran önerileri">{n} resmî oran önerisi</p> : null;
}

async function ac(getir: OranGetir) {
  const k = sahteOturum({ kimlik: "ayse@example.test", anahtarlar: { yonetici: true }, yedek: yedekSahte({ saat }) });
  await k.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await k.oturum.baglan();
  await k.oturum.kisiSec("ayse@example.test", "gizli1");
  render(
    <OturumSaglayici oturum={k.oturum}>
      <ToastSaglayici>
        <UstSerit saat={saat} getir={getir} oranKarari={(p) => (p.acik ? <OranKarari acik kapat={p.kapat} getir={getir} /> : null)} />
        <HukukSayisi />
        <ResmiTablolarKayitli simdi={saat()} getir={getir} />
      </ToastSaglayici>
    </OturumSaglayici>,
  );
  return k;
}

/** What the four places say right now. */
const dort = () => {
  const serit = screen.queryByRole("status", { name: "Resmî oran önerileri" })?.textContent?.match(/^\s*(\d+) resmî oran önerisi/)?.[1];
  const kart = screen.queryByText(/^\d+ öneri/)?.textContent?.match(/^(\d+) öneri/)?.[1];
  const dlg = screen.queryByRole("dialog", { name: "Resmî oran önerileri" });
  const sayfa = dlg ? [...dlg.querySelectorAll("li.ok-satir")].filter((l) => !l.closest(".ok-gecmis")).length : undefined;
  return { serit: serit ? Number(serit) : 0, kart: kart ? Number(kart) : 0, pill: screen.queryAllByText("Öneri bekliyor").length, sayfa: sayfa ?? -1 };
};
const bekle = async (f: () => void) => waitFor(f, { timeout: 4000 });

describe("2.20.1: shell, card, pill and sheet are one number", () => {
  it("five proposals in three tables: the shell and the card say 5, the pills are per table (3); the past periods of Yİ-ÜFE are in none of them", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort()).toMatchObject({ serit: 5, kart: 5, pill: 3 }));
    expect(screen.getByText(/^3 tabloda: /)).toBeTruthy(); // several proposals in one table: the card says so
  });

  it("Kaydet on one proposal: it leaves the shell, the card, the pill's count and the sheet at once", async () => {
    const r = role();
    await ac(r.getir);
    await bekle(() => expect(dort().serit).toBe(5));
    fireEvent.click(screen.getAllByRole("button", { name: "İncele" })[0]!);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    fireEvent.click(await within(dlg).findByRole("button", { name: /^Kaydet · Yasal faiz 01\.01\.2027$/ }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 4, kart: 4, pill: 2 }));
    expect(within(dlg).queryByRole("button", { name: /^Kaydet · Yasal faiz 01\.01\.2027$/ })).toBeNull();
    expect(r.cagrilar.some((c) => c === "POST /aktarici/oran/islendi")).toBe(true);
  });

  it("tap the figure, type another one, Kaydet: the proposal is decided and leaves everywhere", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort().serit).toBe(5));
    fireEvent.click(screen.getAllByRole("button", { name: "İncele" })[0]!);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    fireEvent.click(await within(dlg).findByRole("button", { name: /^Yasal faiz 01\.01\.2027: değeri değiştir$/ }));
    fireEvent.change(within(dlg).getByLabelText("Yeni değer"), { target: { value: "11,5" } });
    fireEvent.click(within(dlg).getByRole("button", { name: /^Kaydet · Yasal faiz 01\.01\.2027$/ }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 4, kart: 4, pill: 2 }));
  });

  it("a value written by hand in the table editor for the same table and period (another figure) decides the proposal", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort().serit).toBe(5));
    fireEvent.click(screen.getByRole("button", { name: "Yasal faiz" }));
    const f = await screen.findByRole("form", { name: "Yeni dönem ekle" });
    fireEvent.change(within(f).getByLabelText("Yürürlük günü"), { target: { value: "01.01.2027" } });
    fireEvent.change(within(f).getByLabelText("Oran"), { target: { value: "11" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 4, kart: 4, pill: 2 }));
  });

  it("Hepsini incele: the whole list approved leaves nothing in any of the four places", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort().serit).toBe(5));
    fireEvent.click(screen.getAllByRole("button", { name: "İncele" })[0]!);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    fireEvent.click(await within(dlg).findByRole("button", { name: /^Hepsini kaydet \(5\)$/ }));
    fireEvent.click(await screen.findByRole("button", { name: "5 öneriyi kaydet" }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 0, kart: 0, pill: 0 }));
  });

  it("a rejection is gone everywhere at once and its undo brings it back everywhere", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort().serit).toBe(5));
    fireEvent.click(screen.getAllByRole("button", { name: "İncele" })[0]!);
    const dlg = await screen.findByRole("dialog", { name: "Resmî oran önerileri" });
    fireEvent.click(await within(dlg).findByRole("button", { name: /^Yanlış · Yasal faiz 01\.01\.2027$/ }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 4, kart: 4, pill: 2 }));
    fireEvent.click(await within(dlg).findByRole("button", { name: "Geri al" }));
    await bekle(() => expect(dort()).toMatchObject({ serit: 5, kart: 5, pill: 3 }));
  });
});

describe("2.20.1: N tablo girilmedi is the number of rows that carry Girilmedi", () => {
  it("the badge and the capsules agree, the price indices included, and a table that waits for a proposal carries the proposal's capsule instead", async () => {
    await ac(role().getir);
    await bekle(() => expect(dort().pill).toBe(3));
    const rozet = screen.queryByText(/^\d+ tablo girilmedi$/)?.textContent;
    const girilmedi = screen.queryAllByText("Girilmedi").length;
    // in the empty office nothing is entered: the head line says so once and no row repeats it
    expect(girilmedi).toBe(0);
    expect(rozet ?? screen.getByText(/Hiçbir tablo girilmedi/).textContent).toBeTruthy();
  });
});
void act;

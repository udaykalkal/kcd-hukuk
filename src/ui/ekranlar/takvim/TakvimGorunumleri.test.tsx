// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Deger } from "../../../cekirdek/kayit";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import ofisVerisi from "../../../oturum/sahteOfis.json";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

/** Wednesday 25 November 2026, 12:00 in Istanbul. */
const SIMDI = new Date("2026-11-25T09:00:00Z");

interface Tanim {
  ad: string;
  sekmeler: Record<string, Deger[][]>;
  idler: Record<string, number>;
}
const OFIS = ofisVerisi as unknown as Record<string, Tanim>;

/** The made-up office with a few entries on the week of 23 November: hearings, a görev, a süre and a toplantı. */
function tohumla(t: SahteOturum, uc = false): void {
  const durusma = OFIS[SAHTE_DOSYA.durusma ?? ""];
  const uygulama = OFIS[SAHTE_DOSYA.uygulama ?? ""];
  if (!durusma || !uygulama) throw new Error("fixture");
  const dBas = durusma.sekmeler.DURUŞMALAR?.[0] ?? [];
  const satir = (bas: Deger[], d: Record<string, Deger>): Deger[] => bas.map((b) => d[String(b)] ?? "");
  const durusmaSatiri = (no: string, tarih: string, saat: string, mahkeme: string, katilan: string, sonuc = "") => satir(dBas, { "KCD NO": no, "TARİH": tarih, "SAAT": saat, "MAHKEME": mahkeme, "DOSYA KCD NO": "D-0001", "KATILAN": katilan, "SONUÇ": sonuc });
  t.sheets.dosyaKur(SAHTE_DOSYA.durusma ?? "", durusma.ad, {
    ...durusma.sekmeler,
    DURUŞMALAR: [
      dBas,
      durusmaSatiri("E-0001", "24.11.2026", "09:30", "Konya 2. Asliye Ticaret Mahkemesi", "AY"),
      durusmaSatiri("E-0002", "24.11.2026", "10:00", "Ankara 5. İş Mahkemesi", "AY"),
      ...(uc ? [["E-0007", "15:00"], ["E-0008", "15:15"], ["E-0009", "15:30"]].map(([no, saat]) => durusmaSatiri(no ?? "", "25.11.2026", saat ?? "", "Konya 6. Asliye Hukuk Mahkemesi", "AY")) : []),
      durusmaSatiri("E-0003", "26.11.2026", "11:00", "Konya 1. İş Mahkemesi", "SK"),
      durusmaSatiri("E-0006", "27.11.2026", "14:00", "Konya 4. Asliye Ticaret Mahkemesi", "AY"),
      ...Array.from({ length: 44 }, (_, i) => {
        const g = new Date(Date.UTC(2026, 2, 1 + i * 4));
        const tarih = `${String(g.getUTCDate()).padStart(2, "0")}.${String(g.getUTCMonth() + 1).padStart(2, "0")}.${g.getUTCFullYear()}`;
        return durusmaSatiri(`E-1${String(i).padStart(3, "0")}`, tarih, "10:00", "Konya 7. Asliye Hukuk Mahkemesi", i % 9 === 0 ? "SK" : "AY");
      }),
      ...[0, 1, 2].map((i) => durusmaSatiri(`E-2${i}`, `1${i}.01.2024`, "10:00", "Bursa 1. Asliye Hukuk Mahkemesi", "AY")),
      durusmaSatiri("E-0005", "23.11.2026", "10:00", "Konya 3. Asliye Hukuk Mahkemesi", "AY"),
    ],
  }, { sekmeIdleri: durusma.idler });
  const dosya = OFIS[SAHTE_DOSYA.dosya ?? ""];
  if (!dosya) throw new Error("fixture");
  const davaSatirlari = (dosya.sekmeler.DAVALAR ?? []).map((r, i, hepsi) => (i === 0 ? r : r.map((h, j) => (hepsi[0]?.[j] === "KARŞI TARAF" ? "AKKUŞ GIDA" : h))));
  t.sheets.dosyaKur(SAHTE_DOSYA.dosya ?? "", dosya.ad, { ...dosya.sekmeler, DAVALAR: davaSatirlari }, { sekmeIdleri: dosya.idler });
  const gBas = uygulama.sekmeler.GÖREVLER?.[0] ?? [];
  const sBas = uygulama.sekmeler.SÜRELER?.[0] ?? [];
  const gorev = (no: string, son: string, is: string, p: Record<string, Deger> = {}) => satir(gBas, { "KCD NO": no, "DURUM": "Açık", "SON TARİH": son, "GÖREV": is, "DOSYA NO": "D-0001", "SORUMLU": "AY", ...p });
  t.sheets.dosyaKur(SAHTE_DOSYA.uygulama ?? "", uygulama.ad, {
    ...uygulama.sekmeler,
    GÖREVLER: [
      gBas,
      gorev("G-0001", "24.11.2026", "Dilekçe hazırla"),
      gorev("G-0002", "27.11.2026", "Müvekkille görüşme", { "TÜR": "Toplantı", "SAAT": "15:00" }),
      gorev("G-0003", "24.11.2026", "Harç yatır"),
      gorev("G-0004", "24.11.2026", "Vekaletname al"),
      ...[0, 1, 2, 3, 4].map((i) => gorev(`G-01${i}`, "25.11.2026", `Gün boyu iş ${i}`, i === 0 ? { "DURUM": "Tamamlandı" } : {})),
    ],
    SÜRELER: [sBas, satir(sBas, { "KCD NO": "S-0001", "DOSYA NO": "D-0001", "SÜRE TÜRÜ": "İstinaf", "SON GÜN": "27.11.2026", "DURUM": "Onaylandı", "SORUMLU": "AY" })],
  }, { sekmeIdleri: uygulama.idler });
}

async function hazir(uc = false): Promise<SahteOturum> {
  const t = sahteOturum();
  tohumla(t, uc);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={SIMDI} />
    </OturumSaglayici>,
  );
const sayi = async () => (await screen.findByRole("status", { name: "Kayıt sayısı" })).textContent;
const aralik = () => screen.getByRole("status", { name: "Gösterilen aralık" }).textContent;
const arac = () => within(screen.getByRole("toolbar", { name: "Takvim araçları" }));
/** The kinds and the weekend switch are in the Filtre sheet: open it (a second call leaves it open). */
const filtreAc = () => {
  if (!screen.queryByRole("dialog", { name: "Filtre" })) fireEvent.click(arac().getByRole("button", { name: /^Filtre/ }));
  return within(screen.getByRole("dialog", { name: "Filtre" }));
};

function telefon(acik: boolean, yalnizTablet = false) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (q: string) => ({ matches: acik && (q.includes("899") || (!yalnizTablet && q.includes("599"))), media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false }),
  });
}

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#takvim";
  telefon(false);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  Reflect.deleteProperty(window, "matchMedia");
});

describe("Takvim: week and month", () => {
  it("opens on this week with Benim: my entries only, and the range in words", async () => {
    ac(await hazir());
    expect(await sayi()).toBe("14 kayıt");
    expect(aralik()).toBe("23–29 Kasım 2026");
    expect(screen.getByRole("grid", { name: "Hafta" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^24 Kasım 2026: 2 duruşma/ }).textContent).toBe("2 duruşma · 09:30");
    expect(screen.getByRole("button", { name: /^Süre, 27 Kasım, İstinaf, Kurgu – Akkuş Gıda, D-0001/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Toplantı, 27 Kasım 15:00 Müvekkille görüşme/ })).toBeTruthy();
    // SK's hearing is not mine
    expect(screen.queryByRole("button", { name: /^Duruşma, 26 Kasım 11:00/ })).toBeNull();
  });

  it("Benim and Herkes change the count", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const benim = Number((await sayi())?.split(" ")[0]);
    fireEvent.click(filtreAc().getByRole("button", { name: "Herkes" }));
    await waitFor(() => expect(Number(screen.getByRole("status", { name: "Kayıt sayısı" }).textContent?.split(" ")[0])).toBe(benim + 1));
    expect(screen.getByRole("button", { name: /^Duruşma, 26 Kasım 11:00/ })).toBeTruthy();
  });

  it("previous, next and Bugün move the range", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Sonraki hafta" }));
    expect(aralik()).toBe("30 Kasım – 6 Aralık 2026");
    fireEvent.click(arac().getByRole("button", { name: "Önceki hafta" }));
    fireEvent.click(arac().getByRole("button", { name: "Önceki hafta" }));
    expect(aralik()).toBe("16–22 Kasım 2026");
    fireEvent.click(arac().getByRole("button", { name: "Bugün" }));
    expect(aralik()).toBe("23–29 Kasım 2026");
  });

  it("switching the view keeps the date; the month steps by months", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Sonraki hafta" }));
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    expect(aralik()).toBe("Aralık 2026");
    expect(screen.getByRole("grid", { name: "Ay" })).toBeTruthy();
    fireEvent.click(arac().getByRole("button", { name: "Sonraki ay" }));
    expect(aralik()).toBe("Ocak 2027");
    fireEvent.click(arac().getByRole("button", { name: "Bugün" }));
    fireEvent.click(arac().getByRole("button", { name: "Hafta" }));
    expect(aralik()).toBe("23–29 Kasım 2026");
  });

  it("an empty week keeps the grid and says so quietly", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    for (let i = 0; i < 6; i++) fireEvent.click(arac().getByRole("button", { name: "Sonraki hafta" }));
    expect(screen.getByRole("grid", { name: "Hafta" })).toBeTruthy();
    expect(screen.getByText("Bu aralıkta kayıt yok.")).toBeTruthy();
  });

  it("the kinds can be switched off, but never all", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const sheet = filtreAc();
    fireEvent.click(sheet.getByRole("button", { name: "Duruşma" }));
    expect(screen.queryByRole("button", { name: /^Duruşma, 24 Kasım/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Süre, 27 Kasım/ })).toBeTruthy();
    for (const ad of ["Süre", "Görev", "Toplantı", "Arabuluculuk"]) fireEvent.click(sheet.getByRole("button", { name: ad }));
    expect(sheet.getByRole("button", { name: "Arabuluculuk" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Takvim: clashes", () => {
  it("two hearings of mine that overlap are marked, counted above the grid and listed", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const blok = screen.getByRole("button", { name: /^24 Kasım 2026: 2 duruşma/ });
    expect(blok.className).toContain("tkv-cakisma");
    expect(blok.querySelector(".tkv-uyari")).toBeNull();
    const satir = screen.getByRole("button", { name: "1 çakışma · Göster" });
    fireEvent.click(satir);
    const pen = await screen.findByRole("dialog", { name: "Çakışmalar" });
    expect(within(pen).getAllByRole("button", { name: /^Duruşma, 24 Kasım/ })).toHaveLength(2);
  });
});

describe("Takvim: an entry opens its record", () => {
  it("a coming hearing opens its window with the row actions", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(screen.getByRole("button", { name: /^Duruşma, 27 Kasım 14:00/ }));
    const pen = await screen.findByRole("dialog", { name: "Duruşma" });
    expect(within(pen).getByText(/Konya 4\. Asliye Ticaret Mahkemesi/)).toBeTruthy();
    expect(within(pen).getByRole("link", { name: "Dosyayı aç" }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(pen).getByRole("button", { name: /işlemleri/ })).toBeTruthy();
  });

  it("a past hearing without a result carries a mark and goes straight to the result form", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const b = screen.getByRole("button", { name: /^Duruşma, 23 Kasım 10:00 .*Sonuç bekleniyor/ });
    expect(b.querySelector(".tkv-nokta-uyari")).not.toBeNull();
    await act(async () => {
      fireEvent.click(b);
    });
    expect(await screen.findByRole("dialog", { name: "Duruşma sonucu" })).toBeTruthy();
  });

  it("a süre and a görev open their windows", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(screen.getByRole("button", { name: /^Süre, 27 Kasım, İstinaf/ }));
    expect(await screen.findByRole("dialog", { name: "Süre" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Süre" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /^Görev, 24 Kasım, Dilekçe hazırla/ }));
    expect(await screen.findByRole("dialog", { name: "Görev" })).toBeTruthy();
  });
});

describe("Takvim: month", () => {
  it("shows three lines and +N; +N opens the day's list; an empty day opens the form with its date", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    const ay = await screen.findByRole("grid", { name: "Ay" });
    expect(ay.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
    // the 24th has two hearings and three görev: three lines are drawn and +2 is left
    const daha = within(ay).getByRole("button", { name: /24 Kasım 2026: 2 kayıt daha/ });
    expect(daha.textContent).toBe("+2");
    fireEvent.click(daha);
    const pen = await screen.findByRole("dialog", { name: /24 Kasım 2026/ });
    expect(within(pen).getAllByRole("button", { name: /^(Duruşma|Görev|Süre|Toplantı),/ })).toHaveLength(5);
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(within(ay).getByRole("button", { name: /28 Kasım 2026, kayıt yok/ }));
    const form = await screen.findByRole("form", { name: "Yeni duruşma" });
    expect((within(form).getByLabelText("Tarih") as HTMLInputElement).value).toBe("28.11.2026");
  });

  it("arrow keys move between days and Enter's button opens the day; T goes to today", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    const ay = await screen.findByRole("grid", { name: "Ay" });
    const gun = (n: number) => within(ay).getByRole("button", { name: new RegExp(`^\\S+ ${n} Kasım 2026`) });
    gun(25).focus();
    fireEvent.keyDown(gun(25), { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(gun(26)));
    fireEvent.keyDown(gun(26), { key: "ArrowDown" });
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toMatch(/3 Aralık 2026/));
    expect(aralik()).toBe("Aralık 2026");
    fireEvent.keyDown(document.body, { key: "t" });
    await waitFor(() => expect(aralik()).toBe("Kasım 2026"));
  });
});

describe("Takvim: overlapping entries", () => {
  it("entries that overlap share one readable block with the count and the first time; it opens the day's list", async () => {
    ac(await hazir(true));
    const grid = await screen.findByRole("grid", { name: "Hafta" });
    expect(within(grid).queryByRole("button", { name: /^Duruşma, 25 Kasım 15:00/ })).toBeNull();
    const blok = within(grid).getByRole("button", { name: /^25 Kasım 2026: 3 duruşma/ });
    expect(blok.textContent).toBe("3 duruşma · 15:00");
    fireEvent.click(blok);
    const pen = await screen.findByRole("dialog");
    for (const saat of ["15:00", "15:15", "15:30"]) expect(within(pen).getByRole("button", { name: new RegExp(`^Duruşma, 25 Kasım ${saat}`) })).toBeTruthy();
  });
  it("an entry keeps its time as its own part, so a narrow lane can show the time alone", async () => {
    ac(await hazir());
    const dugme = await screen.findByRole("button", { name: /^Duruşma, 27 Kasım 14:00/ });
    expect(dugme.querySelector(".tkv-oge-saat")?.textContent).toBe("14:00");
    expect(dugme.querySelector(".tkv-oge-ad")?.textContent).toContain("Konya 4. Asliye Ticaret");
  });
});

describe("Takvim: the calendar line of the ⋯ menu", () => {
  /** `sutun`/`deger`: what every row of TAKVİMLER gets in that column (3 = TAKVİM ID, 4 = YAZMA) before the office is read. */
  const yonetici = async (evet: boolean, degistir?: { sutun: 3 | 4; deger: string }) => {
    const t = sahteOturum({ anahtarlar: { yonetici: evet } });
    tohumla(t);
    const satirSayisi = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER")?.length ?? 0;
    if (degistir) for (let satir = 2; satir <= satirSayisi; satir++) t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", satir, degistir.sutun, degistir.deger);
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    return t;
  };
  const menu = async () => {
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(await screen.findByRole("button", { name: "Diğer işlemler" }));
    await screen.findByRole("menuitem", { name: "Takvimi yeniden eşitle" });
  };

  it("says nothing on a fresh page when a calendar is bound and written: nothing was synced yet, that is not “not connected”", async () => {
    ac(await yonetici(true));
    await menu();
    expect(screen.queryByText(/Google Takvim bağlı değil/)).toBeNull();
    expect(screen.queryByText(/yalnız okunur/)).toBeNull();
  });
  it("with no calendar bound: no button of the header, a yönetici finds a disabled line of the ⋯ menu", async () => {
    ac(await yonetici(true, { sutun: 3, deger: "" }));
    await screen.findByRole("grid", { name: "Hafta" });
    expect(screen.queryByRole("button", { name: /Google Takvim bağlı değil/ })).toBeNull();
    await menu();
    const satir = screen.getByRole("menuitem", { name: /Google Takvim bağlı değil/ });
    expect(satir.hasAttribute("disabled")).toBe(true);
    expect(satir.textContent).toContain("Kayıtlar yalnız programda görünür");
  });
  it("with calendars bound for reading only it says that", async () => {
    ac(await yonetici(true, { sutun: 4, deger: "YOK" }));
    await menu();
    const satir = screen.getByRole("menuitem", { name: /Google Takvim yalnız okunur/ });
    expect(satir.hasAttribute("disabled")).toBe(true);
    expect(satir.textContent).toContain("Takvime bir şey yazılmaz");
    expect(screen.queryByText(/Google Takvim bağlı değil/)).toBeNull();
  });
  it("a lawyer sees nothing of it", async () => {
    ac(await yonetici(false, { sutun: 3, deger: "" }));
    await menu();
    expect(screen.queryByText(/Google Takvim bağlı değil/)).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Google Takvim/ })).toBeNull();
  });
});

describe("Takvim: phone", () => {
  it("‹ › Bugün and the actions; the short range as the title; the views; Benim/Herkes with Filtre; the kinds are in the sheet; the page draws no add button of its own: the shell's Yeni is the one; live count", async () => {
    telefon(true);
    ac(await hazir());
    await screen.findByLabelText("Hafta");
    expect(aralik()).toBe("23–29 Kas");
    expect(screen.getByRole("status", { name: "Hafta numarası" }).textContent).toBe("· 48. hafta");
    const bar = arac();
    expect(bar.queryByRole("button", { name: /Yeni kayıt/ })).toBeNull();
    expect(screen.getByRole("status", { name: "Kayıt sayısı" }).textContent).toMatch(/kayıt/);
    const satirlar = screen.getByRole("toolbar", { name: "Takvim araçları" }).children;
    expect(satirlar).toHaveLength(2);
    expect(within(satirlar[0] as HTMLElement).getByRole("button", { name: "Önceki hafta" })).toBeTruthy();
    expect(within(satirlar[0] as HTMLElement).getByRole("button", { name: "Bugün" })).toBeTruthy();
    expect(within(satirlar[1] as HTMLElement).getByRole("button", { name: "Hafta" })).toBeTruthy();
    // 19-F2-02: the person scope is inside the one Filtre control, not beside it
    expect(within(satirlar[1] as HTMLElement).queryByRole("button", { name: "Herkes" })).toBeNull();
    expect(within(satirlar[1] as HTMLElement).getByRole("button", { name: /^Filtre/ })).toBeTruthy();
    expect(within(satirlar[1] as HTMLElement).queryByRole("button", { name: "Duruşma" })).toBeNull();
    expect(filtreAc().getByRole("button", { name: "Duruşma" })).toBeTruthy();
    expect(filtreAc().getByRole("button", { name: "Herkes" })).toBeTruthy();
  });

  it("the week is an agenda (empty days collapsed), the month a grid of dots with the chosen day below", async () => {
    telefon(true);
    ac(await hazir());
    const gundem = await screen.findByLabelText("Hafta");
    expect(screen.queryByRole("grid", { name: "Hafta" })).toBeNull();
    // seven days: the days with records (and today) are sections; the empty days are one line per run (19-UB-11)
    const bolumler = within(gundem).getAllByRole("region");
    expect(bolumler.length).toBeLessThan(7);
    expect(gundem.textContent).toMatch(/: kayıt yok/);
    expect(gundem.textContent).not.toContain("—");
    expect(within(within(gundem).getByRole("region", { name: /^Salı 24 Kasım 2026/ })).getAllByRole("button").length).toBeGreaterThan(0);
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    const ay = await screen.findByRole("grid", { name: "Ay" });
    expect(ay.querySelectorAll(".tkv-nokta").length).toBeGreaterThan(0);
    expect(ay.querySelectorAll('[role="gridcell"] .tkv-oge')).toHaveLength(0);
    fireEvent.click(within(ay).getByRole("button", { name: /24 Kasım 2026, \d+ kayıt/ }));
    const secili = await screen.findByRole("region", { name: /^Salı 24 Kasım 2026/ });
    expect(within(secili).getAllByRole("button", { name: /^Duruşma, 24 Kasım/ })).toHaveLength(2);
  });
});

describe("Takvim: controls before content", () => {
  it("19-F2 item 2: at most seven controls in the bar (a segmented switch counts as one), and the result notice is not among them", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const bar = screen.getByRole("toolbar", { name: "Takvim araçları" });
    const tek = [...bar.querySelectorAll("button, a")].filter((b) => !b.closest(".seg"));
    const grup = bar.querySelectorAll(".seg").length;
    expect(tek.length + grup).toBeLessThanOrEqual(7);
    expect(within(bar).queryByRole("status", { name: "Sonuç bekleyen duruşmalar" })).toBeNull();
  });
});

describe("Takvim: tablet", () => {
  it("19-F2-05: up to 899 px the week is the agenda (the grid would cut its last days), the controls stay the desktop ones", async () => {
    telefon(true, true);
    ac(await hazir());
    await screen.findByLabelText("Hafta");
    expect(screen.queryByRole("grid", { name: "Hafta" })).toBeNull();
    expect(aralik()).toBe("23–29 Kasım 2026");
  });
});

describe("Takvim: address", () => {
  it("the state is written to the hash and read back from it", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(location.hash).toBe("#takvim");
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    fireEvent.click(filtreAc().getByRole("button", { name: "Herkes" }));
    fireEvent.click(filtreAc().getByRole("button", { name: "Görev" }));
    await waitFor(() => expect(location.hash).toBe("#takvim?g=ay&k=herkes&tur=durusma&tur=sure&tur=toplanti&tur=arabuluculuk"));
    cleanup();
    location.hash = "#takvim?g=ay&t=2026-12-03&k=herkes&tur=durusma";
    ac(await hazir());
    await screen.findByRole("grid", { name: "Ay" });
    expect(aralik()).toBe("Aralık 2026");
    expect(filtreAc().getByRole("button", { name: "Herkes" }).getAttribute("aria-pressed")).toBe("true");
    const sheet = filtreAc();
    expect(sheet.getByRole("button", { name: "Görev" }).getAttribute("aria-pressed")).toBe("false");
    expect(sheet.getByRole("button", { name: "Duruşma" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("Liste is still reachable and lists the hearings", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    await waitFor(() => expect(location.hash).toBe("#takvim?g=liste"));
    expect(screen.queryByRole("grid", { name: "Hafta" })).toBeNull();
    expect(arac().queryByRole("button", { name: /Yeni kayıt/ })).toBeNull();
  });
});

describe("Takvim: hearings waiting for a result", () => {
  it("one notice line instead of a list; the number follows Benim and Herkes, and old ones are counted apart", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const bildirim = screen.getByRole("status", { name: "Sonuç bekleyen duruşmalar" });
    expect(bildirim.textContent).toContain("42 duruşmanın sonucu bekleniyor");
    expect(screen.queryByText(/E-1000/)).toBeNull();
    fireEvent.click(filtreAc().getByRole("button", { name: "Herkes" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Sonuç bekleyen duruşmalar" }).textContent).toContain("47 duruşmanın sonucu bekleniyor"));
  });

  it("the window lists them newest first with human titles, 20 a page, searchable; a record number is never a title", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(within(screen.getByRole("status", { name: "Sonuç bekleyen duruşmalar" })).getByRole("button", { name: /Göster$/ }));
    const pen = await screen.findByRole("dialog", { name: "Sonuç bekleyen duruşmalar" });
    expect(within(pen).getAllByRole("button", { name: /^Sonucu gir/ })).toHaveLength(20);
    expect(within(pen).getByText("Sayfa 1 / 3")).toBeTruthy();
    expect(pen.textContent).not.toMatch(/E-\d{4}/);
    // each row is titled by its day, hour, short court and dosya number, the parties under it
    const ilk = within(pen).getAllByRole("listitem")[0];
    expect(ilk?.querySelector(".ls-t")?.textContent).toBe("24 Kas 10:00 · Ank. 5. İş · D-0001");
    expect(ilk?.querySelector(".ls-a")?.textContent).toContain("Kurgu – Akkuş Gıda");
    fireEvent.click(within(pen).getByRole("button", { name: "Sonraki" }));
    expect(within(pen).getByText("Sayfa 2 / 3")).toBeTruthy();
    fireEvent.change(within(pen).getByRole("searchbox"), { target: { value: "konya 3" } });
    expect(within(pen).getAllByRole("button", { name: /^Sonucu gir/ })).toHaveLength(1);
    // the three from 2024 are behind a toggle
    expect(within(pen).getByText(/Bir yıldan eski: 3/)).toBeTruthy();
    fireEvent.change(within(pen).getByRole("searchbox"), { target: { value: "bursa" } });
    expect(within(pen).queryAllByRole("button", { name: /^Sonucu gir/ })).toHaveLength(0);
    fireEvent.click(within(pen).getByRole("button", { name: "Listeye ekle" }));
    expect(within(pen).getAllByRole("button", { name: /^Sonucu gir/ })).toHaveLength(3);
  });
});

describe("Takvim: all-day strip", () => {
  it("a finished entry is not struck through but dimmed with a check mark; more than three collapse to +N", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const bitti = screen.getByRole("button", { name: /^Görev, 25 Kasım, Gün boyu iş 0, .*Yapıldı/ });
    expect(bitti.className).toContain("tkv-d-yapildi");
    expect(bitti.textContent).toContain("✓");
    const daha = screen.getByRole("button", { name: /25 Kasım 2026: 2 kayıt daha/ });
    expect(daha.textContent).toBe("+2");
    expect(screen.queryByRole("button", { name: /Gün boyu iş 4/ })).toBeNull();
    fireEvent.click(daha);
    expect(screen.getByRole("button", { name: /Gün boyu iş 4/ })).toBeTruthy();
  });
});

describe("Takvim: an entry in the grid", () => {
  it("shows two lines, hour with the short court and the parties; esas, sorumlu and the state wait on hover", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const b = screen.getByRole("button", { name: /^Duruşma, 27 Kasım 14:00/ });
    expect(b.querySelector(".tkv-oge-b")?.textContent).toBe("14:00 Konya 4. Asliye Ticaret");
    expect(b.querySelector(".tkv-oge-a")?.textContent).toBe("Kurgu – Akkuş Gıda");
    expect(b.getAttribute("title")).toContain("Sorumlu: AY");
    expect(b.getAttribute("title")).toContain("Yaklaşıyor");
  });

  it("a hearing whose hour has passed says 'Sonuç bekleniyor' on hover and in its name", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const b = screen.getByRole("button", { name: /^Duruşma, 23 Kasım 10:00/ });
    expect(b.getAttribute("title")).toContain("Sonuç bekleniyor");
    expect(b.getAttribute("title")).not.toContain("girilmedi");
  });

  it("the kinds in the Filtre sheet are the five, each with its own colour class: Deniz, Kiremit, Kum, Gök, Gül", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const turler = within(filtreAc().getByRole("group", { name: "Kayıt türleri" })).getAllByRole("button");
    expect(turler.map((x) => [x.textContent, [...x.classList].find((c) => c.startsWith("tkv-t-"))])).toEqual([
      ["Duruşma", "tkv-t-durusma"], ["Süre", "tkv-t-sure"], ["Görev", "tkv-t-gorev"], ["Toplantı", "tkv-t-toplanti"], ["Arabuluculuk", "tkv-t-arabuluculuk"],
    ]);
    expect(screen.getByRole("button", { name: /^Duruşma, 27 Kasım 14:00/ }).className).toContain("tkv-t-durusma");
    expect(screen.getByRole("button", { name: /^Süre, 27 Kasım/ }).className).toContain("tkv-t-sure");
  });

  it("every kind's class sets its colour from the one kind map", () => {
    const css = readFileSync(join(process.cwd(), "src/ui/gorunum/takvim.css"), "utf8");
    const harita: Record<string, string> = { durusma: "--k-durusma", sure: "--k-sure", gorev: "--k-gorev", toplanti: "--k-toplanti", arabuluculuk: "--k-arb" };
    for (const [tur, k] of Object.entries(harita)) expect(css).toMatch(new RegExp(`\\.tkv-t-${tur} \\{ --tkv-w: var\\(${k}-w\\); --tkv-f: var\\(${k}-f\\);`));
  });
});

describe("Takvim: the day names", () => {
  it("each column is headed by its own short name; Saturday and Sunday are not both 'Paz' or 'Cum'", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const adlar = screen.getAllByRole("columnheader").map((x) => x.querySelector(".tkv-gun-ad")?.textContent);
    expect(adlar).toEqual(["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]);
  });
});

describe("Takvim: the range", () => {
  it("reads the days with the month and year, and the ISO week number beside it", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(aralik()).toBe("23–29 Kasım 2026");
    expect(screen.getByRole("status", { name: "Hafta numarası" }).textContent).toBe("48. hafta");
    fireEvent.click(arac().getByRole("button", { name: "Sonraki hafta" }));
    expect(screen.getByRole("status", { name: "Hafta numarası" }).textContent).toBe("49. hafta");
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    expect(screen.queryByRole("status", { name: "Hafta numarası" })).toBeNull();
  });
});

describe("Takvim: weekends", () => {
  const kolon = () => (screen.getByRole("grid", { name: "Hafta" }) as HTMLElement).style.getPropertyValue("--tkv-kolon");

  it("the weekend columns are half as wide as a day of the week", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(kolon()).toMatch(/repeat\(5, minmax\(0, 1fr\)\) repeat\(2, minmax\(0, \.5fr\)\)/);
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
  });

  it("'Hafta sonu gizle' takes them out, 'Hafta sonunu göster' brings them back, and the choice is kept for this person on this device", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(filtreAc().getByRole("button", { name: "Hafta sonu gizle" }));
    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
    expect(kolon()).not.toContain(".5fr");
    expect(localStorage.getItem("kcd2:takvim:haftaSonuGizli:ay")).toBe("1");
    cleanup();
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
    fireEvent.click(filtreAc().getByRole("button", { name: "Hafta sonunu göster" }));
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    expect(localStorage.getItem("kcd2:takvim:haftaSonuGizli:ay")).toBe("0");
  });

  it("the toggle is only offered where there are weekend columns: the week, not the month or the list", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(filtreAc().getByRole("button", { name: "Hafta sonu gizle" })).toBeTruthy();
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    expect(filtreAc().queryByRole("button", { name: "Hafta sonu gizle" })).toBeNull();
  });
});

describe("Takvim: Bugün", () => {
  it("is always on: on this week it scrolls the grid to the now-line, on another week it jumps to today's week", async () => {
    ac(await hazir());
    const izgara = (await screen.findByRole("grid", { name: "Hafta" })) as HTMLElement;
    const bugun = arac().getByRole("button", { name: "Bugün" });
    expect(bugun.hasAttribute("disabled")).toBe(false);
    izgara.scrollTop = 0;
    fireEvent.click(bugun);
    // 12:00 now, the grid begins at 08:00: the line is about an hour from the top of the view
    expect(izgara.scrollTop).toBeGreaterThan(0);
    fireEvent.click(arac().getByRole("button", { name: "Sonraki hafta" }));
    expect(aralik()).toBe("30 Kasım – 6 Aralık 2026");
    expect(arac().getByRole("button", { name: "Bugün" }).hasAttribute("disabled")).toBe(false);
    fireEvent.click(arac().getByRole("button", { name: "Bugün" }));
    expect(aralik()).toBe("23–29 Kasım 2026");
  });
});

describe("Takvim: the ⋯ menu and the list", () => {
  // the import of the old hearing list went with the spreadsheets; the menu line led to a page that has no such tool
  it("the ⋯ menu offers the re-sync and no import of an old list", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(screen.queryByRole("menuitem")).toBeNull();
    fireEvent.click(arac().getByRole("button", { name: "Diğer işlemler" }));
    await screen.findByRole("menuitem", { name: "Takvimi yeniden eşitle" });
    expect(screen.queryByText(/Eski duruşma listesi/)).toBeNull();
  });

  it("a list row reads 'day hour · court · dosya', never a record number", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    const satir = await screen.findByText("27 Kas 14:00 · Konya 4. Asliye Ticaret · D-0001");
    expect(satir.closest("li")?.textContent).toContain("Kurgu – Akkuş Gıda");
    expect(screen.getAllByRole("list").map((x) => x.textContent).join(" ")).not.toMatch(/E-\d{4}/);
  });
});

describe("Takvim › Liste: every chosen kind (2.18)", () => {
  it("choosing only Süre lists the deadline with its own label and no hearing action", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    const sheet = filtreAc();
    for (const ad of ["Duruşma", "Görev", "Toplantı", "Arabuluculuk"]) {
      const d = sheet.getByRole("button", { name: ad });
      if (d.getAttribute("aria-pressed") === "true") fireEvent.click(d);
    }
    expect(await screen.findByText("Ajanda listesi")).toBeTruthy();
    // the row's title comes first; since 17-U-03 the row may also hold the small "İstinaf dilekçesi aç" button
    const satir = (await screen.findAllByText(/İstinaf/))[0]?.closest("li") as HTMLElement;
    expect(within(satir).getByText("Süre", { selector: ".kapsul, .kps, span" })).toBeTruthy();
    expect(within(satir).queryByRole("button", { name: /Sonucu gir|Sonuç gir/ })).toBeNull();
    // a hearing never shows up when only Süre is chosen
    expect(screen.queryByText("26 Kas 11:00 · Konya 1. İş · D-0001")).toBeNull();
  });

  it("19-F2-05 (point 9): the list says its count once (the line beside Filtre), not again per kind in the heading", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    await screen.findByText("Ajanda listesi");
    expect(screen.queryByRole("status", { name: "Türlere göre kayıt sayısı" })).toBeNull();
    expect(screen.getByRole("status", { name: "Kayıt sayısı" }).textContent).toMatch(/kayıt/);
  });
});

describe("Takvim › Liste follows the same scope as Hafta and Ay (05.12.2026)", () => {
  const baskasinin = /^26 Kas 11:00 · Konya 1\. İş/;
  const benim = /^27 Kas 14:00 · Konya 4\./;

  it("Benim shows only my coming records; Herkes shows the others too", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    expect(await screen.findByText(benim)).toBeTruthy();
    expect(screen.queryByText(baskasinin)).toBeNull();
    fireEvent.click(filtreAc().getByRole("button", { name: "Herkes" }));
    expect(await screen.findByText(baskasinin)).toBeTruthy();
  });

  it("a person filter in the address holds in the list and is shown as a chip", async () => {
    location.hash = "#takvim?g=liste&sorumlu=SK";
    ac(await hazir());
    expect(await screen.findByText(baskasinin)).toBeTruthy();
    expect(screen.queryByText(benim)).toBeNull();
    expect(screen.getByRole("button", { name: /SK.*kaldır|kaldır.*SK/i })).toBeTruthy();
  });

  it("a person with nothing coming sees that the filters left nothing", async () => {
    location.hash = "#takvim?g=liste&sorumlu=YOK";
    ac(await hazir());
    expect(await screen.findByText("Seçilen süzgeçlerle yaklaşan kayıt yok.")).toBeTruthy();
  });

  it("clashes are counted and listed above the list too", async () => {
    location.hash = "#takvim?g=liste";
    ac(await hazir(true));
    fireEvent.click(await screen.findByRole("button", { name: /çakışma · Göster$/ }));
    expect(await screen.findByRole("dialog", { name: "Çakışmalar" })).toBeTruthy();
  });
});

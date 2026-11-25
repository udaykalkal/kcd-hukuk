// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
function tohumla(t: SahteOturum): void {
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

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  tohumla(t);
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

function telefon(acik: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (q: string) => ({ matches: acik && q.includes("599"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false }),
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
    expect(screen.getByRole("button", { name: /^Duruşma, 24 Kasım 09:30, Konya 2\. Asliye Ticaret Mahkemesi, D-0001/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Süre, 27 Kasım, İstinaf, D-0001/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Toplantı, 27 Kasım 15:00, Müvekkille görüşme/ })).toBeTruthy();
    // SK's hearing is not mine
    expect(screen.queryByRole("button", { name: /^Duruşma, 26 Kasım 11:00/ })).toBeNull();
  });

  it("Benim and Herkes change the count", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const benim = Number((await sayi())?.split(" ")[0]);
    fireEvent.click(screen.getByRole("button", { name: "Herkes" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Duruşma" }));
    expect(screen.queryByRole("button", { name: /^Duruşma, 24 Kasım/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Süre, 27 Kasım/ })).toBeTruthy();
    for (const ad of ["Süre", "Görev", "Toplantı"]) fireEvent.click(screen.getByRole("button", { name: ad }));
    expect(screen.getByRole("button", { name: "Toplantı" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Takvim: clashes", () => {
  it("two hearings of mine that overlap are marked, counted above the grid and listed", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const e1 = screen.getByRole("button", { name: /^Duruşma, 24 Kasım 09:30/ });
    expect(e1.getAttribute("aria-label")).toContain("Aynı saatte: 10:00 Ankara 5. İş Mahkemesi (AY)");
    expect(e1.getAttribute("title")).toContain("Aynı saatte");
    const satir = screen.getByRole("button", { name: "! 1 çakışma".replace("! ", "") });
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
    const b = screen.getByRole("button", { name: /^Duruşma, 23 Kasım 10:00, .*sonucu girilmedi/ });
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
    expect((within(form).getByLabelText("Tarih") as HTMLInputElement).value).toBe("2026-11-28");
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

describe("Takvim: phone", () => {
  it("the week is an agenda of seven days, the month a grid of dots with the chosen day below", async () => {
    telefon(true);
    ac(await hazir());
    const gundem = await screen.findByLabelText("Hafta");
    expect(screen.queryByRole("grid", { name: "Hafta" })).toBeNull();
    expect(within(gundem).getAllByRole("region")).toHaveLength(7);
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

describe("Takvim: address", () => {
  it("the state is written to the hash and read back from it", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    expect(location.hash).toBe("#takvim");
    fireEvent.click(arac().getByRole("button", { name: "Ay" }));
    fireEvent.click(screen.getByRole("button", { name: "Herkes" }));
    fireEvent.click(screen.getByRole("button", { name: "Görev" }));
    await waitFor(() => expect(location.hash).toBe("#takvim?g=ay&k=herkes&tur=durusma&tur=sure&tur=toplanti"));
    cleanup();
    location.hash = "#takvim?g=ay&t=2026-12-03&k=herkes&tur=durusma";
    ac(await hazir());
    await screen.findByRole("grid", { name: "Ay" });
    expect(aralik()).toBe("Aralık 2026");
    expect(screen.getByRole("button", { name: "Herkes" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Görev" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Duruşma" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("Liste is still reachable and lists the hearings", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(arac().getByRole("button", { name: "Liste" }));
    await waitFor(() => expect(location.hash).toBe("#takvim?g=liste"));
    expect(screen.queryByRole("grid", { name: "Hafta" })).toBeNull();
    expect(arac().getByRole("button", { name: /Yeni kayıt/ })).toBeTruthy();
  });
});

describe("Takvim: hearings waiting for a result", () => {
  it("one notice line instead of a list; the number follows Benim and Herkes, and old ones are counted apart", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    const bildirim = screen.getByRole("status", { name: "Sonucu girilmemiş duruşmalar" });
    expect(bildirim.textContent).toContain("42 duruşmanın sonucu girilmemiş");
    expect(screen.queryByText(/E-1000/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Herkes" }));
    await waitFor(() => expect(screen.getByRole("status", { name: "Sonucu girilmemiş duruşmalar" }).textContent).toContain("47 duruşmanın sonucu girilmemiş"));
  });

  it("the window lists them newest first with human titles, 20 a page, searchable; a record number is never a title", async () => {
    ac(await hazir());
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(within(screen.getByRole("status", { name: "Sonucu girilmemiş duruşmalar" })).getByRole("button", { name: "Göster" }));
    const pen = await screen.findByRole("dialog", { name: "Sonucu girilmemiş duruşmalar" });
    expect(within(pen).getAllByRole("button", { name: /^Sonucu gir/ })).toHaveLength(20);
    expect(within(pen).getByText("Sayfa 1 / 3")).toBeTruthy();
    expect(pen.textContent).not.toMatch(/E-\d{4}/);
    expect(within(pen).getAllByText(/Konya 2\. Asliye Ticaret Mahkemesi|Konya 3\. Asliye Hukuk Mahkemesi|Konya 7\. Asliye Hukuk Mahkemesi/)[0]?.textContent).toBe("Konya 2. Asliye Ticaret Mahkemesi");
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
    const bitti = screen.getByRole("button", { name: /^Görev, 25 Kasım, Gün boyu iş 0, .*yapıldı/ });
    expect(bitti.className).toContain("tkv-d-yapildi");
    expect(bitti.textContent).toContain("✓");
    const daha = screen.getByRole("button", { name: /25 Kasım 2026: 2 kayıt daha/ });
    expect(daha.textContent).toBe("+2");
    expect(screen.queryByRole("button", { name: /Gün boyu iş 4/ })).toBeNull();
    fireEvent.click(daha);
    expect(screen.getByRole("button", { name: /Gün boyu iş 4/ })).toBeTruthy();
  });
});

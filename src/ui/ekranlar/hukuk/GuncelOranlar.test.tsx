// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { oranTamiYaz } from "../../app/oranKontrol";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { OturumSaglayici, useOturum } from "../../kancalar";
import { GuncelOranlar } from "./GuncelOranlar";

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

function Sayfa({ getir }: { getir: OranGetir }) {
  const o = useOturum();
  const g = o.magaza ? resmiTabloGorunumu(o.magaza) : null;
  return g ? <GuncelOranlar gorunum={g} getir={getir} simdi={new Date("2026-12-02T09:00:00Z")}>{() => <p>tablolar</p>}</GuncelOranlar> : null;
}
const ac = (t: SahteOturum, getir: OranGetir) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Sayfa getir={getir} />
    </OturumSaglayici>,
  );
const yanit = (durum: number, govde: unknown) => ({ status: durum, json: async () => govde });
const ayarlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1);

const yasak = /Resmî yayını aç|Yayın incelemesi|Kayıt yok →|Yoksay|TP\.|m\.2\/2|EVDS/;
const durumGovdesi = (ek: Record<string, unknown> = {}) => ({ acik: true, son4: "1234", sonKontrol: "2026-12-02T06:12:00.000Z", hata: null, oneriler: [], ...ek });

describe("Güncel oranlar (20-UB-08)", () => {
  it("without a key: the connection is behind Ayrıntı, where the key window opens (was: a card row on the page)", async () => {
    const cagrilar: { url: string; body?: string }[] = [];
    const getir: OranGetir = async (url, init) => {
      cagrilar.push({ url, ...(init.body ? { body: init.body } : {}) });
      return yanit(200, durumGovdesi({ acik: url.endsWith("anahtar"), son4: "", sonKontrol: null }));
    };
    ac(await hazir(), getir);
    expect(screen.queryByText("Kaynak bağlantısı kapalı")).toBeNull(); // nothing on the page before it is asked for
    fireEvent.click(await screen.findByRole("button", { name: "Ayrıntı" }));
    expect(await screen.findByText("Kaynak bağlantısı kapalı")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Anahtar ekle" }));
    const f = await screen.findByRole("dialog", { name: "Anahtar ekle" });
    fireEvent.change(within(f).getByLabelText("TCMB veri servisi anahtarı"), { target: { value: "ABCDEFGH1234" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(cagrilar.some((c) => c.url.endsWith("/oran/anahtar"))).toBe(true));
    expect(JSON.parse(cagrilar.find((c) => c.url.endsWith("/oran/anahtar"))?.body ?? "{}")).toEqual({ anahtar: "ABCDEFGH1234" });
  });

  it("not shown when the relay does not answer (not a yönetici, or no relay): only the tables", async () => {
    ac(await hazir(), async () => yanit(403, { kod: "yonetici_degil" }));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByText("tablolar")).toBeTruthy();
    expect(screen.queryByText("Ayrıntı")).toBeNull();
  });

  it("waiting proposals are ONE line above the tables; a press opens the sheet; nothing is written and no old words are on the page", async () => {
    const t = await hazir();
    const oneriler = [1, 2, 3, 4].map((n) => ({ tablo: "ticari-avans", a: `2027-0${n}-01`, b: 40 + n, kaynak: "TCMB EVDS · TP.APIFON4" }));
    const once = ayarlar(t).length;
    ac(t, async () => yanit(200, durumGovdesi({ oneriler })));
    expect(await screen.findByText("4 öneri bekliyor")).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /kaydet|Yanlış/i })).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(yasak);
    fireEvent.click(screen.getByRole("button", { name: "İncele" }));
    expect(await screen.findByRole("dialog", { name: "Resmî oran önerileri" })).toBeTruthy();
    expect(ayarlar(t).length).toBe(once);
  });

  it("the gazette: one line per publication that concerns the office, in plain words with the day, the line is the link; older than two weeks is not there", async () => {
    const t = await hazir();
    const ogeler = [
      { aile: "Avukatlık Asgari Ücret Tarifesi", baslik: "Avukatlık Asgari Ücret Tarifesi", gun: "2026-11-28", adres: "https://www.resmigazete.gov.tr/eskiler/2026/11/20261128-3.htm", tablolar: ["aaut-maktu"], neAnlama: "Vekâlet ücreti hesapları yeni tarifeyi bekliyor" },
      { aile: "Harçlar K. Genel Tebliği", baslik: "Harçlar", gun: "2026-11-10", adres: "https://www.resmigazete.gov.tr/x.htm", tablolar: ["harclar"], neAnlama: "Harç hesapları yeni tutarları bekliyor" },
    ];
    ac(t, async () => yanit(200, durumGovdesi({ gazeteOgeleri: ogeler })));
    const satir = await screen.findByRole("link", { name: /Avukatlık Asgari Ücret Tarifesi/ });
    expect(satir.getAttribute("href")).toContain("resmigazete.gov.tr");
    expect(satir.getAttribute("target")).toBe("_blank");
    expect(satir.textContent).toContain("28.11.2026");
    expect(satir.textContent).toContain("Vekâlet ücreti hesapları yeni tarifeyi bekliyor");
    expect(screen.queryByText(/Harç hesapları yeni tutarları/)).toBeNull(); // 22 days old: gone by itself
    expect(document.body.textContent).not.toMatch(yasak);
  });

  it("2.20.1: past periods have no line of their own on this page (the sheet holds them, closed, at the bottom), and the card has ONE button, İncele", async () => {
    const t = await hazir();
    const satirlar = [2021, 2022, 2023].map((y) => ({ tablo: "ticari-avans", a: `${y}-01-01`, b: 20 + y - 2021, kaynak: "TCMB EVDS" }));
    ac(t, async () => yanit(200, durumGovdesi({ oneriler: [{ tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS" }], gecmisDonemler: [{ tablo: "ticari-avans", adet: 3, satirlar }] })));
    expect(await screen.findByText("1 öneri bekliyor")).toBeTruthy();
    expect(screen.queryByText(/geçmiş dönem/)).toBeNull();
    expect(screen.getAllByRole("button", { name: /İncele|Hepsini/ }).map((b) => b.textContent)).toEqual(["İncele"]);
  });

  it("Yanlış işaretlenenler (n) is a quiet line that lists the rejections with Geri al", async () => {
    const t = await hazir();
    const r = { anahtar: "ticari-avans|2023-01-01|21", tablo: "ticari-avans", a: "2023-01-01", b: 21, kaynak: "TCMB", kim: "ayse@example.test", tarih: "2026-12-01T10:00:00Z", neden: "eski dönem" };
    let reddedilenler = [r];
    ac(t, async (url) => { if (url.endsWith("red-geri-al")) reddedilenler = []; return yanit(200, durumGovdesi({ reddedilenler })); });
    fireEvent.click(await screen.findByRole("button", { name: "Yanlış işaretlenenler (1)" }));
    expect(await screen.findByText(/eski dönem/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /reddini geri al/ }));
    await waitFor(() => expect(screen.queryByText(/eski dönem/)).toBeNull());
  });
});

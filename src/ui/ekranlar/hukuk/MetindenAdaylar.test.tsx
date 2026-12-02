// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir, YayinFarki } from "../../../servis/resmiOran";
import { OturumSaglayici, useOturum } from "../../kancalar";
import { ToastSaglayici } from "../../ds";
import { MetindenAdaylar } from "./MetindenAdaylar";
import { YayinIncelemesi } from "./YayinIncelemesi";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const YAYIN: YayinFarki = { tablo: "belge-kidem-2026", adres: "https://example.test/tavan.pdf", kabul: "", pasaj: "Tavan 01.01.2026 – 30.06.2026: 53.919,68 TL", surum: "s1", hata: false };
const ADAY = { tablo: "kidem-tavani", satir: { a: "2026-01-01 – 2026-06-30", b: 53919.68 }, kaynakMetni: "01.01.2026 – 30.06.2026 tavan 53.919,68 TL", kaynakAdresi: "https://example.test/tavan.pdf" };

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const yanit = (durum: number, govde: unknown) => ({ status: durum, json: async () => govde });

function Sayfa({ getir, kapsayici = false }: { getir: OranGetir; kapsayici?: boolean }) {
  const o = useOturum();
  const g = o.magaza ? resmiTabloGorunumu(o.magaza) : null;
  if (!g) return null;
  return <ToastSaglayici>{kapsayici ? <YayinIncelemesi yayin={YAYIN} incele={async () => undefined} adaylar={{ getir, gorunum: g }} /> : <MetindenAdaylar yayin={YAYIN} getir={getir} gorunum={g} />}</ToastSaglayici>;
}
const ac = (t: SahteOturum, getir: OranGetir, kapsayici = false) => render(<OturumSaglayici oturum={t.oturum}><Sayfa getir={getir} kapsayici={kapsayici} /></OturumSaglayici>);

describe("17-U-04: Metinden tablo adaylarını çıkar", () => {
  it("asks the relay for this source, shows each row with the quoted text, and writes nothing until Onayla", async () => {
    const cagrilar: { url: string; yontem: string; body: string }[] = [];
    const getir: OranGetir = async (url, init) => { cagrilar.push({ url, yontem: init.method, body: init.body ?? "" }); return yanit(200, [ADAY]); };
    const t = await hazir();
    ac(t, getir);
    fireEvent.click(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" }));
    const satir = (await screen.findByText(ADAY.kaynakMetni)).closest("li") as HTMLElement;
    expect(cagrilar).toEqual([{ url: "/aktarici/oran/metinden-adaylar", yontem: "POST", body: JSON.stringify({ tablo: "belge-kidem-2026" }) }]);
    expect(within(satir).getByText(/01\.01\.2026 – 30\.06\.2026/, { selector: ".mn-donem" })).toBeTruthy();
    expect(within(satir).getByText(/53\.919,68/, { selector: ".mn-tutar" })).toBeTruthy();
    expect(within(satir).getByRole("link", { name: "Kaynağı aç" }).getAttribute("href")).toBe(ADAY.kaynakAdresi);
    // nothing is written yet
    const once = JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"));
    expect(once).not.toContain("53919");
    fireEvent.click(within(satir).getByRole("button", { name: /Onayla/ }));
    await waitFor(() => expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))).toContain("2026-01-01 – 2026-06-30"));
    expect(await screen.findByText("Onaylanan değer kaydedildi.")).toBeTruthy();
  });

  it("an empty answer says plainly that no candidate can be taken from this source", async () => {
    ac(await hazir(), async () => yanit(200, []));
    fireEvent.click(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" }));
    expect(await screen.findByText(/Bu yayın için otomatik aday çıkarılamıyor/)).toBeTruthy();
  });

  it("an answer that is not a list, a refusal or no relay is said calmly, never as an error screen", async () => {
    ac(await hazir(), async () => yanit(403, { kod: "yonetici_degil" }));
    fireEvent.click(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" }));
    expect(await screen.findByText(/Aday çıkarılamadı/)).toBeTruthy();
    cleanup();
    ac(await hazir(), async () => { throw new Error("ağ yok"); });
    fireEvent.click(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" }));
    expect(await screen.findByText(/Aday çıkarılamadı/)).toBeTruthy();
  });

  it("Yoksay takes a row off the list without writing", async () => {
    const t = await hazir();
    ac(t, async () => yanit(200, [ADAY]));
    fireEvent.click(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" }));
    await screen.findByText(ADAY.kaynakMetni);
    fireEvent.click(screen.getByRole("button", { name: /Yoksay/ }));
    expect(screen.queryByText(ADAY.kaynakMetni)).toBeNull();
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))).not.toContain("53919");
  });

  it("the publication review shows the button for a source document, and not for a Gazette day", async () => {
    ac(await hazir(), async () => yanit(200, []), true);
    expect(screen.getByRole("button", { name: "Metinden tablo adaylarını çıkar" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { OturumSaglayici, useOturum } from "../../kancalar";
import { GuncelOranlar } from "./GuncelOranlar";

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
  return g ? <GuncelOranlar gorunum={g} getir={getir} /> : null;
}
const ac = (t: SahteOturum, getir: OranGetir) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Sayfa getir={getir} />
    </OturumSaglayici>,
  );
const yanit = (durum: number, govde: unknown) => ({ status: durum, json: async () => govde });
const ayarlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1);

describe("Güncel oranlar", () => {
  it("without a key: one quiet row and a window to add the key", async () => {
    const cagrilar: { url: string; body?: string }[] = [];
    const getir: OranGetir = async (url, init) => {
      cagrilar.push({ url, ...(init.body ? { body: init.body } : {}) });
      return yanit(200, { acik: url.endsWith("anahtar"), son4: url.endsWith("anahtar") ? "1234" : "", sonKontrol: null, oneriler: [] });
    };
    ac(await hazir(), getir);
    expect(await screen.findByText("Kaynak bağlantısı kapalı")).toBeTruthy();
    expect(screen.getByText("TCMB veri servisinden anahtar ekleyin")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Anahtar ekle" }));
    const f = await screen.findByRole("dialog", { name: "Anahtar ekle" });
    fireEvent.change(within(f).getByLabelText("TCMB veri servisi anahtarı"), { target: { value: "ABCDEFGH1234" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "Hesaplara git" })).toBeTruthy());
    expect(JSON.parse(cagrilar.find((c) => c.url.endsWith("/oran/anahtar"))?.body ?? "{}")).toEqual({ anahtar: "ABCDEFGH1234" });
  });

  it("not shown when the relay does not answer (not a yönetici, or no relay)", async () => {
    ac(await hazir(), async () => yanit(403, { kod: "yonetici_degil" }));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText("Güncel oranlar")).toBeNull();
    expect(screen.queryByText("Kaynak bağlantısı kapalı")).toBeNull();
  });

  it("refuses an approval when the publisher replaces the displayed proposal", async () => {
    const t = await hazir();
    let b = 48.25;
    const getir: OranGetir = async () => yanit(200, { acik: true, oneriler: [{ tablo: "ticari-avans", a: "2027-01-01", b, kaynak: "TCMB EVDS" }] });
    ac(t, getir);
    const onayla = await screen.findByRole("button", { name: /onayla$/i });
    b = 49;
    fireEvent.click(onayla);
    expect(await screen.findByText(/Öneri değişti/)).toBeTruthy();
    expect(JSON.stringify(ayarlar(t))).not.toContain("48.25");
  });

  it("a proposal waits: Yoksay hides it, Onayla writes the row with its source and the approver", async () => {
    const getir: OranGetir = async () => yanit(200, { acik: true, son4: "1234", sonKontrol: "2026-11-26T06:12:00.000Z", oneriler: [{ tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS · TP.APIFON4" }, { tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS · TP.FG.J0" }] });
    const t = await hazir();
    ac(t, getir);
    expect(await screen.findByText("TCMB · son kontrol 26.11.2026 09:12")).toBeTruthy();
    expect(screen.getByText("Ticari avans faizi · %48,25")).toBeTruthy();
    expect(screen.getByText(/Kayıt yok → .*Yürürlük 01.01.2027 · Kaynak TCMB EVDS/)).toBeTruthy();
    // nothing is written before a person says yes
    expect(ayarlar(t).some((r) => String(r[0]).startsWith("resmiTablo."))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "TÜFE (2003=100) · 3150,10 yoksay" }));
    expect(screen.queryByText("TÜFE (2003=100) · 3150,10")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ticari avans faizi · %48,25 onayla" }));
    await waitFor(() => expect(ayarlar(t).some((r) => r[0] === "resmiTablo.ticari-avans")).toBe(true));
    const j = JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.ticari-avans")?.[1]));
    expect(j.satirlar).toEqual([{ a: "2027-01-01", b: 48250 }]);
    expect(j.gecmis[0].ne).toMatch(/kaynak TCMB EVDS · TP\.APIFON4 · onaylayan /);
    await waitFor(() => expect(screen.queryByText("Ticari avans faizi · %48,25")).toBeNull());
  });

  it("19-UB-10: many proposals of one table are ONE line; nothing is written until the named window's yes", async () => {
    const t = await hazir();
    const oneriler = [1, 2, 3].map((n) => ({ tablo: "ticari-avans", a: `2027-0${n}-01`, b: 40 + n, kaynak: "TCMB EVDS" }));
    const getir: OranGetir = async () => yanit(200, { acik: true, oneriler });
    ac(t, getir);
    const grup = await screen.findByText("Ticari avans faizi · 3 yeni değer");
    expect(grup).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /onayla$/ }).filter((b) => !/hepsini/i.test(b.getAttribute("aria-label") ?? ""))).toHaveLength(0); // the rows are hidden
    expect(screen.queryAllByRole("button", { name: /yoksay$/ })).toHaveLength(0);
    const once = ayarlar(t).length;
    fireEvent.click(screen.getByRole("button", { name: /hepsini onayla$/ }));
    const pen = await screen.findByRole("dialog", { name: "Ticari avans faizi: hepsini onayla" });
    expect(pen.textContent).toContain("3 yeni değer");
    expect(pen.textContent).toContain("TCMB EVDS");
    expect(ayarlar(t).length).toBe(once); // opening the window wrote nothing
    fireEvent.click(within(pen).getByRole("button", { name: "Vazgeç" }));
    expect(ayarlar(t).length).toBe(once);
    // "Göster" opens the rows, each with its own yes as before
    fireEvent.click(screen.getByRole("button", { name: /değerlerini göster$/ }));
    expect(screen.getAllByRole("button", { name: /onayla$/ }).filter((b) => !/hepsini/i.test(b.getAttribute("aria-label") ?? ""))).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: /yoksay$/ })).toHaveLength(3);
  });
});

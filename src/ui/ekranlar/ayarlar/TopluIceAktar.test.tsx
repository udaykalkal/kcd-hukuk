// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { TopluIceAktar } from "./TopluIceAktar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ofis", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(yonetici: boolean): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ekran = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <ListeKarti etiket="Ofis araçları"><TopluIceAktar /></ListeKarti>
    </OturumSaglayici>,
  );
const ayar = (t: SahteOturum, anahtar: string): unknown => {
  const s = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === anahtar);
  return s ? JSON.parse(String(s[1])) : undefined;
};
const R = (o: Record<string, unknown>) => ({ gecerliBas: "2026-01-01", kaynak: "https://example.test/rg", okunma: "2026-11-20", guven: "yüksek", ...o });
const DOSYA = JSON.stringify({ rakamlar: [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "20.000,00" }), R({ tablo: "aaut", alan: "Nispi oran", deger: "0,948" })], onaylar: [{ id: "ihbar", not: "kural kontrol edildi; el hesabı eşleşti" }] });

async function ac(t: SahteOturum): Promise<HTMLElement> {
  ekran(t);
  fireEvent.click(await screen.findByRole("button", { name: /Toplu içe aktar/ }));
  return screen.findByRole("dialog", { name: "Toplu içe aktar" });
}
const yaz = (p: HTMLElement, metin: string) => fireEvent.change(within(p).getByLabelText("Dosyanın içeriği"), { target: { value: metin } });

describe("Toplu içe aktar (Ayarlar › Ofis)", () => {
  it("shows the dry run first: counts and rows, nothing written, Uygula open", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    expect((within(p).getByRole("button", { name: "Uygula" }) as HTMLButtonElement).disabled).toBe(true);
    yaz(p, DOSYA);
    fireEvent.click(within(p).getByRole("button", { name: "Önizle" }));
    expect(await within(p).findByText("3 yeni · 0 değişecek · 0 aynı · 0 hata")).toBeTruthy();
    expect(within(p).getAllByText("Yeni").length).toBe(3);
    expect(within(p).getByText("Onaylanacak")).toBeTruthy();
    expect((within(p).getByRole("button", { name: "Uygula" }) as HTMLButtonElement).disabled).toBe(false);
    expect(ayar(t, "ofisOnay")).toBeUndefined();
  });

  it("a wrong line lists its error and keeps Uygula shut", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    yaz(p, JSON.stringify({ rakamlar: [R({ tablo: "yok", deger: "1" })] }));
    fireEvent.click(within(p).getByRole("button", { name: "Önizle" }));
    expect(await within(p).findByText(/bilinmeyen tablo/)).toBeTruthy();
    expect(within(p).getByText("0 yeni · 0 değişecek · 0 aynı · 1 hata")).toBeTruthy();
    expect((within(p).getByRole("button", { name: "Uygula" }) as HTMLButtonElement).disabled).toBe(true);
    yaz(p, "{ bozuk");
    fireEvent.click(within(p).getByRole("button", { name: "Önizle" }));
    expect(await within(p).findByRole("alert")).toBeTruthy();
  });

  it("Uygula writes figures and the approval with its note, shows the result, and the same file then reads 'Aynı' and cannot be applied again", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    yaz(p, DOSYA);
    fireEvent.click(within(p).getByRole("button", { name: "Önizle" }));
    await within(p).findByText("3 yeni · 0 değişecek · 0 aynı · 0 hata");
    await act(async () => {
      fireEvent.click(within(p).getByRole("button", { name: "Uygula" }));
    });
    expect(await within(p).findByText("2 rakam · 1 onay yazıldı.")).toBeTruthy();
    expect((ayar(t, "ofisOnay") as Record<string, { kim: string; not: string }>).ihbar?.not).toMatch(/^Doğrulayan: \p{Lu}\p{L}+ [\p{L} ]+ \(toplu içe aktarma, \d{2}\.\d{2}\.\d{4}\) · kural kontrol edildi/u);
    expect((ayar(t, "ofisOnay") as Record<string, { kim: string }>).ihbar?.kim).toBe("AY");
    await waitFor(() => expect(within(p).getByText("0 yeni · 0 değişecek · 3 aynı · 0 hata")).toBeTruthy());
    expect((within(p).getByRole("button", { name: "Uygula" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("is the yönetici's alone: a person who is not does not see the row", async () => {
    const t = await hazir(false);
    ekran(t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Toplu içe aktar")).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Toplu içe aktar" })).toBeNull();
  });

  it("lays out for a phone by its classes: a footer that wraps, a window that rises from the bottom", async () => {
    const t = await hazir(true);
    const p = await ac(t);
    expect(p.className).toMatch(/\bpencere\b/);
    expect(p.className).toContain("tia-pencere");
    expect(p.querySelector("footer.pencere-a .tia-alt")).toBeTruthy();
    expect(p.querySelector(".tia-metin")).toBeTruthy();
    const css = (await import("node:fs")).readFileSync("src/ui/gorunum/topluIceAktar.css", "utf8");
    expect(css).toMatch(/@media \(max-width: 600px\)[\s\S]*\.tia-alt \.btn \{ flex: 1 1 auto; \}/);
    expect((await import("node:fs")).readFileSync("src/ui/stil.css", "utf8")).toContain("topluIceAktar.css");
  });
});

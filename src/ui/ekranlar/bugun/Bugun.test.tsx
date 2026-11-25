// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazeteGetir } from "../../../servis/gazete";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

vi.mock("../../../servis/gazete", () => ({ gazeteGetir: vi.fn() }));

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(kisi = true): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  if (kisi) await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );


describe("Bugün", () => {
  it("before connecting: tiles show a dash and nothing is invented", async () => {
    const t = sahteOturum();
    ac(t);
    expect((await screen.findAllByText("—")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("region", { name: "Ajanda" })).toBeNull();
  });

  it("connected: greeting, the date, the four tiles; the empty two weeks say so and no long list is shown", async () => {
    const t = await hazir();
    ac(t);
    expect(await screen.findByText(/İyi günler, Ayşe/)).toBeTruthy();
    expect(screen.getByText(/23 Kasım 2026 Pazartesi/)).toBeTruthy();
    for (const ad of ["Bugün", "Bu hafta", "Süre · 14 gün", "Geciken"]) expect(screen.getByRole("button", { name: new RegExp(`^\\d+ ?${ad}`) })).toBeTruthy();
    expect(screen.getByText("Önümüzdeki iki hafta için kayıt yok.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Karar bekleyen" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Geciken" })).toBeNull();
  });

  it("at 15:00 today's passed hearing sits under 'Sonuç bekleniyor' with its result button; a later one under 'Sırada'", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (satir: number, ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", satir, (g[0] ?? []).indexOf(ad) + 1, v);
    for (const [satir, no, saat] of [[2, "E-0600-k1", "10:35"], [3, "E-0601-k2", "17:00"]] as const) {
      yaz(satir, "KCD NO", no);
      yaz(satir, "DOSYA KCD NO", "D-0001");
      yaz(satir, "TARİH", "23.11.2026");
      yaz(satir, "SAAT", saat);
      yaz(satir, "MAHKEME", "İst. 3. Asliye Hukuk");
    }
    await t.oturum.baglan();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T12:00:00Z")} />
      </OturumSaglayici>,
    );
    const bas = await screen.findByRole("heading", { name: "Sonuç bekleniyor" });
    expect(screen.getByRole("heading", { name: "Sırada" })).toBeTruthy();
    const gun = bas.closest(".bg-gun") as HTMLElement;
    const bekleyen = bas.nextElementSibling as HTMLElement;
    expect(within(bekleyen).getByText("10:35")).toBeTruthy();
    expect(within(bekleyen).getByRole("button", { name: "Sonucu gir" })).toBeTruthy();
    expect(within(gun).getByText("17:00")).toBeTruthy();
    expect(within(bekleyen).queryByText("17:00")).toBeNull();
  });

  it("an old hearing with no result is a folded one-line notice; 'Göster' unfolds the rows with 'Sonucu gir' and 'Tamam'", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", 2, (g[0] ?? []).indexOf(ad) + 1, v);
    yaz("KCD NO", "E-0600-k1");
    yaz("DOSYA KCD NO", "D-0001");
    yaz("TARİH", "20.11.2026");
    yaz("SAAT", "14:00");
    yaz("MAHKEME", "İst. 3. Asliye Hukuk");
    await t.oturum.baglan();
    ac(t);
    expect(await screen.findByText("1 eski duruşmanın sonucu girilmemiş")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Eski duruşmalar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Göster" }));
    const liste = screen.getByRole("region", { name: "Eski duruşmalar" });
    expect(liste.textContent).toContain("Duruşma sonucu girilmedi");
    expect(within(liste).getByRole("link", { name: "Sonucu gir" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(liste).getAllByRole("button", { name: "Tamam" })[0] as HTMLElement);
    });
    expect(screen.queryByText("1 eski duruşmanın sonucu girilmemiş")).toBeNull();
  });

  it("days with rows get a heading and their rows; empty days collapse into one muted line", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t);
    const ajanda = await screen.findByRole("region", { name: "Ajanda" });
    expect(within(ajanda).getByRole("heading", { name: /Çarşamba 25 Kasım/ })).toBeTruthy();
    expect(within(ajanda).getByText("23–24 Kasım · boş")).toBeTruthy();
    expect(within(ajanda).getByText("26 Kasım–7 Aralık · boş")).toBeTruthy();
    expect(within(ajanda).getByText("Dilekçeyi yaz")).toBeTruthy();
    expect(screen.queryByText("Önümüzdeki iki hafta için kayıt yok.")).toBeNull();
  });

  it("a row with a dosya links to it", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-24" });
    t.ileri(120_000);
    ac(t);
    const bag = await screen.findByRole("link", { name: "Dilekçeyi yaz" });
    expect(bag.getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(screen.getByRole("region", { name: "Ajanda" })).getByRole("heading", { name: /Yarın · Salı 24 Kasım/ })).toBeTruthy();
  });

  it("an open görev can be ticked off from the page", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t);
    const ajanda = await screen.findByRole("region", { name: "Ajanda" });
    await act(async () => {
      fireEvent.click(within(ajanda).getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }));
    });
    const g = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "GÖREVLER");
    expect(g[1]?.[(g[0] ?? []).indexOf("DURUM")]).toBe("Tamamlandı");
  });

  it("'Geciken' appears only when something is overdue, with 'Dosyayı aç'", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Geçmiş iş", dosya: "D-0001", son: "2026-11-20" });
    t.ileri(120_000);
    ac(t);
    const gec = await screen.findByRole("region", { name: "Geciken" });
    expect(gec.textContent).toContain("Geçmiş iş");
    expect(gec.textContent).toContain("3 gün gecikti");
    expect(within(gec).getByRole("link", { name: "Dosyayı aç" }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
  });

  it("Hukuki gündem lists the day's titles, with Resmî Gazete and its date", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [{ id: "m1", tarih: "2026-11-23", baslik: "Hukuk Muhakemeleri Kanunu değişikliği", bolum: "Yürütme ve idare", tur: "Kanun", konular: [] }, { id: "m2", tarih: "2026-11-23", baslik: "Yargıtay ilamı", bolum: "Yargı", tur: "Karar", konular: [] }] });
    const t = await hazir();
    ac(t);
    const gundem = await screen.findByRole("complementary", { name: "Hukuki gündem" });
    expect(await within(gundem).findByText("Hukuk Muhakemeleri Kanunu değişikliği")).toBeTruthy();
    expect(gundem.textContent).toContain("Resmî Gazete · 23.11.2026");
    const basliklar = within(gundem).getAllByRole("listitem").map((x) => x.textContent ?? "");
    expect(basliklar[0]).toContain("Yargıtay ilamı");
    expect(within(gundem).getByRole("link", { name: "Tümü" }).getAttribute("href")).toBe("#hukuk");
  });

  it("Hukuki gündem says the service's own sentence when the gazette cannot be read, and 'Bugün için başlık yok.' when empty", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: false, metin: "Resmî Gazete şu an okunamadı." });
    const t = await hazir();
    ac(t);
    expect(await screen.findByText("Resmî Gazete şu an okunamadı.")).toBeTruthy();
    cleanup();
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
    ac(t);
    expect(await screen.findByText("Bugün için başlık yok.")).toBeTruthy();
  });

  it("Benim / Herkes is remembered on this device", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Benim" }));
    expect(localStorage.getItem("kcd2:bugunFiltre")).toBe("benim");
  });
});

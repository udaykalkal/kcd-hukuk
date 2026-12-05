// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazeteGetir } from "../../../servis/gazete";
import { uykuYaz } from "../../../servis/ictihatUyku";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { buroSec } from "../../kancalar/buroSecimi";

vi.mock("../../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../../servis/gazete")>()), gazeteGetir: vi.fn() }));

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  buroSec("");
  localStorage.clear();
});

async function hazir(kisi = true, yonetici = false): Promise<SahteOturum> {
  const t = sahteOturum({ anahtarlar: { yonetici } });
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
  it("19-UB-02: the case-law machine switch is not on Bugün (it stays in Hukuk › İçtihat and Ayarlar)", async () => {
    uykuYaz("kapali");
    const t = await hazir();
    ac(t);
    await screen.findByText(/Günaydın|İyi günler|İyi akşamlar|İyi geceler/); // the greeting is the title again (2.22)
    expect(screen.queryByText(/İçtihat makinesi/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Aç" })).toBeNull();
    uykuYaz("bilinmiyor");
  });

  it("before connecting: the page says what to do and nothing is invented", async () => {
    const t = sahteOturum();
    ac(t);
    expect(await screen.findByText("Büro kayıtlarına bağlanın ve kim olduğunuzu seçin.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Ajanda" })).toBeNull();
  });

  it("connected: the time-of-day greeting with the first name is the big title, the date is the eyebrow above it, the switch and the day strip are in the head; the empty day says so; no tiles", async () => {
    const t = await hazir();
    ac(t);
    await screen.findByRole("region", { name: "Ajanda" });
    expect(screen.getByText("23 Kasım 2026 Pazartesi")).toBeTruthy();
    // 2.22 (the owner, 03.12): the greeting is the title again (07:00 UTC is 10:00 in Istanbul); "Bugün" is only the side menu's word
    const baslik = screen.getByRole("heading", { level: 1 });
    expect(baslik.textContent).toBe("Günaydın, Ayşe");
    expect(baslik.previousElementSibling?.textContent).toBe("23 Kasım 2026 Pazartesi"); // the date line sits above the title
    expect(screen.queryByRole("heading", { level: 1, name: "Bugün" })).toBeNull();
    // the head: Gün / Hafta, the day strip of the week (Pzt 23 chosen), Benim / Herkes
    expect(screen.getByRole("radio", { name: "Gün" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("radio", { name: "14 gün" })).toBeNull();
    expect(screen.getByRole("button", { name: /Pazartesi 23 Kasım$/ }).getAttribute("aria-pressed")).toBe("true");
    // a card with no value is not drawn: an empty office has no card row
    for (const ad of ["Bugün", "Bu hafta", "Süre · 14 gün", "Gecikmiş iş"]) expect(screen.queryByRole("button", { name: new RegExp(`^${ad}\\d`) })).toBeNull();
    // 2.22.1: an empty today is one quiet row, never a block with its own heading
    expect(screen.queryByText("Bu gün için iş yok.")).toBeNull();
    expect(screen.getByText("Bugün · Pazartesi 23 Kasım · iş yok")).toBeTruthy();
    // the strip (Apple Calendar's): a grey initial above each number, today's number marked, the chosen day pressed
    const sg = screen.getByRole("button", { name: /Pazartesi 23 Kasım$/ });
    expect(sg.querySelector(".bg-sg-h")?.textContent).toBe("P");
    expect(sg.querySelector(".bg-sg-n")?.textContent).toBe("23");
    expect(sg.classList.contains("bugun")).toBe(true);
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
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
    const gun = await screen.findByRole("region", { name: "Bugün · Pazartesi 23 Kasım" });
    const satirlar = within(gun).getAllByRole("listitem");
    expect(satirlar).toHaveLength(2);
    // the passed hearing comes FIRST with the capsule and its result button; the later one is after it, with its kind
    const bekleyen = satirlar[0] as HTMLElement;
    expect(within(bekleyen).getByText("10:35")).toBeTruthy();
    expect(within(bekleyen).getByText("Sonuç bekliyor").closest(".rozet")).toBeTruthy();
    fireEvent.click(within(bekleyen).getByRole("button", { name: /işlemleri$/ }));
    expect(await screen.findByRole("menuitem", { name: "Sonucu gir" })).toBeTruthy();
    const sirada = satirlar[1] as HTMLElement;
    expect(within(sirada).getByText("17:00")).toBeTruthy();
    expect(within(sirada).queryByText("Sonuç bekliyor")).toBeNull();
    // the NEXT hearing is tinted inside the flow, says so in its kind line and offers "Dosyayı aç"
    expect(sirada.className).toContain("ak-siradaki");
    expect(sirada.textContent).toContain("Sıradaki duruşma");
    expect(within(sirada).getByRole("link", { name: "Dosyayı aç" }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(bekleyen).queryByText("17:00")).toBeNull();
    // the old sub-headings are gone
    expect(screen.queryByRole("heading", { name: "Sırada" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Sonuç bekleniyor" })).toBeNull();
  });

  it("when every hearing of today has passed, 'Sırada' says nothing else is left today; the day's figure is in nouns", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (satir: number, ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", satir, (g[0] ?? []).indexOf(ad) + 1, v);
    for (const [satir, no, saat] of [[2, "E-0600-k1", "10:35"], [3, "E-0601-k2", "12:00"]] as const) {
      yaz(satir, "KCD NO", no);
      yaz(satir, "DOSYA KCD NO", "D-0001");
      yaz(satir, "TARİH", "23.11.2026");
      yaz(satir, "SAAT", saat);
      yaz(satir, "MAHKEME", "İSTANBUL 23. İŞ MAHKEMESİ");
    }
    await t.oturum.baglan();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T12:00:00Z")} />
      </OturumSaglayici>,
    );
    const gun = await screen.findByRole("region", { name: "Bugün · Pazartesi 23 Kasım" });
    // both hearings of today have passed: both wait for their result, nothing is "sırada"
    expect(within(gun).getAllByText("Sonuç bekliyor")).toHaveLength(2);
    expect(screen.queryByRole("heading", { name: /Sırada/ })).toBeNull();
    // one day shows no day heading (the date is the eyebrow of the page)
    expect(within(gun).queryByRole("heading")).toBeNull();
    expect(gun.textContent).not.toContain("kayıt");
    // court names read in title case, not in the sheet's capitals
    expect(within(gun).getAllByText("İstanbul 23. İş Mahkemesi").length).toBe(2);
    expect(screen.queryByText(/İSTANBUL 23\. İŞ MAHKEMESİ/)).toBeNull();
    // both are in "Dikkat bekleyenler" too, each with the one orange pill
    const dikkat = screen.getByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(within(dikkat).getAllByText("Sonuç bekliyor")).toHaveLength(2);
  });

  it("an old hearing with no result is a line of 'Dikkat bekleyenler' with its pill, a link to its file and 'Tamam'", async () => {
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
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(dikkat.textContent).toContain("Duruşma sonucunu gir");
    expect(within(dikkat).getByText("Sonuç bekliyor").closest(".rozet")).toBeTruthy();
    expect(within(dikkat).getByRole("link", { name: /Duruşma sonucunu gir/ }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    await act(async () => {
      fireEvent.click(within(dikkat).getByRole("button", { name: "Tamam" }));
    });
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
    // the side menu says the same, and a closed line stays closed when the page is opened again (05.12.2026)
    expect(screen.queryByRole("img", { name: /dikkat bekleyen/ })).toBeNull();
    cleanup();
    ac(t);
    await screen.findByRole("region", { name: "Ajanda" });
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
    expect(screen.queryByRole("img", { name: /dikkat bekleyen/ })).toBeNull();
    // the hearing given another hour waits again: it is a new line
    cleanup();
    yaz("SAAT", "15:00");
    await t.oturum.baglan();
    ac(t);
    expect(await screen.findByRole("complementary", { name: "Dikkat bekleyenler" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "1 dikkat bekleyen" })).toBeTruthy();
    // with another büro chosen neither the page nor the side menu counts this büro's hearing (05.12.2026)
    await act(async () => buroSec("AYH"));
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
    expect(screen.queryByRole("img", { name: /dikkat bekleyen/ })).toBeNull();
  });

  it("clean start: with the start date after the hearing, the 'eski duruşma' notice is gone; a hearing on the start day still counts", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (satir: number, ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", satir, (g[0] ?? []).indexOf(ad) + 1, v);
    for (const [satir, no, tarih] of [[2, "E-0600-k1", "20.11.2026"], [3, "E-0601-k2", "21.11.2026"]] as const) {
      yaz(satir, "KCD NO", no);
      yaz(satir, "DOSYA KCD NO", "D-0001");
      yaz(satir, "TARİH", tarih);
      yaz(satir, "SAAT", "14:00");
      yaz(satir, "MAHKEME", "İst. 3. Asliye Hukuk");
    }
    // the office chose 21.11.2026 as its clean start: the 20th is old, the 21st counts
    const a = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
    const satir = a.findIndex((r) => r[0] === "temizBaslangic") + 1;
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 2, '"2026-11-21"');
    await t.oturum.baglan();
    ac(t);
    expect(await screen.findByRole("complementary", { name: "Dikkat bekleyenler" })).toBeTruthy();
    cleanup();
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 2, '"2026-11-22"');
    await t.oturum.baglan();
    ac(t);
    await screen.findByText(/Günaydın|İyi günler|İyi akşamlar|İyi geceler/); // the greeting is the title again (2.22)
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
  });

  it("an office with no clean start date stored uses today's publish date (26.11.2026): older hearings are not nagged about", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", 2, (g[0] ?? []).indexOf(ad) + 1, v);
    yaz("KCD NO", "E-0600-k1");
    yaz("DOSYA KCD NO", "D-0001");
    yaz("TARİH", "20.11.2026");
    yaz("SAAT", "14:00");
    yaz("MAHKEME", "İst. 3. Asliye Hukuk");
    const a = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", a.findIndex((r) => r[0] === "temizBaslangic") + 1, 2, "");
    await t.oturum.baglan();
    ac(t);
    await screen.findByText(/Günaydın|İyi günler|İyi akşamlar|İyi geceler/); // the greeting is the title again (2.22)
    expect(screen.queryByRole("complementary", { name: "Dikkat bekleyenler" })).toBeNull();
  });

  it("Hafta: every day has a heading and its lines; an empty day is one quiet line; the choice is remembered", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t);
    await screen.findByRole("region", { name: "Ajanda" });
    fireEvent.click(screen.getByRole("radio", { name: "Hafta" }));
    expect(localStorage.getItem("kcd2:bugunGorunum")).toBe("hafta");
    const ajanda = screen.getByRole("region", { name: "Ajanda" });
    const gun = within(ajanda).getByRole("region", { name: "Çarşamba 25 Kasım" });
    expect(within(gun).getByRole("heading", { name: /Çarşamba/ })).toBeTruthy();
    expect(gun.textContent).toContain("25 Kasım");
    expect(within(gun).getByText("Dilekçeyi yaz")).toBeTruthy();
    // 2.22.1: the empty days merge into one quiet row with a chevron that opens it
    const bos = within(ajanda).getByRole("button", { name: /Salı 24 Kasım · boş$/ });
    expect(bos.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(bos);
    expect(within(ajanda).getByText("Salı 24 Kasım · iş yok")).toBeTruthy();
    expect(within(ajanda).queryByText("Bu gün için iş yok.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    expect(within(ajanda).queryByRole("region", { name: "Çarşamba 25 Kasım" })).toBeNull();
    expect(within(ajanda).getByRole("button", { name: /^30 Kasım – 6 Aralık · boş$/ })).toBeTruthy();
  });

  it("no \"14 gün\" switch: under a day the coming days that have work are listed, and an old saved choice opens Gün", async () => {
    localStorage.setItem("kcd2:bugunGorunum", "14gun");
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g9", is: "Bilirkişi ücretini yatır", dosya: "D-0001", son: "2026-12-02" });
    t.ileri(120_000);
    ac(t);
    const gelecek = await screen.findByRole("region", { name: "Önümüzdeki günler" });
    expect(screen.queryByRole("radio", { name: "14 gün" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Gün" }).getAttribute("aria-checked")).toBe("true");
    // nine days ahead, beyond the day strip's week: still on the page, with the day's name, and only the days that have work
    expect(within(gelecek).getByRole("heading", { name: /2 Aralık/ })).toBeTruthy();
    expect(within(gelecek).getByRole("link", { name: /Bilirkişi ücretini yatır/ }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(within(gelecek).queryByText(/iş yok|boş$/)).toBeNull();
    // the week view shows its own days: no second list of them
    fireEvent.click(screen.getByRole("radio", { name: "Hafta" }));
    expect(screen.queryByRole("region", { name: "Önümüzdeki günler" })).toBeNull();
  });

  it("with nothing in the coming days there is no empty list", async () => {
    const t = await hazir();
    ac(t);
    await screen.findByRole("region", { name: "Ajanda" });
    expect(screen.queryByRole("region", { name: "Önümüzdeki günler" })).toBeNull();
  });

  it("a row with a dosya links to it", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-24" });
    t.ileri(120_000);
    ac(t);
    // tomorrow: the day strip chooses it
    fireEvent.click(await screen.findByRole("button", { name: /Salı 24 Kasım$/ }));
    const bag = await screen.findByRole("link", { name: /Dilekçeyi yaz/ });
    expect(bag.getAttribute("href")).toBe("#dosyalar?k=D-0001");
    const gun = within(screen.getByRole("region", { name: "Ajanda" })).getByRole("region", { name: "Yarın · Salı 24 Kasım" });
    expect(gun.textContent).toContain("Görev");
  });

  it("an open görev can be ticked off from the page", async () => {
    const t = await hazir();
    localStorage.setItem("kcd2:bugunGorunum", "hafta");
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t);
    const ajanda = await screen.findByRole("region", { name: "Ajanda" });
    await act(async () => {
      fireEvent.click(within(ajanda).getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }));
    });
    await waitFor(() => {
      const g = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "GÖREVLER");
      expect(g[1]?.[(g[0] ?? []).indexOf("DURUM")]).toBe("Tamamlandı");
    });
  });

  it("overdue work is lines of 'Dikkat bekleyenler': three lines, the rest behind 'N geciken iş daha', each with the one red pill", async () => {
    const t = await hazir();
    for (const [i, gun] of ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"].entries()) await t.oturum.komut("gorevEkle", { komutId: `g${i}`, is: `Geçmiş iş ${i + 1}`, dosya: "D-0001", son: gun });
    t.ileri(120_000);
    ac(t);
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(within(dikkat).getAllByRole("listitem").length).toBe(4);
    expect(dikkat.textContent).toContain("Geçmiş iş 1");
    expect(dikkat.textContent).toContain("7 gün gecikti");
    expect(within(dikkat).getAllByText("Gecikti")).toHaveLength(3);
    expect(within(dikkat).getByRole("link", { name: /Geçmiş iş 1/ }).getAttribute("href")).toBe("#dosyalar?k=D-0001");
    fireEvent.click(within(dikkat).getByRole("button", { name: "2 geciken iş daha" }));
    expect(within(dikkat).getAllByText("Gecikti")).toHaveLength(5);
    // the count in the head is the five items, not the "more" line
    expect(within(dikkat).getByText("5", { selector: ".dk-sayi" })).toBeTruthy();
  });

  it("2.22: 'Dikkat bekleyenler' folds into a slim strip with its count at the right edge, the day list takes the width, and the device remembers it", async () => {
    const t = await hazir();
    for (const [i, gun] of ["2026-11-16", "2026-11-17"].entries()) await t.oturum.komut("gorevEkle", { komutId: `g${i}`, is: `Geçmiş iş ${i + 1}`, dosya: "D-0001", son: gun });
    t.ileri(120_000);
    ac(t);
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    const kolonlar = document.querySelector(".bg-cols") as HTMLElement;
    expect(kolonlar.className).not.toContain("dikkat-kapali");
    fireEvent.click(within(dikkat).getByRole("button", { name: "Dikkat bekleyenleri katla" }));
    const serit = await screen.findByRole("button", { name: "Dikkat bekleyenleri aç · 2" });
    expect(serit.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("complementary", { name: "Dikkat bekleyenler" }).textContent).toContain("2");
    expect(screen.queryByText("Geçmiş iş 1")).toBeNull();
    expect((document.querySelector(".bg-cols") as HTMLElement).className).toContain("dikkat-kapali");
    expect(localStorage.getItem("kcd2:bugun:dikkat-kapali")).toBe("1");
    cleanup();
    ac(t); // a new visit starts folded
    expect(await screen.findByRole("button", { name: "Dikkat bekleyenleri aç · 2" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dikkat bekleyenleri aç · 2" }));
    expect((await screen.findByRole("complementary", { name: "Dikkat bekleyenler" })).textContent).toContain("Geçmiş iş 1");
    expect(localStorage.getItem("kcd2:bugun:dikkat-kapali")).toBe("0");
  });

  it("an overdue görev about a hearing that has passed leaves the red lines for one 'gözden geçirilecek' line that opens", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "17.11.2026 11:15 duruşmasına katılım (Drive incelemesi — kontrol edin)", dosya: "D-0001", son: "2026-11-17" });
    await t.oturum.komut("gorevEkle", { komutId: "g2", is: "Cevap dilekçesini hazırla", dosya: "D-0001", son: "2026-11-19" });
    t.ileri(120_000);
    ac(t);
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(dikkat.textContent).toContain("Cevap dilekçesini hazırla");
    expect(dikkat.textContent).not.toContain("duruşmasına katılım");
    fireEvent.click(within(dikkat).getByRole("button", { name: /1 iş gözden geçirilecek/ }));
    expect(within(dikkat).getByText(/duruşmasına katılım/i)).toBeTruthy();
  });

  it("only a görev overdue and about a passed hearing: no red line, one 'gözden geçirilecek' line", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "17.11.2026 11:15 duruşmasına katılım", dosya: "D-0001", son: "2026-11-17" });
    t.ileri(120_000);
    ac(t);
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(within(dikkat).queryByText("Gecikti")).toBeNull();
    expect(dikkat.textContent).toContain("1 iş gözden geçirilecek");
  });

  it("an overdue süre is a red line of the list with the pill 'Gecikti'", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "SÜRELER");
    const yaz = (ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.uygulama ?? "", "SÜRELER", 2, (g[0] ?? []).indexOf(ad) + 1, v);
    yaz("KCD NO", "S-0600-k1");
    yaz("DOSYA NO", "D-0001");
    yaz("SÜRE TÜRÜ", "HMK istinaf");
    yaz("SON GÜN", "19.11.2026");
    yaz("GÜVENLİ SON GÜN", "19.11.2026");
    yaz("DURUM", "Onaylandı");
    await t.oturum.baglan();
    ac(t);
    const dikkat = await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    const satir = within(dikkat).getByRole("link", { name: /HMK istinaf/ });
    expect(satir.textContent).toContain("HMK istinaf");
    expect(within(satir).getByText("Gecikti").closest(".rozet")?.className).toContain("tn-red");
  });

  it("no legend of the rail colours; each line names its kind in plain words (Görev · …)", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g9", is: "Cevap dilekçesini hazırla", dosya: "D-0001", son: "2026-11-23" });
    ac(t);
    const satir = await screen.findByText("Cevap dilekçesini hazırla");
    expect(screen.queryByRole("list", { name: "Renklerin anlamı" })).toBeNull();
    expect(satir.closest("li")?.textContent).toContain("Görev ·");
    expect(satir.closest("li")?.querySelector(".ls-cubuk, .kapsul")).toBeNull();
  });

  it("19-UB-02: a court's decisions of the day are one line that opens on a press", async () => {
    const aym = (id: string) => ({ id, tarih: "2026-11-23", baslik: `Anayasa Mahkemesinin ${id} sayılı kararı`, bolum: "Yargı" as const, tur: "AYM kararı", konular: [] });
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [aym("2026/1"), aym("2026/2"), aym("2026/3"), { id: "y1", tarih: "2026-11-23", baslik: "Yargıtay ilamı", bolum: "Yargı", tur: "Yargıtay", konular: [] }] });
    const t = await hazir();
    ac(t);
    const gundem = await screen.findByRole("complementary", { name: "Hukuki gündem" });
    fireEvent.click(within(gundem).getByRole("button", { name: /Hukuki gündem/ }));
    const grup = await within(gundem).findByRole("button", { name: /Anayasa Mahkemesi · 3 karar/ });
    expect(grup.getAttribute("aria-expanded")).toBe("false");
    expect(within(gundem).queryByRole("link", { name: /2026\/2 sayılı/ })).toBeNull();
    expect(within(gundem).getByText("Yargıtay ilamı")).toBeTruthy(); // a single decision stays a row
    fireEvent.click(grup);
    expect(within(gundem).getByRole("link", { name: /2026\/2 sayılı/ })).toBeTruthy();
  });

  it("Hukuki gündem lists the day's titles, with Resmî Gazete and its date", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [{ id: "m1", tarih: "2026-11-23", baslik: "Hukuk Muhakemeleri Kanunu değişikliği", bolum: "Yürütme ve idare", tur: "Kanun", konular: [] }, { id: "m2", tarih: "2026-11-23", baslik: "Yargıtay ilamı", bolum: "Yargı", tur: "Karar", konular: [] }] });
    const t = await hazir();
    ac(t);
    const gundem = await screen.findByRole("complementary", { name: "Hukuki gündem" });
    // closed: one line with the first titles; a press opens the list
    expect(gundem.getAttribute("aria-label")).toBe("Hukuki gündem");
    await within(gundem).findByText(/2 yeni:/);
    expect(within(gundem).queryByRole("link", { name: "Tümü" })).toBeNull();
    fireEvent.click(within(gundem).getByRole("button", { name: /Hukuki gündem/ }));
    expect(await within(gundem).findByText("Hukuk Muhakemeleri Kanunu değişikliği")).toBeTruthy();
    expect(gundem.textContent).toContain("23.11.2026"); // 20-UB-09: each title sits under its day
    const basliklar = within(gundem).getAllByRole("listitem").map((x) => x.textContent ?? "").filter((x) => !/^\d{2}\.\d{2}\.\d{4}$/.test(x));
    expect(basliklar[0]).toContain("Yargıtay ilamı");
    expect(within(gundem).getByRole("link", { name: "Tümü" }).getAttribute("href")).toBe("#hukuk");
  });

  it("every Hukuki gündem row is a link that opens the document in a new tab, without a referrer", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [
      { id: "m1", tarih: "2026-11-23", baslik: "Hukuk Muhakemeleri Kanunu değişikliği", bolum: "Yürütme ve idare", tur: "Kanun", konular: [], url: "https://www.resmigazete.gov.tr/eskiler/2026/11/20261123-4.htm" },
      { id: "m2", tarih: "2026-11-23", baslik: "Yargıtay ilamı", bolum: "Yargı", tur: "Karar", konular: [] },
      { id: "m3", tarih: "2026-11-23", baslik: "İcra ve İflas Kanununda değişiklik", bolum: "Yürütme ve idare", tur: "Kanun", konular: [], url: "https://kotu.example.com/x" },
    ] });
    const t = await hazir();
    ac(t);
    const gundem = await screen.findByRole("complementary", { name: "Hukuki gündem" });
    await within(gundem).findByText(/3 yeni:/);
    fireEvent.click(within(gundem).getByRole("button", { name: /Hukuki gündem/ }));
    await within(gundem).findByText("Hukuk Muhakemeleri Kanunu değişikliği");
    const kanun = within(gundem).getByRole("link", { name: "Hukuk Muhakemeleri Kanunu değişikliği (yeni sekmede açılır)" });
    expect(kanun.getAttribute("href")).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123-4.htm");
    expect(kanun.getAttribute("target")).toBe("_blank");
    expect(kanun.getAttribute("rel")).toBe("noopener noreferrer");
    expect(kanun.querySelector("svg")).toBeTruthy();
    // an item with no link of its own opens the day's issue; one with a link on a foreign host does the same, never the foreign link
    expect(within(gundem).getByRole("link", { name: /Yargıtay ilamı/ }).getAttribute("href")).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123.htm");
    expect(within(gundem).getByRole("link", { name: /İcra ve İflas/ }).getAttribute("href")).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123.htm");
  });

  it("Hukuki gündem keeps what the office's practice areas make relevant; a university regulation stays out", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [{ id: "m0", tarih: "2026-11-23", baslik: "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği", bolum: "Yürütme ve idare", tur: "Yönetmelik", konular: [] }, { id: "m1", tarih: "2026-11-23", baslik: "İcra ve İflas Kanununda Değişiklik", bolum: "Yürütme ve idare", tur: "Kanun", konular: [] }] });
    const t = await hazir();
    ac(t);
    const gundem = await screen.findByRole("complementary", { name: "Hukuki gündem" });
    await within(gundem).findByText(/1 yeni:/);
    fireEvent.click(within(gundem).getByRole("button", { name: /Hukuki gündem/ }));
    expect(await within(gundem).findByText("İcra ve İflas Kanununda Değişiklik")).toBeTruthy();
    expect(within(gundem).queryByText(/Üniversitesi/)).toBeNull();
  });

  it("Hukuki gündem says the one-line empty state when nothing matches in two weeks (was: Bugün ilgili yayın yok)", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [{ id: "m0", tarih: "2026-11-23", baslik: "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği", bolum: "Yürütme ve idare", tur: "Yönetmelik", konular: [] }] });
    const t = await hazir();
    ac(t);
    expect(await screen.findByText("Son iki haftada büroyu ilgilendiren yayın yok")).toBeTruthy();
  });

  it("Hukuki gündem says the service's own sentence when the gazette cannot be read, and the one-line empty state when empty", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: false, metin: "Resmî Gazete şu an okunamadı." });
    const t = await hazir();
    ac(t);
    expect(await screen.findByText("Resmî Gazete şu an okunamadı.")).toBeTruthy();
    cleanup();
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
    ac(t);
    expect(await screen.findByText("Son iki haftada büroyu ilgilendiren yayın yok")).toBeTruthy();
  });

  it("the data-findings line is shown to the yönetici only", async () => {
    const ac2 = async (yonetici: boolean) => {
      const t = await hazir(true, yonetici);
      const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
      t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", 2, (g[0] ?? []).indexOf("DOSYA KCD NO") + 1, "D-0001");
      // a dated finding: the same KCD NO twice in DAVALAR, the dosya opened on 01.12.2026 (a finding with no date is old and not counted)
      const d = t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR");
      t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 3, (d[0] ?? []).indexOf("KCD NO") + 1, "D-0001");
      t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 2, (d[0] ?? []).indexOf("DAVA TARİHİ") + 1, "01.12.2026");
      await t.oturum.baglan();
      ac(t);
      await screen.findByText(/Günaydın|İyi günler|İyi akşamlar|İyi geceler/); // the greeting is the title again (2.22)
    };
    await ac2(true);
    expect(await screen.findByText(/^\d+ veri bulgusu$/)).toBeTruthy();
    cleanup();
    await ac2(false);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByText(/veri bulgusu/)).toBeNull();
  });

  it("Benim / Herkes is remembered on this device", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("radio", { name: "Benim" }));
    expect(localStorage.getItem("kcd2:bugunFiltre")).toBe("benim");
  });
});

describe("2.21 Bugün: one attention list, the Istanbul date", () => {
  it("the hearings awaiting a result are lines of the one list on the right, not a strip of chips above the day", async () => {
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
    await screen.findByRole("complementary", { name: "Dikkat bekleyenler" });
    expect(screen.queryByRole("group", { name: "Dikkat" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Eski duruşmalar" })).toBeNull();
  });

  it("2.22.2: every row of the list has a tile of its kind just before the title, and its time takes the kind's colour", async () => {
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
    ac(t);
    await screen.findByText(/Günaydın|İyi günler|İyi akşamlar|İyi geceler/);
    const satirlar = [...document.querySelectorAll(".ak-satir")];
    expect(satirlar.length).toBeGreaterThan(0);
    for (const li of satirlar) {
      const sinif = [...li.classList].find((c) => /^ak-t-(blue|green|orange|purple)$/.test(c));
      expect(sinif, li.textContent ?? "").toBeTruthy();
      const cocuklar = [...li.children].map((c) => c.className.split(" ")[0]);
      // the time, then the tile, then the title column: one column on every row
      expect(cocuklar.slice(0, 3)).toEqual(["ak-saat", "ak-kutu", "ak-orta"]);
      expect(li.querySelector(".ak-kutu svg")).toBeTruthy();
    }
  });
});

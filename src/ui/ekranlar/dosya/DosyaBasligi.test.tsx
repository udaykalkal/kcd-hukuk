// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "./Dosya";

const BAGLANTI = "baglantiDosyasiId000001";
const AN = new Date("2026-11-23T12:00:00Z");
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "MÜVEKKİL", "MAHKEME", "ESAS NO", "SORUMLU AVUKAT"];

function ofis(durum = "Derdest", drive = ""): OfisIzgara {
  return {
    davalar: [DAVA, ["D-0001", "Alacak (işçi–işveren ilişkisi)", durum, "C3 YAPILACAK", drive, "Özer Ltd.", "Kocabaş", "İstanbul 23. İş Mahkemesi", "2025/385", "AD"]],
    icra: [],
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: [],
    durusmalar: [],
  };
}

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
});
afterEach(cleanup);

async function kur(durum?: string, drive?: string) {
  const t = sahteOturum({ kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <DosyaSayfa no="D-0001" okuma={ofis(durum, drive)} simdi={AN} />
    </OturumSaglayici>,
  );
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
}

describe("Dosya page: header and tabs", () => {
  it("the parties are the title, the court · esas · subject line follows, and the tabs come right after the header", async () => {
    await kur();
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Kocabaş – Özer");
    // 2.21: the esas no is in the number line (tile, D-0001 · Dava · 2025/385 E.); the court line follows the title
    expect(document.querySelector(".dyh-numara")?.textContent).toContain("2025/385");
    expect(screen.getByText(/İstanbul 23\. İş Mahkemesi/)).toBeTruthy();
    expect(screen.getByText(/Alacak \(işçi–işveren ilişkisi\)/)).toBeTruthy();
    expect(screen.getAllByRole("tab").map((t) => t.textContent?.replace(/\d+$/, ""))).toEqual(["Özet", "Hazırlık", "Belgeler", "İş", "Mali", "Geçmiş", "Bilgiler"]);
    expect(screen.getByRole("tab", { name: "Özet" }).getAttribute("aria-selected")).toBe("true");
    // Özet holds the three blocks the old page stacked above the tabs
    expect(screen.getByRole("region", { name: "Süre" })).toBeTruthy();
    expect(screen.getByText("Dava özeti")).toBeTruthy();
  });

  it("19-UA-02: the sheet's raw stage text is shown nowhere, Bilgiler names the stage; the stepper shows a real step", async () => {
    await kur();
    expect(screen.queryByText("C3 YAPILACAK")).toBeNull();
    // 2.21: the stage is one slim line of pills: finished green with a tick, the current one blue, the rest grey
    expect(screen.getByRole("list", { name: "Aşamalar" })).toBeTruthy();
    expect(document.querySelector(".asama-simdiki")?.textContent).toContain("Dilekçeler");
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    fireEvent.click(screen.getByRole("tab", { name: "Bilgiler" }));
    expect(screen.queryByText("C3 YAPILACAK")).toBeNull();
    // point 9: the stage is said above the tabs and in the Özet rail, not again in Bilgiler
    expect(within(screen.getByRole("tabpanel")).queryByText("Dilekçeler")).toBeNull();
  });

  it("19-UA-01: İşlemler has eight lines (edit sheet, edit info, Yazdır, Hesapla, Devam dosyası, birleştir, then after a divider Dosyayı kapat and the removal), and no Yeniden aç", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Dosyayı düzenle…", "Bilgileri düzenle…", "Özeti yazdır", "Hesapla", "Devam dosyası aç", "Dosyayı birleştir", "Dosyayı kapat", "Yanlış açılan dosyayı kaldır"]);
    // the divider sits before the two that close or remove
    const sira = Array.from(menu.querySelectorAll(".mi, [role=separator]")).map((x) => x.getAttribute("role") === "separator" ? "|" : x.textContent);
    expect(sira.slice(-3)).toEqual(["|", "Dosyayı kapat", "Yanlış açılan dosyayı kaldır"]);
    // the Geçmiş tab is on the page; the menu no longer repeats it (2.9)
    fireEvent.click(screen.getByRole("tab", { name: "Geçmiş" }));
    expect(screen.getByRole("tab", { name: "Geçmiş" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Bu dosyada henüz kayıtlı bir hareket yok.")).toBeTruthy();
  });

  it("2.21: Müvekkil raporu is a header button; Devam dosyası aç lists the ways; the first line goes back", async () => {
    await kur();
    expect(screen.getByRole("button", { name: "Müvekkil raporu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Devam dosyası aç" }));
    expect(within(screen.getByRole("menu")).getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Devam dosyası aç", "İlamlı icra takibi", "İstinaf / temyiz takibi"]);
  });

  it("on a phone, where the header button is not drawn, İşlemler carries Müvekkil raporu", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("599"), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    try {
      await kur();
      fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
      fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Müvekkil raporu" }));
      expect(screen.getByRole("dialog", { name: "Müvekkil raporu" })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("19-UA-01: the icon-only buttons are named for a screen reader and show their name on hover", async () => {
    await kur();
    for (const b of screen.getAllByRole("button").filter((x) => x.classList.contains("icon"))) {
      expect(b.getAttribute("aria-label") ?? b.textContent).toBeTruthy();
      expect(b.getAttribute("title")).toBeTruthy();
    }
  });

  it("19-UA-01: on a phone, with a linked folder, Drive klasörü keeps its place in the menu", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("599"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }));
    try {
      await kur("Derdest", "klasorKimligi123");
      fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
      expect(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Drive klasörü" }).getAttribute("href")).toContain("klasorKimligi123");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("16-U-13b: the menu has exactly one line named Hesapla; pressing it shows the calculators that fit the file as a second list; the first line goes back; Esc closes", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    const menu = () => screen.getByRole("menu");
    expect(within(menu()).getAllByRole("menuitem").filter((m) => m.textContent === "Hesapla")).toHaveLength(1);
    fireEvent.click(within(menu()).getByRole("menuitem", { name: "Hesapla" }));
    const baglantilar = within(menu()).getAllByRole("menuitem").filter((m) => m.tagName === "A");
    expect(baglantilar.length).toBeGreaterThan(0);
    expect(baglantilar.length).toBeLessThanOrEqual(8);
    expect(baglantilar.find((m) => m.textContent === "Kıdem tazminatı")?.getAttribute("href")).toBe("#hukuk?s=hesap&modul=kidem&dosya=D-0001");
    expect(baglantilar.find((m) => m.textContent === "Harçlar")?.getAttribute("href")).toBe("#hukuk?s=hesap&modul=harc&dosya=D-0001");
    // the keyboard: the first line has the focus, the arrow moves on
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Hesapla"));
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toBe("Faiz");
    // the first line goes back to the menu
    fireEvent.click(within(menu()).getAllByRole("menuitem")[0] as HTMLElement);
    expect(within(menu()).getByRole("menuitem", { name: "Dosyayı düzenle…" })).toBeTruthy();
    // Esc closes it, and the next opening starts on the menu again
    fireEvent.click(within(menu()).getByRole("menuitem", { name: "Hesapla" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    expect(within(menu()).getByRole("menuitem", { name: "Dosyayı düzenle…" })).toBeTruthy();
  });

  it("Dosyayı birleştir opens a window; with no other dosya of the same kind and client it says so and offers nothing to merge", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Dosyayı birleştir" }));
    expect(await screen.findByText(/ile birleştirilebilecek dosya yok/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Birleştir…" })).toBeNull();
  });

  it("19-UA-07: the closing window's action is red and reads Dosyayı kapat; nothing changes by the default press; Vazgeç leaves", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Dosyayı kapat" }));
    const p = screen.getByRole("dialog", { name: "Dosyayı kapat" });
    const eylem = within(p).getByRole("button", { name: "Dosyayı kapat" });
    expect(eylem.className).toContain("danger");
    expect(within(p).queryByRole("button", { name: "Kapat" })).toBeNull();
    fireEvent.click(within(p).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog", { name: "Dosyayı kapat" })).toBeNull();
  });

  it("19-UA-07: the type window starts on Seçin and its button is dead until a type is chosen", async () => {
    await kur();
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Dosyayı düzenle…" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Dosyayı düzenle" })).getByRole("button", { name: "Türünü değiştir…" }));
    const p = screen.getByRole("dialog", { name: "Dosyanın türünü değiştir" });
    const secim = within(p).getByLabelText("Yeni tür") as HTMLSelectElement;
    expect(secim.value).toBe("");
    expect(within(p).getByRole("option", { name: "Seçin" })).toBeTruthy();
    const dugme = within(p).getByRole("button", { name: "Türü değiştir" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.change(secim, { target: { value: (secim.options[1] as HTMLOptionElement).value } });
    expect(dugme.disabled).toBe(false);
  });

  it("İşlemler offers Yeniden aç, not Kapat, on a closed file", async () => {
    await kur("Kapandı");
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    const adlar = within(screen.getByRole("menu")).getAllByRole("menuitem").map((m) => m.textContent);
    expect(adlar).toContain("Yeniden aç");
    expect(adlar).not.toContain("Dosyayı kapat");
  });

  it("Mali with no money says so and offers Tahsilat ekle and Masraf ekle", async () => {
    await kur();
    fireEvent.click(screen.getByRole("tab", { name: "Mali" }));
    expect(screen.getByText("Bu dosyada henüz para hareketi yok")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tahsilat ekle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Masraf ekle" })).toBeTruthy();
  });

  it("the durum chip is drawn only when the durum is not Derdest", async () => {
    await kur();
    expect(document.querySelector(".dyh-numara .rozet")).toBeNull();
    cleanup();
    await kur("Kapandı");
    expect(document.querySelector(".dyh-numara .rozet")?.textContent).toBe("Kapandı");
  });
});

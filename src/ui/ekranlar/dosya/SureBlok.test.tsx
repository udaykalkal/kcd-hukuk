// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { DosyaSayfa } from "./Dosya";
import { SureBlok } from "./SureBlok";

/** H6 in: 5 July 2026, safe day 17 July, readings 20 July and 7 September. */
const SAAT = new Date("2026-11-01T07:00:00.000Z");
const YAZMA = /Süreyi kaydetmek için önce büroyu açın/;

function ofis(sureli: string, sureler?: string[][]): OfisIzgara {
  const okuma: OfisIzgara & { sureler?: string[][] } = {
    davalar: [["KCD NO", "DAVA KONUSU", "SÜRELİ İŞ", "DURUM"], ["D-0118", "İstinaf süresi", sureli, "Açık"]],
    icra: [],
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: [],
    durusmalar: [],
  };
  if (sureler) okuma.sureler = sureler;
  return okuma;
}

const ACIK = [
  ["KAYIT NO", "DOSYA NO", "SÜRE TÜRÜ", "SON GÜN", "GÜVENLİ SON GÜN", "DURUM"],
  ["E-0700", "D-0118", "İstinaf", "2026-11-16", "2026-11-16", "Onaylandı"],
  ["E-0701", "D-0118", "Cevap", "2026-12-01", "2026-12-01", "Yapıldı"],
  ["E-0702", "D-0199", "İtiraz", "2026-11-10", "2026-11-10", "Onaylandı"],
];

afterEach(() => cleanup());

describe("süre block on the case page", () => {
  it("says the süre list was not read when the cache has no süre tab", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <DosyaSayfa no="D-0118" okuma={ofis("")} simdi={SAAT} />
      </OturumSaglayici>,
    );
    const blok = screen.getByRole("region", { name: "Süre" });
    expect(within(blok).getByText("Süre listesi şu an gösterilemiyor.")).toBeTruthy();
    expect(within(blok).queryByText("E-0700")).toBeNull();
    expect(within(blok).queryByText("İstinaf")).toBeNull();
    // the calculator is folded on the dosya page; opened, its Kaydet stays off without a connection
    expect(within(blok).queryByLabelText("Kural")).toBeNull();
    fireEvent.click(within(blok).getByRole("button", { name: "Süre ekle" }));
    expect(screen.getByRole("button", { name: "Kaydet" }).hasAttribute("disabled")).toBe(true);
  });

  it("shows only the open süre rows of this case", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={ACIK} simdi={SAAT} />
      </OturumSaglayici>,
    );
    expect(screen.getByText("İstinaf")).toBeTruthy();
    expect(screen.getAllByText("16.11.2026").length).toBeGreaterThan(0);
    expect(screen.queryByText("Cevap")).toBeNull();
    expect(screen.queryByText("İtiraz")).toBeNull();
    expect(screen.queryByText("E-0702")).toBeNull();
  });

  it("calculates the 5 July readings and does not write the sentence", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));

    expect(screen.getByText("05.07.2026")).toBeTruthy();
    expect(screen.getAllByText("HMK istinaf").length).toBeGreaterThan(0);
    expect(screen.getByText("17.07.2026")).toBeTruthy();
    expect(screen.getByText("20.07.2026")).toBeTruthy();
    expect(screen.getByText("07.09.2026")).toBeTruthy();
    expect(screen.getByText("07.09.2026 HMK istinaf")).toBeTruthy();
    expect(screen.getByText(/Yazılmadı/)).toBeTruthy();

    for (const ad of ["Kaydet"]) {
      const dugme = screen.getByRole("button", { name: ad });
      expect(dugme.hasAttribute("disabled")).toBe(true);
      expect(dugme.getAttribute("title") ?? "").toMatch(YAZMA);
    }
    expect(screen.getByRole("region", { name: "Süre" }).textContent ?? "").toMatch(YAZMA);
    expect(screen.queryByText(/yazıldı/i)).toBeNull();
  });

  it("leaves the office sentence and still refuses to save after a second calculation", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="Elle yazılan not" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    expect(screen.getByText("Elle yazılan not")).toBeTruthy();
    expect(screen.getByText(/olduğu gibi bırakıldı/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getByText("17.07.2026")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getAllByText("16.11.2026").length).toBeGreaterThan(0);
    expect(screen.queryByText("17.07.2026")).toBeNull();
    expect(screen.getByText("Elle yazılan not")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kaydet" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(screen.queryByText(/yazıldı/i)).toBeNull();
  });

  it("says the Süreli iş value is the dosya's nearest süre when an older open süre is nearer than the one calculated", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={ACIK} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    const satir = screen.queryByText(/Süreli iş” alanı/)?.textContent ?? "";
    expect(satir).toContain("16.11.2026");
    expect(satir).toContain("(dosyadaki en yakın süre)");
  });

  it("the sentence to be written always describes the calculation on screen: another rule or day changes it, and an edited input clears both until Yeniden hesapla", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    const cumle = () => screen.queryByText(/Süreli iş” alanı/)?.textContent ?? "";
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(cumle()).toBe("Dosyanın “Süreli iş” alanı: 16.11.2026 HMK istinaf. Yazılmadı.");

    // an input changed: the answer and the sentence go until the next calculation
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-03" } });
    expect(cumle()).toBe("");
    expect(screen.queryByText("Güvenli son gün")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(cumle()).toBe("Dosyanın “Süreli iş” alanı: 17.11.2026 HMK istinaf. Yazılmadı.");

    // another rule, calculated again: the sentence is the new rule's, not the first one's
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_temyiz" } });
    expect(cumle()).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    const satir = cumle();
    expect(satir).toContain("HMK temyiz");
    expect(satir).not.toContain("HMK istinaf");
  });

  it("stays Kaydedilmedi after a recalculation and does not render Kaydedildi", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    const durum = () => screen.getByRole("status").textContent;
    expect(durum()).toBe("Kaydedilmedi. Kaydetmek için önce büroyu açın ve adınızı seçin.");
    for (const ad of ["Kaydet"]) {
      expect(screen.getByRole("button", { name: ad }).hasAttribute("disabled")).toBe(true);
    }
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(screen.getByText(/Yazılmadı/)).toBeTruthy();
    expect(durum()).toBe("Kaydedilmedi. Kaydetmek için önce büroyu açın ve adınızı seçin.");
    expect((document.body.textContent ?? "").includes("Kaydedildi.")).toBe(false);
  });

  it("every input of the calculator is tied to its label", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15: nothing is chosen for the lawyer
    for (const ad of ["Kural", "Tebliğ türü", "Ulaşma günü", "Adli tatilde görülen iş", "Tutuklu"]) {
      const kutu = screen.getByLabelText(ad);
      expect(kutu.id, ad).not.toBe("");
      const etiket = document.querySelector(`label[for="${kutu.id}"]`);
      expect(etiket?.textContent, ad).toContain(ad);
    }
    expect(screen.getByRole("combobox", { name: "Kural" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Tutuklu" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Adli tatilde görülen iş" })).toBeTruthy();
  });

  it("prints each label of the result once", () => {
    render(
      <OturumSaglayici oturum={sahteOturum().oturum}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-07-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    const metin = screen.getByRole("group", { name: "Hesaplanan süre" }).textContent ?? "";
    expect(metin).not.toMatch(/Kanuni son gün\s*Kanuni son gün/);
    expect(metin).not.toMatch(/Kural\s*Kural/);
    expect(metin).toContain("Kural" + "HMK istinaf");
  });

  it("has the Takvime ekle line, on, and the saved süre says the entry is wanted; the calculator closes after the save", async () => {
    const { o, sheets } = await kur();
    render(
      <OturumSaglayici oturum={o}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} kapaliBasla />
      </OturumSaglayici>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Süre ekle" }));
    const takvim = screen.getByRole("switch", { name: "Takvime ekle" }) as HTMLInputElement;
    // a süre starts with the calendar on, but only once the day is known
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    expect(takvim.checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.queryByLabelText("Kural")).toBeNull());
    const g = sheets.hucreler(SAHTE_DOSYA.uygulama as string, "SÜRELER") as string[][];
    const baslik = g[0] ?? [];
    const sat = g.at(-1) ?? [];
    expect(sat.length).toBeGreaterThan(0);
    const ayrinti = String(sat[baslik.findIndex((b) => /AYRINTI/.test(String(b)))] ?? "");
    expect(ayrinti).toContain("takvimKimligi");
    expect(ayrinti).toMatch(/ekle/);
  });

  it("the calendar can be turned off and the save says so", async () => {
    const { o, sheets } = await kur();
    render(
      <OturumSaglayici oturum={o}>
        <SureBlok dosyaNo="D-0118" sureli="" sureler={undefined} simdi={SAAT} />
      </OturumSaglayici>,
    );
    fireEvent.change(screen.getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } }); // 2.6: the default is UETS; these tests count from physical service
    fireEvent.change(screen.getByLabelText("Tebliğ günü"), { target: { value: "2026-11-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Yeniden hesapla" }));
    fireEvent.click(screen.getByRole("switch", { name: "Takvime ekle" }));
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect((sheets.hucreler(SAHTE_DOSYA.uygulama as string, "SÜRELER") as string[][]).length).toBeGreaterThan(1));
    const g = sheets.hucreler(SAHTE_DOSYA.uygulama as string, "SÜRELER") as string[][];
    const ayrinti = String((g.at(-1) ?? [])[(g[0] ?? []).findIndex((b) => /AYRINTI/.test(String(b)))] ?? "");
    expect(ayrinti).toMatch(/yok/);
  });
});

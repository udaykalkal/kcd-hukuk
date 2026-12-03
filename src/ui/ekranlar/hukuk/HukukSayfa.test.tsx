// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#hukuk";
});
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
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );

describe("Hukuk › tabs", () => {
  it("UYAP comes right after Süre hesabı (its screen is tested in Uyap.test.tsx)", async () => {
    ac(sahteOturum());
    const adlar = (await screen.findAllByRole("tab")).map((s) => s.textContent);
    expect(adlar).toEqual(["Süre hesabı", "UYAP", "Hesapla", "İçtihat", "Emsal", "Resmî tablolar", "Gündem"]);
  });
});

describe("Hukuk › an address that names a tab", () => {
  it("#hukuk?s=resmi (the link in Ayarlar › Ofis) opens Resmî tablolar", async () => {
    location.hash = "#hukuk?s=resmi";
    ac(sahteOturum());
    expect((await screen.findByRole("tab", { name: /^Resmî tablolar/ })).getAttribute("aria-selected")).toBe("true");
  });

  it("an address that arrives while the page is open changes the tab too", async () => {
    ac(sahteOturum());
    await screen.findByRole("tab", { name: "Süre hesabı" });
    location.hash = "#hukuk?s=resmi";
    fireEvent(window, new HashChangeEvent("hashchange"));
    await waitFor(() => expect(screen.getByRole("tab", { name: /^Resmî tablolar/ }).getAttribute("aria-selected")).toBe("true"));
  });
});

describe("19-SON-04: addresses, both ways, for every tab and a calculator", () => {
  const SEKMELER: [string, string][] = [["Süre hesabı", ""], ["UYAP", "uyap"], ["Hesapla", "hesap"], ["İçtihat", "ictihat"], ["Emsal", "emsal"], ["Resmî tablolar", "resmi"], ["Gündem", "gundem"]];
  const parametre = (ad: string) => new URLSearchParams(location.hash.split("?")[1] ?? "").get(ad);

  it("pressing each tab writes its address; the address of each tab opens it", async () => {
    ac(sahteOturum());
    for (const [ad, id] of SEKMELER) {
      fireEvent.click(await screen.findByRole("tab", { name: ad }));
      expect(parametre("s") ?? "").toBe(id);
    }
    for (const [ad, id] of SEKMELER) {
      location.hash = id ? `#hukuk?s=${id}` : "#hukuk";
      fireEvent(window, new HashChangeEvent("hashchange"));
      await waitFor(() => expect(screen.getByRole("tab", { name: ad }).getAttribute("aria-selected")).toBe("true"));
    }
  });

  it("an open calculator has its own address (&modul=); the address without it, or the back link, closes it", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Faiz(?! ·)/ }));
    await waitFor(() => expect(parametre("modul")).toBeTruthy());
    expect(parametre("s")).toBe("hesap");
    expect(screen.queryByRole("rowgroup", { name: "Usul ve genel" })).toBeNull();
    // the address changes under an open calculator: the screen follows
    location.hash = "#hukuk?s=hesap";
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("rowgroup", { name: "Usul ve genel" })).toBeTruthy();
    // another calculator by address
    location.hash = "#hukuk?s=hesap&modul=icra-dosya";
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("region", { name: "İcra dosya hesabı" })).toBeTruthy();
    // the back link leaves the address too
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    await waitFor(() => expect(parametre("modul")).toBeNull());
    expect(await screen.findByRole("rowgroup", { name: "Usul ve genel" })).toBeTruthy();
  });
});

/** Types a figure into a field; a field an office table feeds is first opened for this calculation (asked for, not standing). */
function alanaYaz(etiket: string, deger: string) {
  let el = screen.getByLabelText(etiket);
  if (el.tagName === "OUTPUT") {
    fireEvent.click(within(el.closest(".fk-s") as HTMLElement).getByRole("button", { name: "Bu hesapta farklı değer kullan" }));
    el = screen.getByLabelText(etiket);
  }
  fireEvent.change(el, { target: { value: deger } });
}

describe("Hukuk › Hesapla", () => {
  it("is an index by field of law: built calculators are rows of a list card, the rest one quiet Yakında card", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    const usul = await screen.findByRole("rowgroup", { name: "Usul ve genel" });
    expect(within(usul).getByRole("button", { name: /^Faiz(?! ·)/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Yakında" })).toBeNull();
    expect(screen.getByRole("button",{name:/^SGK rücu/})).toBeTruthy();
    expect(screen.getByRole("button",{name:/^Pay devrinde vergi ve harç/})).toBeTruthy();
    const aile = screen.getByRole("rowgroup", { name: "Aile ve miras" });
    expect(within(aile).getByRole("button", { name: /Nafaka artışı/ })).toBeTruthy();
    expect(within(aile).getByRole("button", { name: /Veraset ve intikal vergisi/ })).toBeTruthy();
    const icra = screen.getByRole("rowgroup", { name: "İcra ve iflas" });
    expect(within(icra).getByRole("button", { name: /İcra dosya hesabı/ })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Hesap türü" })).toBeNull();
  });

  it("a calculator whose table is missing says so at the top and in the result, with a link to the tables", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bilirkişi ücreti/ }));
    fireEvent.change(screen.getByLabelText("Hesap türü"), { target: { value: "ozel" } });
    fireEvent.change(screen.getByLabelText("Çalışma saati"), { target: { value: "6" } });
    expect((await screen.findAllByText("Tabloda yok")).length).toBe(2);
    expect(await screen.findByText(/Bu hesap bir resmî tabloyu bekliyor/)).toBeTruthy();
    expect(screen.queryByText("—")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Resmî tablolar/ }));
    expect(screen.getByRole("tab", { name: /^Resmî tablolar/, selected: true })).toBeTruthy();
  });

  it("opens the official expert tariff and uses the appointment date", async () => {
    // R-17 (2.22): the amounts come from the office's own table rows (no built-in figure); the made-up office enters its 2026 rows
    const t = sahteOturum();
    const satir = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").length + 1;
    const rows = [
      { a: "Ağır ceza mahkemeleri | 2026-01-01 – 2026-12-31 | RG 26.12.2025 / 33119", b: 410_000 },
      { a: "Özel hukuk tüzel kişisi | 2026-01-01 – 2026-12-31 | RG 26.12.2025 / 33119", b: 590_000 },
    ];
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 1, "resmiTablo.bilirkisi");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satir, 2, JSON.stringify({ v: 1, satirlar: rows, elle: { kim: "AY", z: "2026-11-01" }, gecmis: [] }));
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bilirkişi ücreti/ }));
    fireEvent.change(screen.getByLabelText("Görevlendirme tarihi"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("Görevlendiren merci"), { target: { value: "agir-ceza" } });
    expect((await screen.findAllByText("4.100,00 TL")).length).toBeGreaterThan(0); // the figure band and the total line under the steps
    fireEvent.change(screen.getByLabelText("Bilirkişi türü"), { target: { value: "tuzel" } });
    expect((await screen.findAllByText("5.900,00 TL")).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Görevlendirme tarihi"), { target: { value: "2027-01-01" } });
    expect(await screen.findByText(/bilirkişi tarifesi girilmedi/)).toBeTruthy();
    expect(screen.queryByText("5.900,00 TL")).toBeNull();
  });

  it("with the table typed, the result is worked line by line and can be copied", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bilirkişi ücreti/ }));
    fireEvent.change(screen.getByLabelText("Hesap türü"), { target: { value: "ozel" } });
    fireEvent.change(screen.getByLabelText("Çalışma saati"), { target: { value: "6" } });
    alanaYaz("Taban ücret", "1.000,00");
    alanaYaz("Saat ücreti", "200,00");
    const sonuc = await screen.findByRole("region", { name: "Sonuç" });
    expect(screen.getByRole("button", { name: "Paragraf olarak kopyala" })).toBeTruthy();
    expect(within(sonuc).getAllByRole("row").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    expect(await screen.findByRole("rowgroup", { name: "Ceza" })).toBeTruthy();
  });
});

describe("19-SON-05: passing messages are toasts, not lines that stay on the page", () => {
  it("copying the paragraph answers in the shared toast (which leaves by itself), not in a line inside the result", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bilirkişi ücreti/ }));
    fireEvent.change(screen.getByLabelText("Hesap türü"), { target: { value: "ozel" } });
    fireEvent.change(screen.getByLabelText("Çalışma saati"), { target: { value: "6" } });
    alanaYaz("Taban ücret", "1.000,00");
    alanaYaz("Saat ücreti", "200,00");
    fireEvent.click(await screen.findByRole("button", { name: "Paragraf olarak kopyala" }));
    const t = await waitFor(() => {
      const el = document.querySelector(".toast-yeni");
      if (!el) throw new Error("no toast");
      return el;
    });
    expect(t.textContent).toMatch(/kopyala/i);
    expect(document.querySelector(".hukuk .small.muted[role='status']")).toBeNull();
  });
});

describe("Hukuk › Dosyaya kaydet", () => {
  it("a worked calculation is saved to the chosen dosya as a note", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Bilirkişi ücreti/ }));
    fireEvent.change(screen.getByLabelText("Hesap türü"), { target: { value: "ozel" } });
    fireEvent.change(screen.getByLabelText("Çalışma saati"), { target: { value: "6" } });
    alanaYaz("Taban ücret", "1.000,00");
    alanaYaz("Saat ücreti", "200,00");
    fireEvent.click(await screen.findByRole("button", { name: "Dosyaya kaydet" }));
    const pencere = await screen.findByRole("dialog", { name: "Dosyaya kaydet" });
    fireEvent.change(within(pencere).getByLabelText("Hangi dosya?"), { target: { value: "D-0001" } });
    fireEvent.click(await within(pencere).findByRole("option"));
    fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Dosyaya kaydet" })).toBeNull());
    expect(await screen.findByText(/dosyasına not olarak kaydedildi/)).toBeTruthy();
  });
});

describe("Hukuk › Süre hesabı", () => {
  it("rules are grouped by law, the date is empty with a hint, and Dün fills it (the one quick choice of a service date)", async () => {
    ac(sahteOturum());
    const secim = (await screen.findByLabelText("Süre")) as HTMLSelectElement;
    const gruplar = Array.from(secim.querySelectorAll("optgroup")).map((g) => g.label);
    expect(gruplar).toEqual(["HMK", "İİK", "İYUK", "CMK", "İş Kanunu", "TBK", "AYM"]);
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15: nothing is chosen for the lawyer
    const gun = screen.getByLabelText("Ulaşma günü") as HTMLInputElement;
    expect(gun.value).toBe("");
    expect(gun.placeholder).toBe("GG.AA.YYYY");
    expect(screen.getByText(/Günü yazın ya da takvimden seçin/)).toBeTruthy();
    expect(screen.queryByText(/Yazma kapalı/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Bugün" })).toBeNull(); // one quick choice only (19-DS-02)
    fireEvent.click(screen.getByRole("button", { name: "Dün" }));
    expect(gun.value).toBe("22.11.2026");
  }, 20_000); // slow only when the whole suite loads the computer (about 1 s alone)

  it("the search narrows the list; the result shows the last day large with its arithmetic", async () => {
    ac(sahteOturum());
    fireEvent.change(await screen.findByLabelText("Kural ara"), { target: { value: "cmk" } });
    const secim = screen.getByLabelText("Süre") as HTMLSelectElement;
    expect(Array.from(secim.querySelectorAll("optgroup")).map((g) => g.label)).toEqual(["CMK"]);
    fireEvent.change(screen.getByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15
    fireEvent.change(screen.getByLabelText("Ulaşma günü"), { target: { value: "02.03.2026" } });
    const sonuc = screen.getByText("Sonuç").closest(".lk") as HTMLElement;
    expect(sonuc.querySelector(".hk-buyuk")?.textContent).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(sonuc.querySelectorAll("ol li").length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: "Paragraf olarak kopyala" })).toBeTruthy();
  });

  it("not connected there is no save button and no word about writing being off", async () => {
    ac(sahteOturum());
    fireEvent.change(await screen.findByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15
    fireEvent.change(await screen.findByLabelText("Ulaşma günü"), { target: { value: "02.03.2026" } });
    expect(screen.queryByRole("button", { name: "Dosyaya kaydet" })).toBeNull();
    expect(screen.queryByText(/Yazma kapalı|Kaydedilmedi/)).toBeNull();
  });

  it("connected, Dosyaya kaydet opens the dosya chooser", async () => {
    ac(await hazir());
    fireEvent.change(await screen.findByLabelText("Tebliğ türü"), { target: { value: "uets" } }); // 2.15
    fireEvent.change(await screen.findByLabelText("Ulaşma günü"), { target: { value: "02.03.2026" } });
    fireEvent.click(await screen.findByRole("button", { name: "Dosyaya kaydet" }));
    const pencere = await screen.findByRole("dialog", { name: "Dosyaya kaydet" });
    expect(within(pencere).getByLabelText("Hangi dosya?")).toBeTruthy();
    expect((within(pencere).getByRole("button", { name: "Kaydet" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Hukuk › Resmî tablolar", () => {
  it("tables sit in grouped cards, the missing ones first; the holidays are read-only rows at the end (20-UB-08: rows open an editor for the administrator only, so this one is looked at as one)", async () => {
    const yonetici = sahteOturum({ anahtarlar: { yonetici: true } });
    await yonetici.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await yonetici.oturum.baglan();
    await yonetici.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(yonetici);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    const faiz = await screen.findByRole("rowgroup", { name: "Faiz ve endeksler" });
    const satirlar = within(faiz).getAllByRole("row").slice(1); // 2.20: a person who is not an administrator reads the rows; they open only for an administrator
    expect(satirlar[0]?.textContent).toContain("Yasal faiz");
    // 19-F2-05 (point 9): nothing entered yet: the head line says so once, the rows do not repeat it
    expect(screen.getByText(/tablo girilmedi/)).toBeTruthy();
    expect(within(faiz).queryAllByText("Girilmedi")).toHaveLength(0);
    const ucret = screen.getByRole("rowgroup", { name: "Ücret tarifeleri" });
    expect(within(ucret).getByText("Bilirkişi ücreti").closest("tr")?.textContent).not.toContain("Girilmedi");
    // 17-U-01: the two flat tariff tables no form reads are not offered any more (their data stays in the connection file)
    expect(within(ucret).queryByText("AAÜT")).toBeNull();
    expect(within(ucret).queryByText("Arabuluculuk ücret tarifesi")).toBeNull();
    const tatil = screen.getByRole("rowgroup", { name: "Tatiller" });
    expect(within(tatil).getAllByRole("row").slice(1).map((l) => l.textContent)).toEqual([expect.stringContaining("Adli tatil"), expect.stringContaining("Resmî tatil")]);
    expect(within(tatil).queryAllByRole("button")).toEqual([]);
    expect(screen.queryByRole("button", { name: "Satır ekle" })).toBeNull();
    expect(screen.queryByText("Değer yok")).toBeNull();
  });
});

describe("Hukuk › Gündem", () => {
  it("reads the gazette when the tab opens, not only on Yenile", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "Gündem" }));
    expect(screen.queryByText(/henüz okunmadı/)).toBeNull();
    await waitFor(() => expect(screen.queryByText("Resmî Gazete okunuyor.")).toBeNull());
  });
});

describe("Hukuk › every tab has an address (2.7)", () => {
  const ADRESLER: [string, string][] = [["Süre hesabı", ""], ["UYAP", "s=uyap"], ["Hesapla", "s=hesap"], ["İçtihat", "s=ictihat"], ["Emsal", "s=emsal"], ["Resmî tablolar", "s=resmi"], ["Gündem", "s=gundem"]];

  it.each(ADRESLER)("#hukuk?%s: the address opens the tab", async (ad, sorgu) => {
    location.hash = sorgu ? `#hukuk?${sorgu}` : "#hukuk";
    ac(sahteOturum());
    expect((await screen.findByRole("tab", { name: ad })).getAttribute("aria-selected")).toBe("true");
  });

  it("clicking a tab writes it into the address, and the first tab is the plain address", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: "UYAP" }));
    expect(location.hash).toBe("#hukuk?s=uyap");
    fireEvent.click(screen.getByRole("tab", { name: "Gündem" }));
    expect(location.hash).toBe("#hukuk?s=gundem");
    fireEvent.click(screen.getByRole("tab", { name: "Süre hesabı" }));
    expect(location.hash).toBe("#hukuk");
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { red, tamam } from "../../../cekirdek/yanit";
import { belgeAgaciSahte } from "../../../oturum/sahteBelgeAgaci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { belgeKlasorDeposuSahte, sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { MuvekkilSayfa } from "./Muvekkil";

const SIMDI = new Date("2026-11-23T07:00:00Z");
const DAVA = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "SORUMLU AVUKAT", "MAHKEME", "ESAS NO", "DURUŞMA TARİHİ", "DAVA KONUSU"];
const okuma: OfisIzgara = {
  davalar: [
    DAVA,
    ["D-0001", "Kurgu Ltd", "M-0001", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "25.11.2026", "Alacak"],
    ["D-0002", "Kurgu Ltd", "M-0001", "Kapandı", "Ayşe Yılmaz", "İzmir 1. Asliye Hukuk", "2024/9", "", "Tazminat"],
  ],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [["KCD NO", "AD / UNVAN", "DURUM", "TÜR", "KCD KLASÖRÜ"], ["M-0001", "Kurgu Ltd", "Aktif", "Tüzel kişi", "https://drive.google.com/drive/folders/musteriKlasoru0001"]],
  durusmalar: [["KCD NO", "TARİH", "SAAT", "MAHKEME", "DOSYA NO", "DOSYA KCD NO"], ["U-0001", "25.11.2026", "10:30", "Ankara 3. Asliye Hukuk", "2026/11", "D-0001"]],
  gorevler: [["KCD NO", "DURUM", "SON TARİH", "GÖREV", "DOSYA NO", "MÜVEKKİL NO", "TÜR"], ["G-0001", "Açık", "2026-11-24", "Büro içi görev metni", "D-0001", "M-0001", ""]],
  notlar: [["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT", "TÜR"], ["N-0001", "2026-11-02", "AY", "M-0001", "Kurgu Ltd", "Büro içi not metni", "not"], ["N-0002", "2026-11-10", "AY", "M-0001", "Kurgu Ltd", "Müvekkil durum raporu Drive’a kaydedildi (Raporlar): D-0001.", "rapor"]],
};

const inen: string[] = [];
beforeEach(() => {
  inen.length = 0;
  history.replaceState(null, "", "#dosyalar");
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { inen.push(this.download); });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

async function ac(ek: { model?: NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["model"]>; kokler?: Parameters<typeof belgeAgaciSahte>[0]; dugumler?: Parameters<typeof belgeAgaciSahte>[1]; /** The number of the upload Drive refuses (1 = the first). */ yuklemeRed?: number } = {}) {
  const yuklenen: { ad: string; ust: string }[] = [];
  const istenen: string[] = [];
  const klasorler = belgeKlasorDeposuSahte();
  const belgeler = { ...belgeAgaciSahte(ek.kokler ?? [], ek.dugumler ?? []), klasorAc: klasorler.klasorAc, pdf: async (s: readonly { parcalar: { metin: string }[] }[]) => (istenen.push(s.map((x) => x.parcalar.map((p) => p.metin).join("")).join("\n")), tamam(new TextEncoder().encode("%PDF-x"))) };
  const drive: NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["drive"]> = {
    yukle: async (g) => (yuklenen.length + 1 === ek.yuklemeRed ? red("baglanti_yok") : (yuklenen.push({ ad: g.ad, ust: g.ust }), tamam({ id: "f1", ad: g.ad, mime: g.mime, url: "https://drive.example/f1" }))),
    oku: async () => red("baglanti_yok"), listele: async () => red("baglanti_yok"), kopyala: async () => red("baglanti_yok"), copeAt: async () => red("silme_yasak"),
  };
  const t = sahteOturum({ belgeler, drive, ...(ek.model ? { model: ek.model } : {}) });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(<OturumSaglayici oturum={t.oturum}><MuvekkilSayfa no="M-0001" okuma={okuma} simdi={SIMDI} /></OturumSaglayici>);
  fireEvent.click(screen.getByRole("button", { name: "Diğer işlemler" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Müvekkil raporu" }));
  return { t, yuklenen, istenen, klasorler, pencere: screen.getByRole("dialog", { name: "Müvekkil raporu" }) };
}

describe("2.27: the client page's report of all files", () => {
  it("ticks the open files, lists the closed one unticked, shows the last report and never reads office notes or tasks", async () => {
    const { pencere } = await ac();
    const kutu = (ad: RegExp) => within(pencere).getByRole("checkbox", { name: ad }) as HTMLInputElement;
    expect(kutu(/2026\/11/).checked).toBe(true);
    expect(kutu(/2024\/9/).checked).toBe(false);
    expect(pencere.textContent).toContain("son rapor 10.11.2026");
    expect((within(pencere).getByLabelText("D-0001 · Önümüzdeki Aşamalar ve Tarihler") as HTMLTextAreaElement).value).toContain("Duruşma: 25.11.2026 saat 10:30.");
    expect(within(pencere).queryByLabelText("D-0002 · Dosyanın Güncel Durumu")).toBeNull();
    const hepsi = [...pencere.querySelectorAll("textarea")].map((x) => x.value).join("\n") + pencere.textContent;
    expect(hepsi).not.toMatch(/Büro içi/);
    fireEvent.click(kutu(/2026\/11/));
    expect((within(pencere).getByRole("button", { name: "Drive’a kaydet" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("downloads PDF and Excel of exactly what stands in the window", async () => {
    const { pencere, istenen } = await ac();
    fireEvent.change(within(pencere).getByLabelText("D-0001 · Hukuki Değerlendirmemiz"), { target: { value: "Avukatın kendi değerlendirmesi." } });
    fireEvent.click(within(pencere).getByRole("button", { name: "PDF indir" }));
    await waitFor(() => expect(inen).toHaveLength(1));
    expect(inen[0]).toMatch(/Durum raporu v2\.pdf$/);
    expect(istenen[0]).toContain("Avukatın kendi değerlendirmesi.");
    expect(istenen[0]).not.toMatch(/Büro içi|İzmir/);
    fireEvent.click(within(pencere).getByRole("button", { name: "Excel indir" }));
    expect(inen[1]).toMatch(/Durum raporu v2\.xlsx$/);
  });

  it("puts both into Raporlar in the client's folder and writes the client note", async () => {
    const { pencere, yuklenen, klasorler, t } = await ac();
    fireEvent.click(within(pencere).getByRole("button", { name: "Drive’a kaydet" }));
    await within(pencere).findByText(/Drive’a kaydedildi: Raporlar klasöründe PDF ve Excel\./);
    expect(klasorler.klasorler.map((k) => [k.ust, k.ad])).toEqual([["musteriKlasoru0001", "Raporlar"]]);
    expect(yuklenen.map((y) => y.ust)).toEqual([klasorler.klasorler[0]!.id, klasorler.klasorler[0]!.id]);
    expect(JSON.stringify(t.oturum.al().magaza)).toContain("Müvekkil durum raporu Drive’a kaydedildi (Raporlar): D-0001.");
  });
});

describe("2.28.1: documents the lawyer ticks for 'Asistanla yaz'", () => {
  const DUGUM = [
    { id: "belge-bilirkisi-01", ad: "Bilirkişi raporu.pdf", ust: "kok-muvekkil-001", mime: "application/pdf", metin: "Bilirkişi alacağın varlığını saptadı." },
    { id: "belge-tarama-0001", ad: "Tarama.pdf", ust: "kok-muvekkil-001", mime: "application/pdf" },
  ];
  async function sec(ad: RegExp) {
    const istemler: string[] = [];
    const model: NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["model"]> = { sample: async (istem) => (istemler.push(istem), { text: "@@DURUM: Dosya bilirkişi aşamasındadır." }) };
    const a = await ac({ model, kokler: [{ id: "kok-muvekkil-001", ad: "Müvekkil Kökü", rol: "müvekkil kökü", buro: "KCD", yazma: true }], dugumler: DUGUM });
    fireEvent.click(within(a.pencere).getByRole("button", { name: "Belge seç: D-0001" }));
    const secici = await screen.findByRole("dialog", { name: "Asistanın okuyacağı belgeler: D-0001" });
    fireEvent.click(await within(secici).findByRole("button", { name: /Müvekkil Kökü/ }));
    fireEvent.click(await within(secici).findByRole("checkbox", { name: ad }));
    fireEvent.click(within(secici).getByRole("button", { name: "Tamam" }));
    return { ...a, istemler };
  }

  it("sends the ticked document with the file's parts and names it under the answer; a removed one is not sent", async () => {
    const { pencere, istemler } = await sec(/Bilirkişi raporu/);
    expect(within(pencere).getByRole("button", { name: "Okunacaklardan çıkar: Bilirkişi raporu.pdf" })).toBeTruthy();
    fireEvent.click(within(pencere).getByRole("button", { name: "Asistanla yaz: D-0001" }));
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(istemler[0]).toContain("Bilirkişi alacağın varlığını saptadı.");
    await within(pencere).findByText("Asistan yazdı. Her bölümü okuyup düzeltin; gönderilen metinden siz sorumlusunuz.");
    expect(pencere.textContent).not.toContain("Yalnız raporun kendi bilgileri gitti");
    fireEvent.click(within(pencere).getByRole("button", { name: "Okunacaklardan çıkar: Bilirkişi raporu.pdf" }));
    fireEvent.click(within(pencere).getByRole("button", { name: "Asistanla yaz: D-0001" }));
    await waitFor(() => expect(istemler).toHaveLength(2));
    expect(istemler[1]).not.toContain("Bilirkişi alacağın varlığını saptadı.");
  });

  it("asks nothing when a ticked document cannot be read, and says which", async () => {
    const { pencere, istemler } = await sec(/Tarama/);
    fireEvent.click(within(pencere).getByRole("button", { name: "Asistanla yaz: D-0001" }));
    await within(pencere).findByText(/Okunamayan belge: Tarama\.pdf\./);
    expect(istemler).toHaveLength(0);
  });
});

describe("2.28.2: nothing of the report is lost or misreported", () => {
  it("holds the file's text boxes still while the assistant writes, so nothing typed is overwritten", async () => {
    let bitir: () => void = () => undefined;
    const model: NonNullable<NonNullable<Parameters<typeof sahteOturum>[0]>["model"]> = { sample: () => new Promise((coz) => { bitir = () => coz({ text: "@@DURUM: Yeni durum." }); }) };
    const { pencere } = await ac({ model });
    const kutu = () => within(pencere).getByLabelText("D-0001 · Dosyanın Güncel Durumu") as HTMLTextAreaElement;
    fireEvent.click(within(pencere).getByRole("button", { name: "Asistanla yaz: D-0001" }));
    await within(pencere).findByRole("button", { name: "Durdur" });
    expect(kutu().readOnly).toBe(true);
    await waitFor(() => expect(typeof bitir).toBe("function"));
    bitir();
    await waitFor(() => expect(kutu().value).toBe("Yeni durum."));
    expect(kutu().readOnly).toBe(false);
  });

  it("says that the PDF did reach Drive when only the Excel could not", async () => {
    const { pencere, yuklenen } = await ac({ yuklemeRed: 2 });
    fireEvent.click(within(pencere).getByRole("button", { name: "Drive’a kaydet" }));
    const uyari = await within(pencere).findByRole("alert");
    expect(yuklenen).toHaveLength(1);
    expect(uyari.textContent).toContain(`Yarım kaldı: ${yuklenen[0]!.ad} Raporlar klasörüne kondu, Excel konamadı.`);
    expect(uyari.textContent).not.toContain("Kaydedilmedi");
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu } from "../mali/MaliFormlari";
import { DurusmaEkleFormu } from "../takvim/DurusmaFormlari";
import { YeniDosyaFormu } from "../dosya/YeniFormlar";

/**
 * The context contract (R 8-A, C1): no form silently starts on the first client or the first file of a list. It starts on the
 * record that is open, or on nothing, and Kaydet is closed with the reason until one is chosen.
 */

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  location.hash = "";
});

const MUVEKKILLER = [{ kayit: "M-0001", ad: "Kurgu Ltd" }, { kayit: "M-0042", ad: "Ikinci A.Ş." }];
const SIMDI = new Date("2026-11-23T07:00:00Z");

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const goster = (t: SahteOturum, ic: React.ReactNode) => render(<OturumSaglayici oturum={t.oturum}>{ic}</OturumSaglayici>);
const satirlar = (t: SahteOturum, dosya: string, sekme: string) => t.sheets.hucreler(SAHTE_DOSYA[dosya] ?? "", sekme) as string[][];
const kaydet = (f: HTMLElement, ad: string) => within(f).getByRole("button", { name: ad }) as HTMLButtonElement;

describe("Mali forms start on the open client or on nothing", () => {
  it("Tahsilat ekle with nothing open: no client chosen, Kaydet closed with the reason, nothing written", async () => {
    const t = await hazir();
    goster(t, <TahsilatFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={() => undefined} />);
    const f = screen.getByRole("dialog", { name: "Tahsilat ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "100,00" } });
    expect(kaydet(f, "Tahsilatı kaydet").disabled).toBe(true);
    expect(f.textContent).toContain("Müvekkil seçin.");
    await act(async () => { fireEvent.submit(within(f).getByRole("form", { name: "Tahsilat ekle" })); });
    expect(satirlar(t, "gelir", "KCD Tahsilatlar")).toHaveLength(1);
  });

  it("Tahsilat ekle opened from client M-0042 starts on M-0042", async () => {
    const t = await hazir();
    goster(t, <TahsilatFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" on={{ muvekkil: "M-0042" }} onKapat={() => undefined} />);
    const f = screen.getByRole("dialog", { name: "Tahsilat ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("Ikinci A.Ş.");
    expect(kaydet(f, "Tahsilatı kaydet").disabled).toBe(false);
  });

  it("Masraf ekle with nothing open is closed with the reason and writes nothing; from client M-0042 it starts there", async () => {
    const t = await hazir();
    goster(t, <MasrafFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={() => undefined} />);
    let f = screen.getByRole("dialog", { name: "Masraf ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("");
    fireEvent.change(within(f).getByLabelText("Tutar (TL)"), { target: { value: "50,00" } });
    expect(kaydet(f, "Masrafı kaydet").disabled).toBe(true);
    expect(f.textContent).toContain("Müvekkil seçin.");
    await act(async () => { fireEvent.submit(within(f).getByRole("form", { name: "Masraf ekle" })); });
    expect(satirlar(t, "masraf", "MASRAF DEFTERİ")).toHaveLength(2);
    cleanup();
    goster(t, <MasrafFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" on={{ muvekkil: "M-0042" }} onKapat={() => undefined} />);
    f = screen.getByRole("dialog", { name: "Masraf ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("Ikinci A.Ş.");
  });

  it("Anlaşma ekle with nothing open is closed with the reason and writes nothing; from client M-0042 it starts there", async () => {
    const t = await hazir();
    goster(t, <AnlasmaFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" onKapat={() => undefined} />);
    let f = screen.getByRole("dialog", { name: "Anlaşma ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("");
    fireEvent.change(within(f).getByLabelText("Toplam tutar (TL)"), { target: { value: "3.000,00" } });
    expect(kaydet(f, "Anlaşmayı kaydet").disabled).toBe(true);
    expect(f.textContent).toContain("Müvekkil seçin.");
    await act(async () => { fireEvent.submit(within(f).getByRole("form", { name: "Anlaşma ekle" })); });
    expect(satirlar(t, "gelir", "KCD Anlaşmalar")).toHaveLength(1);
    cleanup();
    goster(t, <AnlasmaFormu muvekkiller={MUVEKKILLER} bugun="2026-11-23" on={{ muvekkil: "M-0042" }} onKapat={() => undefined} />);
    f = screen.getByRole("dialog", { name: "Anlaşma ekle" });
    expect((within(f).getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement).value).toBe("Ikinci A.Ş.");
  });
});

describe("Yeni duruşma on Takvim starts on the open dosya or on nothing", () => {
  it("with no dosya open it starts empty, Kaydet is closed with the reason and nothing is written", async () => {
    const t = await hazir();
    goster(t, <DurusmaEkleFormu onKapat={() => undefined} />);
    const f = screen.getByRole("form", { name: "Yeni duruşma" });
    expect((within(f).getByRole("combobox", { name: "Dosya" }) as HTMLInputElement).value).toBe("");
    fireEvent.change(within(f).getByLabelText("Tarih"), { target: { value: "2026-11-26" } });
    expect(kaydet(f, "Duruşmayı kaydet").disabled).toBe(true);
    expect(f.textContent).toContain("Dosya seçin.");
    await act(async () => { fireEvent.submit(f); });
    expect(satirlar(t, "durusma", "DURUŞMALAR")).toHaveLength(1);
  });

  it("opened on dosya D-0001 it starts on D-0001", async () => {
    const t = await hazir();
    goster(t, <DurusmaEkleFormu dosya="D-0001" onKapat={() => undefined} />);
    const f = screen.getByRole("form", { name: "Yeni duruşma" });
    expect((within(f).getByRole("combobox", { name: "Dosya" }) as HTMLInputElement).value).toBe("D-0001 · Kurgu Ltd");
  });
});

describe("Yeni dosya starts on the open client or on nothing", () => {
  it("with no client open it starts empty and writes nothing until one is chosen", async () => {
    const t = await hazir();
    goster(t, <YeniDosyaFormu onKapat={() => undefined} />);
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    expect((within(f).getByLabelText("Müvekkil") as HTMLSelectElement).value).toBe("");
    fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
    expect(kaydet(f, "Dosyayı kaydet").disabled).toBe(true);
    expect(f.textContent).toContain("Müvekkil seçin.");
    await act(async () => { fireEvent.submit(f); });
    expect(satirlar(t, "dosya", "DAVALAR")).toHaveLength(3);
  });

  it("opened from a dosya (D-0001) of client M-0001, through the shell, it starts on M-0001", async () => {
    const t = await hazir();
    location.hash = "#dosyalar?k=D-0001";
    goster(t, <Kabuk simdi={SIMDI} />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Yeni" }))[0] as HTMLElement);
    const pencere = await screen.findByRole("dialog", { name: "Yeni" });
    fireEvent.click(within(pencere).getByRole("button", { name: "Dosya" }));
    const f = await screen.findByRole("form", { name: "Yeni dosya" });
    await waitFor(() => expect((within(f).getByLabelText("Müvekkil") as HTMLSelectElement).value).toBe("M-0001"));
  });
});

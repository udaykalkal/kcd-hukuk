// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { ofisFotografi } from "../../../oturum/ortak";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { YeniMenu } from "../../app/YeniMenu";
import { OturumSaglayici } from "../../kancalar";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { DosyaSayfa } from "./Dosya";

const AN = new Date("2026-11-23T12:00:00Z");
const BAGLANTI = "baglantiDosyasiId000001";
const DAVA = ["KCD NO", "DAVA KONUSU", "DURUM", "HANGİ AŞAMADA", "DRIVE KLASÖRÜ", "KARŞI TARAF", "MÜVEKKİL", "MAHKEME", "ESAS NO", "SORUMLU AVUKAT"];

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
});
afterEach(cleanup);

/** The file page over a picture whose dava table has (or lacks) the side column. */
async function sayfa(sifat: string | null) {
  const okuma: OfisIzgara = {
    davalar: [sifat === null ? DAVA : [...DAVA, "MÜVEKKİLİN SIFATI"], ["D-0001", "Alacak", "Derdest", "C3 YAPILACAK", "", "Özer Ltd.", "Kocabaş", "İstanbul 23. İş Mahkemesi", "2025/385", "AD", ...(sifat === null ? [] : [sifat])]],
    icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [],
  };
  const t = sahteOturum({ kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, BAGLANTI, () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><DosyaSayfa no="D-0001" okuma={okuma} simdi={AN} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  return t;
}

describe("17-U-06 (d): the file header", () => {
  it("shows the stored side beside the client's name, and nothing when it is not said", async () => {
    await sayfa("Davalı");
    // 2.21: the side is a pill on the court line, not words in the title
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Kocabaş – Özer");
    expect(document.querySelector(".dyh-alt .rozet")?.textContent).toBe("Davalı");
    cleanup();
    await sayfa("");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Kocabaş – Özer");
    expect(document.querySelector(".dyh-alt .rozet")).toBeNull();
    cleanup();
    await sayfa(null);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Kocabaş – Özer");
  });
});

describe("17-U-06 (a): the new-file form", () => {
  async function form() {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    render(<OturumSaglayici oturum={t.oturum}><YeniMenu acik baslangic="Dosya" onKapat={() => undefined} /></OturumSaglayici>);
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    await waitFor(() => expect(within(f).getByLabelText("Müvekkil")).toBeTruthy());
    return { t, f };
  }
  const secenekler = (f: HTMLElement) => [...(within(f).getByLabelText("Müvekkilin sıfatı") as HTMLSelectElement).options].map((o) => o.textContent);

  it("offers the words of the kind, one quiet optional choice, for dava and icra only", async () => {
    const { f } = await form();
    expect(secenekler(f)).toEqual(["—", "Davacı", "Davalı", "Müdahil"]);
    fireEvent.change(within(f).getByLabelText("Tür"), { target: { value: "icra" } });
    expect(secenekler(f)).toEqual(["—", "Alacaklı", "Borçlu"]);
    fireEvent.change(within(f).getByLabelText("Tür"), { target: { value: "sorusturma" } });
    expect(within(f).queryByLabelText("Müvekkilin sıfatı")).toBeNull();
  });

  it("a chosen side is saved with the new file; an unchosen one writes nothing", async () => {
    const { t, f } = await form();
    fireEvent.change(within(f).getByLabelText("Müvekkilin sıfatı"), { target: { value: "Davalı" } });
    fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "Ankara 3. Asliye Hukuk" } });
    await act(async () => { fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" })); });
    const satirlar = () => t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR") as string[][];
    await waitFor(() => expect(satirlar().length).toBeGreaterThan(3));
    const yeni = satirlar().at(-1)?.[0] ?? "";
    expect(yeni).toMatch(/^D-/);
    expect(dosyaSifati(ofisFotografi(t.oturum.al().magaza), yeni)).toBe("Davalı");
  });
});

describe("17-U-06 (a): the edit window", () => {
  it("offers the side on a dava file even where the stored table has no such column; the first save adds it and the file then says it", async () => {
    const t = await sayfa(null);
    fireEvent.click(screen.getByRole("button", { name: "İşlemler" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Bilgileri düzenle…" }));
    const pencere = screen.getByRole("form", { name: "Dosya bilgilerini düzenle" });
    const sec = within(pencere).getByLabelText("Müvekkilin sıfatı") as HTMLSelectElement;
    expect([...sec.options].map((o) => o.textContent)).toEqual(["—", "Davacı", "Davalı", "Müdahil"]);
    fireEvent.change(sec, { target: { value: "Davacı" } });
    await act(async () => { fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" })); });
    await waitFor(() => expect(dosyaSifati(ofisFotografi(t.oturum.al().magaza), "D-0001")).toBe("Davacı"));
  });
});

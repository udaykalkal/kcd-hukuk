// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { buroSec, OturumSaglayici } from "../../kancalar";
import { BuroSecici } from "../ortak/Buro";
import { TakvimSecimi } from "../ortak/TakvimSecimi";
import { DosyaListesi } from "./DosyaListesi";
import { MuvekkillerListesi } from "./MuvekkillerListesi";
import { YeniDosyaFormu, YeniMuvekkilFormu } from "./YeniFormlar";

const DAVA_BASLIK = ["KCD NO", "MÜVEKKİL", "DURUM", "SORUMLU AVUKAT", "MAHKEME", "ESAS NO", "KARŞI TARAF", "DURUŞMA TARİHİ", "DAVA KONUSU", "BÜRO"];
const dava = (no: string, ad: string, buro: string) => [no, ad, "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "Örnek AŞ", "", "", buro];

const okuma: OfisIzgara = {
  davalar: [DAVA_BASLIK, dava("D-0001", "Birinci Kurgu", "KCD"), dava("D-0002", "İkinci Kurgu", "AYH"), dava("D-0003", "Üçüncü Kurgu", ""), dava("D-0004", "Dördüncü Kurgu", "KCD+AYH")],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [["KCD NO", "AD / UNVAN"]],
  durusmalar: [["KCD NO"]],
};

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  history.replaceState(null, "", "#dosyalar");
});
afterEach(() => {
  cleanup();
  buroSec("");
  localStorage.clear();
});

async function bagli(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const liste = (t: SahteOturum, o: OfisIzgara = okuma) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <BuroSecici />
      <DosyaListesi okuma={o} simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const satirlar = () => Array.from(document.querySelectorAll<HTMLAnchorElement>("a.tablo-baglanti")).map((a) => a.getAttribute("href")?.split("=")[1]).sort();
const sec = (kod: string) => fireEvent.change(screen.getByRole("combobox", { name: "Büro" }), { target: { value: kod } });
const sayfa = (t: SahteOturum, dosya: "dosya" | "muvekkil", sekme: string) => t.sheets.hucreler(SAHTE_DOSYA[dosya] ?? "", sekme) as string[][];
/** The cell of the last written row under the "BÜRO" heading. */
const sonBuro = (satirlari: string[][]) => {
  const baslik = satirlari.findIndex((r) => r.includes("BÜRO"));
  return satirlari[satirlari.length - 1]?.[satirlari[baslik]?.indexOf("BÜRO") ?? -1];
};

describe("the büro switch on Dosyalar", () => {
  it("narrows the list and its count; an empty cell is the main büro's and a two-büro record shows under both", async () => {
    liste(await bagli());
    expect(satirlar()).toEqual(["D-0001", "D-0002", "D-0003", "D-0004"]);
    sec("AYH");
    expect(satirlar()).toEqual(["D-0002", "D-0004"]);
    expect(screen.getByText("2 açık dosya")).toBeTruthy();
    sec("KCD");
    expect(satirlar()).toEqual(["D-0001", "D-0003", "D-0004"]);
    sec("");
    expect(satirlar()).toHaveLength(4);
  });

  it("marks every row with its büro's code and lists the records that name two for a choice", async () => {
    liste(await bagli());
    const satir = document.querySelector('a[href="#dosyalar?k=D-0003"]')?.closest("tr") as HTMLElement;
    expect(satir.querySelector(".buro-isareti")?.textContent).toBe("KCD");
    expect(screen.getByText("1 dosyada iki büro yazılı. Dosyayı açıp birini seçin.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bunları göster" }));
    expect(satirlar()).toEqual(["D-0004"]);
    fireEvent.click(screen.getByRole("button", { name: "Tümünü göster" }));
    expect(satirlar()).toHaveLength(4);
  });

  it("with the switch the page offers no second büro filter, and an old one in the address counts as none", async () => {
    history.replaceState(null, "", "#dosyalar?buro=AYH");
    liste(await bagli());
    expect(satirlar()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    expect(screen.queryByRole("group", { name: "Büro" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /^AYH/ })).toBeNull();
  });

  it("a list that is empty only because of the switch says so and offers every büro", async () => {
    liste(await bagli(), { ...okuma, davalar: [DAVA_BASLIK, dava("D-0001", "Birinci Kurgu", "KCD")] });
    sec("AYH");
    expect(screen.getByText("AYH bürosunda dosya yok.")).toBeTruthy();
    expect(screen.queryByText("Önce büro kayıtlarına bağlanın")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Bütün büroları göster" }));
    expect(satirlar()).toEqual(["D-0001"]);
  });
});

describe("a new record is opened in the chosen büro", () => {
  it("a new client", async () => {
    const t = await bagli();
    buroSec("AYH");
    render(<OturumSaglayici oturum={t.oturum}><YeniMuvekkilFormu onKapat={() => undefined} /></OturumSaglayici>);
    const f = screen.getByRole("form", { name: "Yeni müvekkil" });
    expect((within(f).getByLabelText("Büro") as HTMLSelectElement).value).toBe("AYH");
    fireEvent.change(within(f).getByLabelText("Ad / unvan"), { target: { value: "Yeni Kurgu Kişi" } });
    const once = sayfa(t, "muvekkil", "MÜVEKKİLLER").length;
    await act(async () => { fireEvent.click(within(f).getByRole("button", { name: /kaydet/i })); });
    await waitFor(() => expect(sayfa(t, "muvekkil", "MÜVEKKİLLER").length).toBe(once + 1));
    expect(sonBuro(sayfa(t, "muvekkil", "MÜVEKKİLLER"))).toBe("AYH");
  });

  it("a new file: the switch's büro comes first and can be changed in the form", async () => {
    const t = await bagli();
    buroSec("AYH");
    render(<OturumSaglayici oturum={t.oturum}><YeniDosyaFormu onKapat={() => undefined} /></OturumSaglayici>);
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    await waitFor(() => expect(within(f).getByRole("option", { name: /M-0001/ })).toBeTruthy());
    fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    expect((within(f).getByLabelText("Büro") as HTMLSelectElement).value).toBe("AYH");
    fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
    const once = sayfa(t, "dosya", "DAVALAR").length;
    await act(async () => { fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" })); });
    await waitFor(() => expect(sayfa(t, "dosya", "DAVALAR").length).toBe(once + 1));
    expect(sonBuro(sayfa(t, "dosya", "DAVALAR"))).toBe("AYH");
  });

  it("when the other büro is closed, a new file of its client opens in the main büro and nothing is asked", async () => {
    const t = await bagli();
    const [bas = [], ...gerisi] = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "BÜROLAR") as string[][];
    const ayh = gerisi.findIndex((r) => r[0] === "AYH") + 2;
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "BÜROLAR", 1, bas.length + 1, "KAPALI");
    t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "BÜROLAR", ayh, bas.length + 1, "Evet");
    const m = sayfa(t, "muvekkil", "MÜVEKKİLLER");
    const mBas = m.findIndex((r) => r.includes("BÜRO"));
    const mSatir = m.findIndex((r) => r.includes("M-0001"));
    t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", mSatir + 1, (m[mBas]?.indexOf("BÜRO") ?? 0) + 1, "AYH");
    await t.oturum.baglan();
    render(<OturumSaglayici oturum={t.oturum}><YeniDosyaFormu onKapat={() => undefined} /></OturumSaglayici>);
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    await waitFor(() => expect(within(f).getByRole("option", { name: /M-0001/ })).toBeTruthy());
    expect(within(f).queryByLabelText("Büro")).toBeNull();
    fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
    const once = sayfa(t, "dosya", "DAVALAR").length;
    await act(async () => { fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" })); });
    await waitFor(() => expect(sayfa(t, "dosya", "DAVALAR").length).toBe(once + 1));
    expect(sonBuro(sayfa(t, "dosya", "DAVALAR"))).toBe("KCD");
  });

  it("with one büro nothing is asked", async () => {
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><BuroSecici /><YeniMuvekkilFormu onKapat={() => undefined} /></OturumSaglayici>);
    expect(screen.queryByLabelText("Büro")).toBeNull();
  });
});

describe("Bugün with one büro chosen", () => {
  it("says how much work waits in the other büros, and one press shows all", async () => {
    location.hash = "#bugun";
    const t = await bagli();
    buroSec("AYH"); // every file of the made-up office is the main büro's
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Gecikmiş iş", dosya: "D-0001", son: "2026-11-20" });
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    const serit = await screen.findByText(/^Yalnız Başka Hukuk Bürosu gösteriliyor\. Öteki bürolarda bugünkü ve gecikmiş \d+ iş var\.$/);
    expect(screen.getByRole("button", { name: "Yalnız AYH gösteriliyor. Hepsini göster" })).toBeTruthy();
    expect(screen.queryByText("Gecikmiş iş")).toBeNull();
    fireEvent.click(within(serit.closest("p") as HTMLElement).getByRole("button", { name: "Hepsini göster" }));
    expect(screen.getAllByText("Gecikmiş iş").length).toBeGreaterThan(0);
    expect(screen.queryByText(/gösteriliyor\. Öteki bürolarda/)).toBeNull();
  });
});

describe("a record whose büro has no writable calendar", () => {
  const satir = (t: SahteOturum, dosya: string) => render(<OturumSaglayici oturum={t.oturum}><TakvimSecimi tur="durusma" dosya={dosya} gun="x" sorumlu="" deger={{ ac: false, kisiler: [] }} onDegis={() => undefined} /></OturumSaglayici>);

  it("the form warns and names the büro", async () => {
    const t = await bagli();
    const dava = sayfa(t, "dosya", "DAVALAR");
    const bas = dava.findIndex((r) => r.includes("BÜRO"));
    const n = dava.findIndex((r) => r.includes("D-0001"));
    t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", n + 1, (dava[bas]?.indexOf("BÜRO") ?? -1) + 1, "AYH");
    await t.oturum.baglan();
    satir(t, "D-0001");
    expect(screen.getByRole("status").textContent).toBe("AYH bürosunun yazılabilir takvimi yok: kayıt saklanır, takvime yazılmaz (Ayarlar › Ofis › Büro).");
  });

  it("a main büro file with a writable calendar says where it goes, and warns of nothing", async () => {
    satir(await bagli(), "D-0002");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText(/takvimine yazılır$/)).toBeTruthy();
  });
});

describe("an empty tab of records that were read", () => {
  it("says the tab is empty, not that the office must connect first", async () => {
    const t = await bagli();
    liste(t);
    fireEvent.click(screen.getByRole("tab", { name: /Soruşturma/ }));
    expect(screen.getByRole("heading", { name: "Bu sekmede dosya yok." })).toBeTruthy();
    expect(screen.queryByText("Önce büro kayıtlarına bağlanın")).toBeNull();
  });

  it("the same on Müvekkiller", async () => {
    const t = await bagli();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <MuvekkillerListesi okuma={okuma} simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    expect(screen.getByRole("heading", { name: "Bu sekmede müvekkil yok." })).toBeTruthy();
    expect(screen.queryByText("Önce büro kayıtlarına bağlanın")).toBeNull();
  });
});

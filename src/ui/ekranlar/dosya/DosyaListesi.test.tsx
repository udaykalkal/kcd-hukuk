// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { DosyaListesi } from "./DosyaListesi";

const DAVA_BASLIK = ["KCD NO", "MÜVEKKİL", "DURUM", "SORUMLU AVUKAT", "MAHKEME", "ESAS NO", "KARŞI TARAF", "DURUŞMA TARİHİ", "DAVA KONUSU", "BÜRO"];
const MV_BASLIK = ["KCD NO", "AD / UNVAN", "DURUM", "DERDEST DOSYA", "TOPLAM DOSYA", "TÜR", "TELEFON"];

const okuma: OfisIzgara = {
  davalar: [
    DAVA_BASLIK,
    ["D-0001", "Kurgu Ltd", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "Örnek AŞ", "25.11.2026 10:30", "Alacak", "KCD"],
    ["D-0002", "Deneme Anonim", "Karar", "Selim Kaya", "İstanbul 5. İş Mahkemesi", "2025/77", "", "", "", "KCD"],
    ["D-0003", "Üçüncü Kişi", "Derdest", "Ayşe Yılmaz", "İzmir 1. Asliye Ceza", "2026/40", "", "", "", ""],
  ],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [MV_BASLIK, ["M-0289", "Kurgu Ltd", "Aktif", "1", "3", "Şirket", "0555 000 00 00"]],
  durusmalar: [["KCD NO"]],
};

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "#dosyalar");
});
afterEach(cleanup);

function ac(o: OfisIzgara | null = okuma) {
  const t = sahteOturum();
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <DosyaListesi okuma={o} simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

const filtreAc = () => fireEvent.click(screen.getByRole("button", { name: /^Filtreler/ }));
const sekme = (ad: RegExp) => screen.getByRole("tab", { name: ad });

describe("DosyaListesi", () => {
  it("a case row shows client, court, esas and a status pill carrying its tone", () => {
    ac();
    const satir = screen.getByText("D-0001").closest("a") as HTMLElement;
    expect(within(satir).getByText("Kurgu — Alacak")).toBeTruthy();
    expect(within(satir).getByText("Ankara 3. Asliye Hukuk")).toBeTruthy();
    expect(within(satir).getByText("2026/11")).toBeTruthy();
    expect(within(satir).getByText("Derdest").className).toContain("dl2-t-gok");
    expect(within(satir).getByText("25.11 10:30 duruşma")).toBeTruthy();
    expect(within(satir).getByText("AY")).toBeTruthy();
    expect(within(screen.getByText("D-0002").closest("a") as HTMLElement).getByText("Karar").className).toContain("dl2-t-yaprak");
    // a real link: the browser follows it (jsdom does not navigate), so Back and "open in new tab" work
    expect(satir.getAttribute("href")).toBe("#dosyalar?k=D-0001");
  });

  it("at 15:00 a 10:35 hearing of today reads 'Sonuç bekleniyor · bugün 10:35' in the warn tone, not 'Bugün' in red", () => {
    const o: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0001", "Kurgu Ltd", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "Örnek AŞ", "23.11.2026 10:35", "Alacak", "KCD"]] };
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><DosyaListesi okuma={o} simdi={new Date("2026-11-23T12:00:00Z")} /></OturumSaglayici>);
    const satir = screen.getByText("D-0001").closest("a") as HTMLElement;
    expect(within(satir).getByText("Sonuç bekleniyor · bugün 10:35").className).toContain("dl2-s-bekliyor");
    expect(within(satir).queryByText(/^Bugün/)).toBeNull();
  });

  it("names, courts and parties typed in capitals are shown by the naming rule; the several parties are one short title", () => {
    const o: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0001", "TAŞ KASAP ET VE ET ÜRÜNLERİ TİCARET VE SANAYİ LİMİTED ŞİRKETİ", "Derdest", "", "İSTANBUL 23. İŞ MAHKEMESİ", "2026/11", "1- AYDIN KOCABAŞ 2- HASAN MURAT BEZİRCİ 3- AHMET YILMAZ 4- ALİ VELİ", "", "", "KCD"]] };
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><DosyaListesi okuma={o} simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    const satir = screen.getByText("D-0001").closest("a") as HTMLElement;
    expect(within(satir).getByText("Taş Kasap Et ve Et Ürünleri")).toBeTruthy();
    expect(within(satir).getByText(/İstanbul 23\. İş Mahkemesi/)).toBeTruthy();
    expect(within(satir).getByText(/Karşı taraf: Kocabaş ve diğ\. \(4\)/)).toBeTruthy();
  });

  it("a past hearing shows in the danger tone", () => {
    const eski: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0009", "Eski Ltd", "Derdest", "", "", "", "", "10.11.2026 09:00", "", "KCD"]] };
    ac(eski);
    expect(screen.getByText("10.11 09:00 duruşma").className).toContain("dl2-s-gecmis");
  });

  it("the search box finds a case by kayıt no and by court", () => {
    ac();
    const kutu = screen.getByLabelText("Hızlı filtre");
    fireEvent.change(kutu, { target: { value: "D-0002" } });
    expect(screen.queryByText("D-0001")).toBeNull();
    expect(screen.getByText("D-0002")).toBeTruthy();
    fireEvent.change(kutu, { target: { value: "izmir" } });
    expect(screen.getByText("D-0003")).toBeTruthy();
    expect(screen.queryByText("D-0002")).toBeNull();
  });

  it("the filters are not on screen until Filtreler is pressed", () => {
    ac();
    expect(screen.queryByRole("dialog", { name: "Filtreler" })).toBeNull();
    expect(screen.queryByLabelText("Karar")).toBeNull();
    filtreAc();
    expect(screen.getByRole("dialog", { name: "Filtreler" })).toBeTruthy();
    expect(screen.getByLabelText("Karar")).toBeTruthy();
    expect(screen.getByLabelText("Ayşe Yılmaz")).toBeTruthy();
    expect(screen.getByLabelText("KCD")).toBeTruthy();
  });

  it("Escape and a click outside close the panel and focus returns to the button", () => {
    ac();
    const dugme = screen.getByRole("button", { name: "Filtreler" });
    filtreAc();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Filtreler" })).toBeNull();
    expect(document.activeElement).toBe(dugme);
    filtreAc();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog", { name: "Filtreler" })).toBeNull();
    expect(document.activeElement).toBe(dugme);
    filtreAc();
    fireEvent.click(screen.getByRole("button", { name: "Uygula" }));
    expect(screen.queryByRole("dialog", { name: "Filtreler" })).toBeNull();
  });

  it("choosing a filter shows its chip and the count, narrows the list; removing the chip widens it again", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Karar"));
    expect(screen.queryByText("D-0001")).toBeNull();
    expect(screen.getByText("D-0002")).toBeTruthy();
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtreler · 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Durum: Karar süzgecini kaldır" }));
    expect(screen.getByText("D-0001")).toBeTruthy();
    expect(screen.getByText("3 dosya")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /süzgecini kaldır/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Filtreler" })).toBeTruthy();
  });

  it("Tümünü temizle appears with two filters and clears both; Temizle in the panel does the same", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Derdest"));
    expect(screen.queryByRole("button", { name: "Tümünü temizle" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Ayşe Yılmaz"));
    expect(screen.getByRole("button", { name: "Filtreler · 2" })).toBeTruthy();
    expect(screen.getByText("Sorumlu: Ayşe Yılmaz")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tümünü temizle" }));
    expect(screen.getByText("3 dosya")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("KCD"));
    expect(screen.getByText("2 dosya")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Temizle" }));
    expect(screen.getByText("3 dosya")).toBeTruthy();
  });

  it("a saved view chip narrows the list and is remembered on this device", () => {
    ac();
    fireEvent.click(screen.getByRole("button", { name: "Bu hafta duruşmalı" }));
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(screen.getByText("D-0001")).toBeTruthy();
    expect(localStorage.getItem("kcd2:dosyalar:gorunum")).toBe("hafta");
    cleanup();
    history.replaceState(null, "", "#dosyalar");
    ac();
    expect(screen.getByRole("button", { name: "Bu hafta duruşmalı" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("1 dosya")).toBeTruthy();
  });

  it("the address carries the state and a fresh render from it shows the same list", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Derdest"));
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "izmir" } });
    expect(location.hash).toContain("durum=Derdest");
    expect(location.hash).toContain("ara=izmir");
    const hash = location.hash;
    cleanup();
    history.replaceState(null, "", hash);
    ac();
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(screen.getByText("D-0003")).toBeTruthy();
    expect((screen.getByLabelText("Hızlı filtre") as HTMLInputElement).value).toBe("izmir");
    expect(screen.getByRole("button", { name: "Filtreler · 1" })).toBeTruthy();
  });

  it("/ focuses the search box", () => {
    ac();
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(screen.getByLabelText("Hızlı filtre"));
  });

  it("the sort select reorders the list", () => {
    ac();
    const sirali = () => screen.getAllByText(/^D-000\d$/).map((e) => e.textContent);
    expect(sirali()[0]).toBe("D-0001");
    fireEvent.change(screen.getByLabelText("Sırala"), { target: { value: "muvekkil" } });
    expect(sirali()).toEqual(["D-0002", "D-0001", "D-0003"]);
    expect(location.hash).toContain("sira=muvekkil");
  });

  it("an empty result says what to do and the button brings the list back", () => {
    ac();
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "zzzzz" } });
    expect(screen.getByText("Bu süzgeçlerle dosya yok.")).toBeTruthy();
    expect(screen.queryByText("Önce tablolara bağlanın")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeçleri temizle" }));
    expect(screen.getByText("D-0001")).toBeTruthy();
  });

  it("only 100 rows are drawn at first and Daha fazla göster adds 100 more", () => {
    const cok: OfisIzgara = {
      ...okuma,
      davalar: [DAVA_BASLIK, ...Array.from({ length: 250 }, (_, i) => [`D-${String(i + 1).padStart(4, "0")}`, `Müvekkil ${i}`, "Derdest", "", "", "", "", "", "", "KCD"])],
    };
    ac(cok);
    expect(screen.getByText("250 dosya")).toBeTruthy();
    expect(screen.getAllByText(/^D-\d{4}$/)).toHaveLength(100);
    fireEvent.click(screen.getByRole("button", { name: "Daha fazla göster (100)" }));
    expect(screen.getAllByText(/^D-\d{4}$/)).toHaveLength(200);
    fireEvent.click(screen.getByRole("button", { name: "Daha fazla göster (50)" }));
    expect(screen.getAllByText(/^D-\d{4}$/)).toHaveLength(250);
    expect(screen.queryByRole("button", { name: /Daha fazla göster/ })).toBeNull();
  });

  it("no read at all keeps the connect text", () => {
    ac(null);
    expect(screen.getByText("Önce tablolara bağlanın")).toBeTruthy();
  });

  it("Kart and Pano show the same cases and the choice is stored", () => {
    ac();
    fireEvent.click(screen.getByRole("button", { name: "Kart" }));
    expect(localStorage.getItem("kcd2:dosyaGorunum")).toBe("kart");
    for (const no of ["D-0001", "D-0002", "D-0003"]) expect(screen.getByText(no)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pano" }));
    expect(localStorage.getItem("kcd2:dosyaGorunum")).toBe("pano");
    expect(screen.getByRole("region", { name: "Derdest" })).toBeTruthy();
    for (const ad of ["Kurgu Ltd", "Deneme Anonim", "Üçüncü Kişi"]) expect(screen.getByText(ad)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pano" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("the Müvekkiller tab finds a client by its number", () => {
    ac();
    fireEvent.click(sekme(/Müvekkiller/));
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "M-0289" } });
    const ad = screen.getByText("Kurgu Ltd");
    expect(screen.getByText("1 müvekkil")).toBeTruthy();
    expect(ad.closest("a")?.getAttribute("href")).toBe("#dosyalar?m=M-0289");
  });

  it("tab labels carry their counts, and changing tab clears the filters", () => {
    ac();
    expect(sekme(/Davalar/).textContent).toBe("Davalar 3");
    expect(sekme(/Müvekkiller/).textContent).toBe("Müvekkiller 1");
    expect(sekme(/İcra/).textContent).toBe("İcra 0");
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "D-0002" } });
    fireEvent.click(sekme(/İcra/));
    fireEvent.click(sekme(/Davalar/));
    expect((screen.getByLabelText("Hızlı filtre") as HTMLInputElement).value).toBe("");
  });
});

describe("DosyaListesi: counts and lawyers in the filter panel", () => {
  const AN = new Date("2026-11-23T07:00:00Z");
  const satir = (no: string, durum: string, sorumlu: string) => [no, `Müvekkil ${no}`, durum, sorumlu, "", "", "", "", "", "KCD"];
  const veri: OfisIzgara = {
    ...okuma,
    davalar: [DAVA_BASLIK, satir("D-0001", "Derdest", "Ayşe Örnek"), satir("D-0002", "Derdest", "AY"), satir("D-0003", "Karar", "Selim Kaya"), satir("D-0004", "Karar", "Bilinmez Kişi")],
    muvekkiller: [MV_BASLIK, ["M-0001", "Kurgu Ltd", "Aktif", "1", "3", "Şirket", ""], ["M-0002", "Başka Ltd", "Aktif", "1", "3", "Şirket", ""], ["M-0003", "Üçüncü Ltd", "Pasif", "1", "3", "Şirket", ""]],
  };

  it("the counts are for the current tab and follow the other filters; a choice at 0 stays, muted", () => {
    ac(veri);
    filtreAc();
    expect(screen.getByLabelText("Derdest").closest(".dl2-sec")?.textContent).toContain("2");
    fireEvent.click(screen.getByLabelText("Selim Kaya"));
    const derdest = screen.getByLabelText("Derdest").closest(".dl2-sec") as HTMLElement;
    expect(within(derdest).getByText("0").className).toContain("dl2-sifir");
    expect((screen.getByLabelText("Karar").closest(".dl2-sec") as HTMLElement).textContent).toContain("1");
    fireEvent.mouseDown(document.body);
    fireEvent.click(sekme(/Müvekkiller/));
    filtreAc();
    expect((screen.getByLabelText("Aktif").closest(".dl2-sec") as HTMLElement).textContent).toContain("2");
    expect(screen.queryByLabelText("Karar")).toBeNull();
  });

  it("one line per lawyer from the team list, unknown names under Diğer, short name on the chip and the row", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    render(
      <OturumSaglayici oturum={t.oturum}>
        <DosyaListesi okuma={veri} simdi={AN} />
      </OturumSaglayici>,
    );
    await act(async () => {
      await t.oturum.ac();
    });
    await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
    filtreAc();
    const secim = screen.getByLabelText("Ayşe Örnek (AY)");
    expect((secim.closest(".dl2-sec") as HTMLElement).textContent).toContain("2");
    expect(screen.getByLabelText("Selim Kaya (SK)")).toBeTruthy();
    expect(screen.getByText("Diğer")).toBeTruthy();
    expect(screen.getByLabelText("Bilinmez Kişi")).toBeTruthy();
    fireEvent.click(secim);
    expect(screen.getByText("Sorumlu: AY")).toBeTruthy();
    expect(screen.getByText("2 dosya")).toBeTruthy();
    expect(within(screen.getByText("D-0001").closest("a") as HTMLElement).getByText("AY")).toBeTruthy();
  });
});

describe("DosyaListesi: Pano with many rows", () => {
  it("each column shows its true count, draws its own first 30 cards and has its own Daha fazla göster", () => {
    const satir = (i: number, durum: string) => [`D-${String(i).padStart(4, "0")}`, `Müvekkil ${i}`, durum, "", "", "", "", "", "", "KCD"];
    const rows = [...Array.from({ length: 70 }, (_, i) => satir(i + 1, "Derdest")), ...Array.from({ length: 45 }, (_, i) => satir(i + 101, "İstinaf")), ...Array.from({ length: 5 }, (_, i) => satir(i + 201, "Karar"))];
    ac({ ...okuma, davalar: [DAVA_BASLIK, ...rows] });
    fireEvent.click(screen.getByRole("button", { name: "Pano" }));
    const kolon = (ad: string) => screen.getByRole("region", { name: ad });
    expect(within(kolon("Derdest")).getByRole("heading").textContent).toBe("Derdest70");
    expect(within(kolon("İstinaf")).getByRole("heading").textContent).toBe("İstinaf45");
    expect(within(kolon("Karar")).getByRole("heading").textContent).toBe("Karar5");
    expect(within(kolon("Derdest")).getAllByText(/^Müvekkil \d+$/)).toHaveLength(30);
    expect(within(kolon("Karar")).getAllByText(/^Müvekkil \d+$/)).toHaveLength(5);
    expect(within(kolon("Karar")).queryByRole("button", { name: /Daha fazla/ })).toBeNull();
    fireEvent.click(within(kolon("Derdest")).getByRole("button", { name: "Daha fazla göster (30)" }));
    expect(within(kolon("Derdest")).getAllByText(/^Müvekkil \d+$/)).toHaveLength(60);
    expect(within(kolon("İstinaf")).getAllByText(/^Müvekkil \d+$/)).toHaveLength(30);
    fireEvent.click(within(kolon("Derdest")).getByRole("button", { name: "Daha fazla göster (10)" }));
    expect(within(kolon("Derdest")).getAllByText(/^Müvekkil \d+$/)).toHaveLength(70);
    expect(screen.getByText("120 dosya")).toBeTruthy();
  });
});

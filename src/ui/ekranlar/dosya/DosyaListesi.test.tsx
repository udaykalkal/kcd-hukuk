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

const filtreAc = () => fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
/** The row's link: the kayıt no is no longer printed on the row, the address carries it. */
const satirDe = (no: string) => document.querySelector(`a[href="#dosyalar?k=${no}"]`) as HTMLElement | null;
const satirlar = () => Array.from(document.querySelectorAll<HTMLAnchorElement>("a.ls-ana")).map((a) => a.getAttribute("href")?.split("=")[1]);
const kartlar = () => Array.from(document.querySelectorAll(".dd-kartlar > *"));
const sekme = (ad: RegExp) => screen.getByRole("tab", { name: ad });

describe("DosyaListesi", () => {
  it("a case row is 'Client – Other side' over court · esas · subject, with the next thing and the kayıt no at the right", () => {
    ac();
    const satir = satirDe("D-0001") as HTMLElement;
    expect(within(satir).getByText("Kurgu – Örnek")).toBeTruthy();
    const alt = satir.querySelector(".ls-a")?.textContent ?? "";
    expect(alt).toContain("Ankara 3. Asliye Hukuk");
    expect(alt).toContain("2026/11 E.");
    expect(alt).toContain("Alacak");
    // no kayıt no on the row (it lives in the record and in search); the sorumlu is the small round picture (initials here), not a pill
    expect(satir.textContent).not.toContain("D-0001");
    expect(satir.querySelector(".kapsul.t-tas")).toBeNull();
    expect(satir.querySelector(".avt")?.getAttribute("title")).toBe("Ayşe Yılmaz");
    // Derdest is the ordinary state: no pill for it
    expect(within(satir).queryByText("Derdest")).toBeNull();
    const oge = within(satir).getByText("25 Kas 10:30");
    expect(oge.className).toContain("kapsul");
    expect(oge.className).toContain("t-deniz");
    // point 9: the state is the capsule alone; no row has a rail
    expect(satir.closest("li")?.className).toContain("ls-serit-yok");
    expect(within(satirDe("D-0002") as HTMLElement).getByText("Karar").className).toContain("t-yaprak");
    expect(satirDe("D-0002")?.closest("li")?.className).toContain("ls-serit-yok");
    // a real link: the browser follows it (jsdom does not navigate), so Back and "open in new tab" work
    expect(satir.getAttribute("href")).toBe("#dosyalar?k=D-0001");
  });

  it("at 15:00 a 10:35 hearing of today reads 'Sonuç bekleniyor' with 'bugün 10:35' under it, in the warn tone", () => {
    const o: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0001", "Kurgu Ltd", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "Örnek AŞ", "23.11.2026 10:35", "Alacak", "KCD"]] };
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><DosyaListesi okuma={o} simdi={new Date("2026-11-23T12:00:00Z")} /></OturumSaglayici>);
    const satir = satirDe("D-0001") as HTMLElement;
    const kapsul = within(satir).getByText(/^Sonuç bekleniyor/);
    expect(kapsul.className).toContain("t-kum");
    expect(kapsul.textContent).toBe("Sonuç bekleniyor");
    expect(satir.querySelector(".ls-a")?.textContent).toMatch(/^Duruşma bugün 10:35/);
    // never shown as an upcoming hearing: one capsule, and it is the waiting one
    expect(satir.querySelectorAll(".kapsul")).toHaveLength(1);
  });

  it("names, courts and parties typed in capitals are shown by the naming rule; the several parties are one short title", () => {
    const o: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0001", "TAŞ KASAP ET VE ET ÜRÜNLERİ TİCARET VE SANAYİ LİMİTED ŞİRKETİ", "Derdest", "", "İSTANBUL 23. İŞ MAHKEMESİ", "2026/11", "1- AYDIN KOCABAŞ 2- HASAN MURAT BEZİRCİ 3- AHMET YILMAZ 4- ALİ VELİ", "", "", "KCD"]] };
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><DosyaListesi okuma={o} simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    const satir = satirDe("D-0001") as HTMLElement;
    expect(within(satir).getByText("Taş Kasap Et ve Et Ürünleri – Kocabaş ve diğ. (4)")).toBeTruthy();
    expect(satir.querySelector(".ls-a")?.textContent).toContain("İstanbul 23. İş");
  });

  it("a hearing of an earlier day also waits for its result, with its date under it", () => {
    const eski: OfisIzgara = { ...okuma, davalar: [DAVA_BASLIK, ["D-0009", "Eski Ltd", "Derdest", "", "", "", "", "10.11.2026 09:00", "", "KCD"]] };
    ac(eski);
    expect(screen.getByText("Sonuç bekleniyor").className).toContain("kapsul");
    expect(document.querySelector(".ls-a")?.textContent).toMatch(/^Duruşma 10 Kas/);
  });

  it("the search box finds a case by kayıt no and by court", () => {
    ac();
    const kutu = screen.getByLabelText("Hızlı filtre");
    fireEvent.change(kutu, { target: { value: "D-0002" } });
    expect(satirDe("D-0001")).toBeNull();
    expect(satirDe("D-0002")).toBeTruthy();
    fireEvent.change(kutu, { target: { value: "izmir" } });
    expect(satirDe("D-0003")).toBeTruthy();
    expect(satirDe("D-0002")).toBeNull();
  });

  it("the filters are not on screen until Filtre is pressed", () => {
    ac();
    expect(screen.queryByRole("dialog", { name: "Filtre" })).toBeNull();
    expect(screen.queryByLabelText("Karar")).toBeNull();
    filtreAc();
    expect(screen.getByRole("dialog", { name: "Filtre" })).toBeTruthy();
    expect(screen.getByLabelText("Karar")).toBeTruthy();
    expect(screen.getByLabelText("Ayşe Yılmaz")).toBeTruthy();
    expect(screen.getByLabelText("KCD")).toBeTruthy();
  });

  it("the panel adds Mahkeme (with its own search) and Sonraki tarih, and a choice applies at once", () => {
    ac();
    filtreAc();
    for (const ad of ["Mahkeme", "Sonraki tarih"]) expect(screen.getByText(ad, { selector: "legend" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mahkeme ara"), { target: { value: "izmir" } });
    expect(screen.queryByLabelText("Ankara 3. Asliye Hukuk")).toBeNull();
    fireEvent.click(screen.getByLabelText("İzmir 1. Asliye Ceza"));
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(satirDe("D-0003")).toBeTruthy();
  });

  it("Sonraki tarih: Yok keeps the files with no hearing or süre ahead", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Yok"));
    expect(screen.getByText("2 dosya")).toBeTruthy();
    expect(satirDe("D-0001")).toBeNull();
  });

  it("Escape and a click outside close the panel and focus returns to the button", () => {
    ac();
    const dugme = screen.getByRole("button", { name: "Filtre" });
    filtreAc();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Filtre" })).toBeNull();
    expect(document.activeElement).toBe(dugme);
    filtreAc();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog", { name: "Filtre" })).toBeNull();
    expect(document.activeElement).toBe(dugme);
    filtreAc();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog", { name: "Filtre" })).toBeNull();
  });

  it("choosing a filter shows its chip and the count, narrows the list; removing the chip widens it again", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Karar"));
    expect(satirDe("D-0001")).toBeNull();
    expect(satirDe("D-0002")).toBeTruthy();
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtre · 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Durum: Karar süzgecini kaldır" }));
    expect(satirDe("D-0001")).toBeTruthy();
    expect(screen.getByText("3 dosya")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /süzgecini kaldır/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Filtre" })).toBeTruthy();
  });

  it("Tümünü temizle appears with two filters and clears both; Temizle in the panel does the same", () => {
    ac();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Derdest"));
    expect(screen.queryByRole("button", { name: "Tümünü temizle" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Ayşe Yılmaz"));
    expect(screen.getByRole("button", { name: "Filtre · 2" })).toBeTruthy();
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
    // 19-F1 (point 9): the views are the first group of Filtre, not five chips before the first row
    expect(screen.queryByRole("button", { name: "Bu hafta duruşmalı" })).toBeNull();
    filtreAc();
    fireEvent.click(screen.getByLabelText("Bu hafta duruşmalı"));
    expect(screen.getByText("1 dosya")).toBeTruthy();
    expect(satirDe("D-0001")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtre · 1" })).toBeTruthy();
    expect(localStorage.getItem("kcd2:dosyalar:gorunum")).toBe("hafta");
    cleanup();
    history.replaceState(null, "", "#dosyalar");
    ac();
    expect(screen.getByRole("button", { name: "Filtre · 1" })).toBeTruthy();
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
    expect(satirDe("D-0003")).toBeTruthy();
    expect((screen.getByLabelText("Hızlı filtre") as HTMLInputElement).value).toBe("izmir");
    expect(screen.getByRole("button", { name: "Filtre · 1" })).toBeTruthy();
  });

  it("/ focuses the search box", () => {
    ac();
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(screen.getByLabelText("Hızlı filtre"));
  });

  it("the sort menu reorders the list", async () => {
    ac();
    const sirali = satirlar;
    expect(sirali()[0]).toBe("D-0001");
    fireEvent.click(screen.getByRole("button", { name: /^Sırala/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Müvekkil adı (A–Z)" }));
    expect(sirali()).toEqual(["D-0002", "D-0001", "D-0003"]);
    expect(location.hash).toContain("sira=muvekkil");
  });

  it("an empty result says what to do and the button brings the list back", () => {
    ac();
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "zzzzz" } });
    expect(screen.getByText("Bu süzgeçlerle dosya yok.")).toBeTruthy();
    expect(screen.queryByText("Önce büro kayıtlarına bağlanın")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeçleri temizle" }));
    expect(satirDe("D-0001")).toBeTruthy();
  });

  it("a long list draws only the rows on screen, in the row list; the count still says all of them", () => {
    const cok: OfisIzgara = {
      ...okuma,
      davalar: [DAVA_BASLIK, ...Array.from({ length: 250 }, (_, i) => [`D-${String(i + 1).padStart(4, "0")}`, `Müvekkil ${i}`, "Derdest", "", "", "", "", "", "", "KCD"])],
    };
    ac(cok);
    expect(screen.getByText("250 dosya")).toBeTruthy();
    expect(satirlar().length).toBeGreaterThan(0);
    expect(satirlar().length).toBeLessThan(100);
    expect(screen.queryByRole("button", { name: /Daha fazla göster/ })).toBeNull();
  });

  it("the card view still comes in pages of 100", () => {
    const cok: OfisIzgara = {
      ...okuma,
      davalar: [DAVA_BASLIK, ...Array.from({ length: 250 }, (_, i) => [`D-${String(i + 1).padStart(4, "0")}`, `Müvekkil ${i}`, "Derdest", "", "", "", "", "", "", "KCD"])],
    };
    ac(cok);
    filtreAc();
    fireEvent.click(screen.getByRole("button", { name: "Kart" }));
    expect(kartlar()).toHaveLength(100);
    fireEvent.click(screen.getByRole("button", { name: "Daha fazla göster (100)" }));
    expect(kartlar()).toHaveLength(200);
    fireEvent.click(screen.getByRole("button", { name: "Daha fazla göster (50)" }));
    expect(kartlar()).toHaveLength(250);
  });

  it("no read at all keeps the connect text", () => {
    ac(null);
    expect(screen.getByText("Önce büro kayıtlarına bağlanın")).toBeTruthy();
  });

  it("Kart shows the same cases as Satır, the choice is stored and there is no Pano", () => {
    ac();
    expect(screen.queryByRole("button", { name: "Pano" })).toBeNull();
    filtreAc();
    fireEvent.click(screen.getByRole("button", { name: "Kart" }));
    expect(localStorage.getItem("kcd2:dosyaGorunum")).toBe("kart");
    for (const no of ["D-0001", "D-0002", "D-0003"]) expect(satirDe(no)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kart" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("tab labels carry their counts, and changing tab clears the filters", () => {
    ac();
    expect(sekme(/Davalar/).textContent).toBe("Davalar 3");
    expect(screen.queryByRole("tab", { name: /Müvekkiller/ })).toBeNull();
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
  });

  it("one line per lawyer from the team list, a name nobody on the team owns is not offered, short name on the chip and the row", async () => {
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
    expect(screen.queryByLabelText("Bilinmez Kişi")).toBeNull();
    expect(screen.queryByText("Diğer")).toBeNull();
    fireEvent.click(secim);
    expect(screen.getByText("Sorumlu: AY")).toBeTruthy();
    expect(screen.getByText("2 dosya")).toBeTruthy();
    // the row carries no initials pill any more: the chip says whose they are, the list holds only theirs
    expect(satirDe("D-0001")).toBeTruthy();
    expect(satirDe("D-0003")).toBeNull();
  });
});

describe("19-SA-02: Eski kayıtlar", () => {
  const kapali: OfisIzgara = { ...okuma, davalar: [...okuma.davalar, ["D-0004", "Kapalı Ltd", "Kapandı", "Ayşe Yılmaz", "", "2020/1", "", "", "", ""]] };

  it("closed files are not listed until 'Kapanmış dosyaları göster' is ticked; nothing is hidden by a search", () => {
    ac(kapali);
    expect(satirDe("D-0004")).toBeNull();
    expect(satirDe("D-0001")).toBeTruthy();
    filtreAc();
    expect(screen.getByText("Eski kayıtlar")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Kapanmış dosyaları göster"));
    expect(satirDe("D-0004")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Renklerin anlamı" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Kapanmış dosyaları göster"));
    expect(satirDe("D-0004")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Hızlı filtre" }), { target: { value: "Kapalı" } });
    expect(satirDe("D-0004")).toBeTruthy();
  });

  it("a list with no closed file offers no such group", () => {
    ac();
    filtreAc();
    expect(screen.queryByText("Eski kayıtlar")).toBeNull();
  });
});

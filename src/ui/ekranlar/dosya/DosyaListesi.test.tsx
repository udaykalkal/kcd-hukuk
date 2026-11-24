// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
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
  location.hash = "";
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

const sekme = (ad: RegExp) => screen.getByRole("tab", { name: ad });

describe("DosyaListesi", () => {
  it("a case row shows client, court, esas and a status pill carrying its tone", () => {
    ac();
    const satir = screen.getByText("D-0001").closest("button") as HTMLElement;
    expect(within(satir).getByText("Kurgu Ltd — Alacak")).toBeTruthy();
    expect(within(satir).getByText("Ankara 3. Asliye Hukuk")).toBeTruthy();
    expect(within(satir).getByText("2026/11")).toBeTruthy();
    expect(within(satir).getByText("Derdest").className).toContain("dl2-t-gok");
    expect(within(screen.getByText("D-0002").closest("button") as HTMLElement).getByText("Karar").className).toContain("dl2-t-yaprak");
    fireEvent.click(satir);
    expect(location.hash).toBe("#dosyalar?k=D-0001");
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

  it("ticking a status narrows the list and Temizle restores it", () => {
    ac();
    const temizle = screen.getByRole("button", { name: "Temizle" }) as HTMLButtonElement;
    expect(temizle.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Karar"));
    expect(screen.queryByText("D-0001")).toBeNull();
    expect(screen.getByText("D-0002")).toBeTruthy();
    expect(screen.getByText("1 dosya")).toBeTruthy();
    fireEvent.click(temizle);
    expect(screen.getByText("D-0001")).toBeTruthy();
    expect(screen.getByText("3 dosya")).toBeTruthy();
  });

  it("a filter that matches nothing says so, not the connect text", () => {
    ac();
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "zzzzz" } });
    expect(screen.getByText("Bu süzgeçle eşleşen kayıt yok")).toBeTruthy();
    expect(screen.queryByText("Önce tablolara bağlanın")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeci temizle" }));
    expect(screen.getByText("D-0001")).toBeTruthy();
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
    fireEvent.click(ad.closest("button") as HTMLElement);
    expect(location.hash).toBe("#dosyalar?m=M-0289");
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

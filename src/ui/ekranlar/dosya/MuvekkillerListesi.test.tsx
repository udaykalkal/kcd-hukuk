// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { MuvekkillerListesi } from "./MuvekkillerListesi";

const DAVA_BASLIK = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "SORUMLU AVUKAT", "MAHKEME", "ESAS NO", "KARŞI TARAF", "DURUŞMA TARİHİ", "DAVA KONUSU", "BÜRO"];
const MV_BASLIK = ["KCD NO", "AD / UNVAN", "DURUM", "DERDEST DOSYA", "TOPLAM DOSYA", "TÜR", "TELEFON", "SORUMLU AVUKAT"];

const okuma: OfisIzgara = {
  davalar: [
    DAVA_BASLIK,
    ["D-0001", "Zeki Ltd", "M-0003", "Derdest", "Ayşe Yılmaz", "Ankara 3. Asliye Hukuk", "2026/11", "Örnek AŞ", "03.12.2026 10:30", "Alacak", "KCD"],
    ["D-0002", "Zeki Ltd", "M-0003", "Derdest", "Ayşe Yılmaz", "", "", "", "", "", "KCD"],
    ["D-0003", "Zeki Ltd", "M-0003", "Karar", "Ayşe Yılmaz", "", "", "", "", "", "KCD"],
  ],
  icra: [["KCD NO", "MÜVEKKİL"]],
  sorusturma: [["KCD NO", "MÜVEKKİL"]],
  arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
  muvekkiller: [
    MV_BASLIK,
    ["M-0001", "ÜMİT GÜMÜŞ", "Aktif", "0", "0", "Gerçek kişi", "0555 000 00 01", ""],
    ["M-0002", "Gürsel Aydın", "Aktif", "0", "0", "Gerçek kişi", "0555 000 00 02", ""],
    ["M-0003", "Zeki Ltd", "Aktif", "2", "3", "Tüzel kişi", "0555 000 00 03", ""],
    ["M-0004", "Ahmet Can", "Aktif", "0", "0", "Gerçek kişi", "0555 000 00 04", ""],
  ],
  durusmalar: [["KCD NO"]],
};

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "#muvekkiller");
});
afterEach(cleanup);

function ac(o: OfisIzgara | null = okuma) {
  const t = sahteOturum();
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <MuvekkillerListesi okuma={o} simdi={new Date("2026-11-24T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

const satirDe = (no: string) => (document.querySelector(`a[href="#dosyalar?m=${no}"]`)?.closest("tr") ?? null) as HTMLElement | null;
const adlar = () => Array.from(document.querySelectorAll("a.tablo-baglanti")).map((a) => a.textContent);

describe("MuvekkillerListesi", () => {
  it("a row is the name with an initials mark in the client's tint, a Kişi / Şirket pill, the running-file count and the next date; the kayıt no is not on the row, the link carries it", () => {
    ac();
    const satir = satirDe("M-0003") as HTMLElement;
    expect(satir.querySelector("a")?.getAttribute("href")).toBe("#dosyalar?m=M-0003");
    expect(within(satir).getByText("Zeki Ltd.")).toBeTruthy();
    expect(satir.querySelector(".bas-harfler")?.textContent).toBe("ZL");
    expect(within(satir).getAllByText("Şirket").length).toBeGreaterThan(0);
    expect(within(satirDe("M-0002") as HTMLElement).getAllByText("Kişi").length).toBeGreaterThan(0);
    expect(satir.querySelector(".sayi-rozeti")?.textContent).toBe("2");
    // the next thing of the client's files: date and hour, and its kind under it; no address fragment under the name
    expect(within(satir).getAllByText("3 Ara 10:30").length).toBeGreaterThan(0);
    expect(within(satir).getAllByText("Duruşma").length).toBeGreaterThan(0);
    expect(satir.querySelector(".iki-satir-alt")).toBeNull();
    expect(satir.textContent).not.toContain("M-0003");
    expect(satirDe("M-0001")).toBeTruthy();
  });

  it("names are in Turkish order (Ü after U, Ğ after G) and a name typed in capitals shows in title case", () => {
    ac();
    expect(adlar()).toEqual(["Ahmet Can", "Gürsel Aydın", "Ümit Gümüş", "Zeki Ltd."]);
    expect(screen.getByText("4 müvekkil")).toBeTruthy();
  });

  it("the sort menu names the order that is applied, ticks it, and 'Kayıt no' reorders", async () => {
    ac();
    const dugme = screen.getByRole("button", { name: /^Sırala/ });
    expect(dugme.textContent).toContain("Ad (A–Z)");
    fireEvent.click(dugme);
    expect(within(await screen.findByRole("menu", { name: "Sırala" })).getByRole("menuitemradio", { name: "Ad (A–Z)" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Kayıt no" }));
    expect(adlar()).toEqual(["Ümit Gümüş", "Gürsel Aydın", "Zeki Ltd.", "Ahmet Can"]);
    expect(location.hash).toBe("#muvekkiller?sira=kayit");
  });

  it("the search finds a client by its number and the address carries it", () => {
    ac();
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "M-0003" } });
    expect(screen.getByText("1 müvekkil")).toBeTruthy();
    expect(location.hash).toBe("#muvekkiller?ara=M-0003");
  });

  it("an empty result offers to clear the filters; no read at all asks to connect", () => {
    ac();
    fireEvent.change(screen.getByLabelText("Hızlı filtre"), { target: { value: "zzzz" } });
    expect(screen.getByText("Bu süzgeçlerle müvekkil yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Süzgeçleri temizle" }));
    expect(screen.getByText("4 müvekkil")).toBeTruthy();
    cleanup();
    ac(null);
    expect(screen.getByText("Önce büro kayıtlarına bağlanın")).toBeTruthy();
  });
});

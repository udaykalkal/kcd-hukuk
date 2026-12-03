// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { dosyaMesajiEkle, dosyaYeniKonusma, mesajEkle, sohbetDeposu, sohbetOzetleri } from "../belge/sohbetDurum";
import { SonKonusmalar } from "./SonKonusmalar";

beforeEach(() => { sohbetDeposu.temizle(); localStorage.clear(); });
afterEach(cleanup);
const T = new Date("2026-12-03T10:00:00").getTime();
const SIMDI = new Date("2026-12-03T12:00:00");

function kur() {
  const t = sahteOturum();
  return render(<OturumSaglayici oturum={t.oturum}><SonKonusmalar simdi={SIMDI} /></OturumSaglayici>);
}
function hazirla(soru: string[]) {
  soru.forEach((s, i) => { if (i > 0) dosyaYeniKonusma(""); mesajEkle("ben", s, T + i * 1000); mesajEkle("model", `Cevap ${i}`, T + i * 1000 + 1); });
}

describe("2.22.2 item 5: removing old chats from Son konuşmalar", () => {
  it("each row has a ⋯ menu with Aç, Yeniden adlandır and Sil; Sil asks first, and 'Vazgeç' keeps the conversation", () => {
    hazirla(["Kira artışı nedir", "Hava nasıl"]);
    kur();
    const bolum = screen.getByRole("region", { name: "Son konuşmalar" });
    fireEvent.click(within(bolum).getAllByRole("button", { name: /işlemleri/ })[0] as HTMLElement);
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Aç", "Yeniden adlandır", "Sil"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sil" }));
    const pencere = screen.getByRole("dialog");
    expect(within(pencere).getByText("Bu konuşma silinsin mi? Geri alınamaz.")).toBeTruthy();
    fireEvent.click(within(pencere).getByRole("button", { name: "Vazgeç" }));
    expect(sohbetOzetleri()).toHaveLength(2);
  });

  it("confirming removes that conversation only, from the list and from this device's store", async () => {
    hazirla(["Kira artışı nedir", "Hava nasıl"]);
    kur();
    const bolum = screen.getByRole("region", { name: "Son konuşmalar" });
    // newest first: "Hava nasıl" is the first row
    fireEvent.click(within(bolum).getAllByRole("button", { name: /işlemleri/ })[0] as HTMLElement);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sil" }));
    await act(async () => { fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sil" })); });
    expect(sohbetOzetleri().map((s) => s.ilkSoru)).toEqual(["Kira artışı nedir"]);
    expect(screen.queryByText("Hava nasıl")).toBeNull();
    expect(screen.getByText("Kira artışı nedir")).toBeTruthy();
  });

  it("'Tümünü sil' at the end of the list asks, then empties it; nothing is drawn afterwards", async () => {
    hazirla(["Bir", "İki", "Üç"]);
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "Dosyalı soru", at: T + 9000 });
    kur();
    fireEvent.click(screen.getByRole("button", { name: "Tümünü sil" }));
    const pencere = screen.getByRole("dialog");
    expect(within(pencere).getByText(/Tüm konuşmalar silinsin mi\? Geri alınamaz\./)).toBeTruthy();
    await act(async () => { fireEvent.click(within(pencere).getByRole("button", { name: "Tümünü sil" })); });
    expect(sohbetOzetleri()).toEqual([]);
    expect(screen.queryByRole("region", { name: "Son konuşmalar" })).toBeNull();
  });

  it("'Tümü' shows only above ten conversations", () => {
    hazirla(Array.from({ length: 10 }, (_, i) => `Soru ${i}`));
    const a = kur();
    expect(screen.queryByRole("button", { name: "Tümü" })).toBeNull();
    a.unmount();
    sohbetDeposu.temizle();
    hazirla(Array.from({ length: 11 }, (_, i) => `Soru ${i}`));
    kur();
    expect(screen.getByRole("button", { name: "Tümü" })).toBeTruthy();
  });

  it("the row's kind is told by a tile: a free question purple, a file blue, a web search pink; the file name or 'Dosyasız' is the meta line", () => {
    mesajEkle("ben", "Serbest soru", T);
    dosyaYeniKonusma("");
    mesajEkle("ben", "Hava", T + 1);
    mesajEkle("model", "Yanıt", T + 2, { okunan: [], acilabilir: false, baslik: "Hava", web: { arandi: true, kaynaklar: [] } } as never);
    dosyaMesajiEkle("D-0001", { kim: "ben", metin: "Dosya sorusu", at: T + 3 });
    kur();
    const satir = (ad: RegExp) => screen.getByText(ad).closest("li") as HTMLElement;
    expect(satir(/Serbest soru/).querySelector(".tn-purple")).toBeTruthy();
    expect(satir(/Serbest soru/).textContent).toContain("Dosyasız");
    expect(satir(/^Hava$/).querySelector(".tn-pink")).toBeTruthy();
    expect(satir(/^Hava$/).textContent).toContain("web'de arandı");
    expect(satir(/Dosya sorusu/).querySelector(".tn-blue")).toBeTruthy();
  });

  it("'Yeniden adlandır' changes the title the list shows", async () => {
    hazirla(["Hava nasıl"]);
    kur();
    fireEvent.click(screen.getByRole("button", { name: /işlemleri/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Yeniden adlandır" }));
    const pencere = screen.getByRole("dialog");
    fireEvent.change(within(pencere).getByRole("textbox", { name: "Konuşmanın adı" }), { target: { value: "İstanbul havası" } });
    await act(async () => { fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" })); });
    expect(screen.getByText("İstanbul havası")).toBeTruthy();
    expect(screen.queryByText("Hava nasıl")).toBeNull();
  });
});

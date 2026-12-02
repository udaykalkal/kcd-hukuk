// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HesapBaglami } from "../../../alan/dosya/sorguHesapBaglami";
import { HesapBaglamiSeridi, HesapGeriBaglantisi } from "./HesapBaglamiSeridi";

afterEach(cleanup);

const alanlar = [
  { ad: "masraf", etiket: "İcra masrafları", tur: "para" },
  { ad: "mahkeme", etiket: "Mahkeme", tur: "secim", secenekler: [{ deger: "asliye", etiket: "Asliye hukuk mahkemesi" }] },
  { ad: "tebligat", etiket: "Tebliğ tarihi", tur: "tarih" },
  { ad: "odemeler", etiket: "Ara ödemeler", tur: "liste" },
];
const satir = (kayitNo: string, tarih: string, tutar: number | null, evre?: string) => ({ kayitNo, tarih, aciklama: "Gider", tutar: tutar as never, ...(evre ? { evre } : {}) });
const baglam: HesapBaglami = {
  dosya: { no: "İ-0007", ad: "Kurgu" },
  ipuclari: [{ alan: "masraf", metin: "Müvekkil davacı: tutar kararda yazar." }],
  oneriler: [
    { alan: "masraf", deger: "", kaynak: "Dosya İ-0007 · Masraf defteri", tur: "liste", satirlar: [satir("M-1", "2026-10-01", 120_000), satir("M-2", "2026-10-05", 30_050)] },
    { alan: "mahkeme", deger: "asliye", kaynak: "Dosya İ-0007 · Mahkeme: Asliye Hukuk", tur: "kural" },
    { alan: "tebligat", deger: "", kaynak: "Dosya İ-0007 · Tebligat kayıtları", tur: "liste", satirlar: [satir("T-1", "2026-10-02", null), satir("T-2", "2026-10-09", null)] },
    { alan: "odemeler", deger: "", kaynak: "Dosya İ-0007 · Borçlu ödemeleri", tur: "liste", satirlar: [satir("O-1", "2026-10-20", 500_000, "sonra")] },
  ],
};

function ac(uygula = vi.fn(), satirEkle = vi.fn()) {
  render(<HesapBaglamiSeridi baglam={baglam} alanlar={alanlar} listeler={[{ ad: "odemeler", sutunlar: [{ ad: "tarih" }, { ad: "tutar" }, { ad: "evre" }] }]} uygula={uygula} satirEkle={satirEkle} />);
  return { uygula, satirEkle };
}

describe("20-UB-01: the context strip", () => {
  it("is ONE quiet line; nothing of the offer is on screen until it is asked for, and nothing is typed in by itself", () => {
    const { uygula, satirEkle } = ac();
    expect(screen.getByRole("button", { name: "Dosyadan 4 bilgi daha · Göster" })).toBeTruthy();
    expect(screen.getByText("Müvekkil davacı: tutar kararda yazar.")).toBeTruthy();
    expect(screen.queryByText(/Masraf defteri/)).toBeNull();
    expect(uygula).not.toHaveBeenCalled();
    expect(satirEkle).not.toHaveBeenCalled();
  });

  it("opened, it shows each offer with its source; ticked expense rows give a sum that is written only on a press", () => {
    const { uygula } = ac();
    fireEvent.click(screen.getByRole("button", { name: /Dosyadan 4 bilgi daha/ }));
    expect(screen.getByText("Dosya İ-0007 · Masraf defteri")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /01\.10\.2026 · Gider · 1\.200,00 TL/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /05\.10\.2026 · Gider · 300,50 TL/ }));
    expect(screen.getByText(/2 kayıt · toplam 1\.500,50 TL/)).toBeTruthy();
    expect(uygula).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "İcra masrafları alanına yaz" }));
    expect(uygula).toHaveBeenCalledWith("masraf", "1.500,50", "Dosya İ-0007 · Masraf defteri · 2 kayıt");
  });

  it("a rule's answer is offered with its source and written on a press; a tebligat row gives one day", () => {
    const { uygula } = ac();
    fireEvent.click(screen.getByRole("button", { name: /Dosyadan 4 bilgi daha/ }));
    expect(screen.getByText("Asliye hukuk mahkemesi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mahkeme alanına yaz" }));
    expect(uygula).toHaveBeenCalledWith("mahkeme", "asliye", "Dosya İ-0007 · Mahkeme: Asliye Hukuk");
    fireEvent.click(screen.getByRole("checkbox", { name: /09\.10\.2026 · Gider/ }));
    fireEvent.click(screen.getByRole("button", { name: "Bu tarihi kullan" }));
    expect(uygula).toHaveBeenCalledWith("tebligat", "2026-10-09", "Dosya İ-0007 · Tebligat kayıtları · 09.10.2026");
  });

  it("debtor payments are added to a list as rows, cell by cell", () => {
    const { satirEkle } = ac();
    fireEvent.click(screen.getByRole("button", { name: /Dosyadan 4 bilgi daha/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /20\.10\.2026 · Gider · 5\.000,00 TL/ }));
    fireEvent.click(screen.getByRole("button", { name: "Kayıtları forma ekle" }));
    expect(satirEkle).toHaveBeenCalledWith("odemeler", [["2026-10-20", "5.000,00", "sonra"]]);
  });

  it("draws nothing without a file, or when the file offers nothing for this calculator", () => {
    const { container } = render(<HesapBaglamiSeridi baglam={{ dosya: null, oneriler: [], ipuclari: [] }} alanlar={alanlar} uygula={vi.fn()} />);
    expect(container.textContent).toBe("");
    cleanup();
    const bos = render(<HesapBaglamiSeridi baglam={{ dosya: { no: "İ-0007", ad: "x" }, oneriler: [], ipuclari: [] }} alanlar={alanlar} uygula={vi.fn()} />);
    expect(bos.container.textContent).toBe("");
  });

  it("the way back is ONE link: '‹ İ-0007' from a file, '← Hesaplamalar' otherwise", () => {
    const geri = vi.fn();
    render(<HesapGeriBaglantisi dosyaNo="İ-0007" onGeri={geri} />);
    expect(screen.getByRole("link", { name: /İ-0007/ }).getAttribute("href")).toBe("#dosyalar?k=%C4%B0-0007");
    expect(screen.queryByRole("button", { name: "← Hesaplamalar" })).toBeNull();
    cleanup();
    render(<HesapGeriBaglantisi dosyaNo="" onGeri={geri} />);
    fireEvent.click(screen.getByRole("button", { name: "← Hesaplamalar" }));
    expect(geri).toHaveBeenCalled();
  });
});

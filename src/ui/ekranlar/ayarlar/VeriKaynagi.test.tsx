// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { red } from "../../../cekirdek/yanit";
import type { TabloKaynagi } from "../../../oturum/kaynakSecimi";
import { kur } from "../../../oturum/sahteKur";
import { SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { tabloKaynagiSahte } from "../../../oturum/sahteTabloKaynagi";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { TabloKopyasiPaneli, VeriKaynagiPaneli } from "./VeriKaynagi";

afterEach(cleanup);

/** The fake source choice; `sec` and `kopyala` are watched with the small recorder of the fake. */
function kaynakKur(secili: "tablo" | "veritabani" = "tablo") {
  const f = tabloKaynagiSahte(secili);
  const sec = { toHaveBeenCalledWith: (k: string) => expect(f.secildi.at(-1)).toBe(k), notCalled: () => expect(f.secildi).toEqual([]) };
  const kopyala = { calls: f.kopyalandi, mockResolvedValueOnce: (s: ReturnType<typeof red>) => f.sonrakiKopya(s) };
  return { k: f.kaynak, db: f.veritabani, sec, kopyala, f };
}

const ac = async (k: TabloKaynagi | null, yonetici = true, kartlar = <><ListeKarti etiket="Yönetim araçları"><TabloKopyasiPaneli /></ListeKarti><VeriKaynagiPaneli yenile={() => undefined} /></>) => {
  const kurulum = await kur({}, undefined, { yonetici, ...(k ? { tabloKaynagi: k } : {}) });
  render(<OturumSaglayici oturum={kurulum.o}>{kartlar}</OturumSaglayici>);
  return kurulum;
};

describe("Veri kaynağı and Tabloları veritabanına kopyala: who sees them", () => {
  it("a yönetici on a relay page sees both cards", async () => {
    await ac(kaynakKur().k);
    await screen.findByRole("region", { name: "Veri kaynağı" });
    expect(screen.getByRole("button", { name: /Tabloları veritabanına kopyala/ })).toBeTruthy();
  });

  it("a person who is not a yönetici sees neither, and a page without a relay sees neither", async () => {
    await ac(kaynakKur().k, false);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("region", { name: "Veri kaynağı" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Tabloları veritabanına kopyala/ })).toBeNull();
    cleanup();
    await ac(null);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("region", { name: "Veri kaynağı" })).toBeNull();
  });
});

describe("Veri kaynağı", () => {
  it("shows the source in use; nothing changes until the change is confirmed in plain words", async () => {
    const { k, sec } = kaynakKur();
    let yenildi = 0;
    const yenile = () => void yenildi++;
    await ac(k, true, <VeriKaynagiPaneli yenile={yenile} />);
    const kart = await screen.findByRole("region", { name: "Veri kaynağı" });
    expect(within(kart).getByText("Şu an: Tablolar (Google Sheets)")).toBeTruthy();
    expect((within(kart).getByRole("button", { name: "Değiştir" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(kart).getByRole("radio", { name: /Veritabanı \(deneme\)/ }));
    fireEvent.click(within(kart).getByRole("button", { name: "Değiştir" }));
    const onay = within(kart).getByRole("group", { name: "Veri kaynağını değiştir" });
    expect(onay.textContent).toContain("Hiçbir şey kopyalanmaz ve hiçbir şey silinmez");
    expect(onay.textContent).toContain("Sayfa yeniden yüklenecek");
    sec.notCalled();
    fireEvent.click(within(onay).getByRole("button", { name: "Vazgeç" }));
    expect(within(kart).queryByRole("group", { name: "Veri kaynağını değiştir" })).toBeNull();
    sec.notCalled();
    // "Vazgeç" puts the choice back to the source in use
    expect((within(kart).getByRole("button", { name: "Değiştir" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(kart).getByRole("radio", { name: /Veritabanı \(deneme\)/ }));
    fireEvent.click(within(kart).getByRole("button", { name: "Değiştir" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Veri kaynağını değiştir" })).getByRole("button", { name: "Evet, değiştir" }));
    sec.toHaveBeenCalledWith("veritabani");
    expect(yenildi).toBe(1);
  });

  it("from the database back to the tables is the same two steps", async () => {
    const { k, sec } = kaynakKur("veritabani");
    await ac(k, true, <VeriKaynagiPaneli yenile={() => undefined} />);
    const kart = await screen.findByRole("region", { name: "Veri kaynağı" });
    expect(within(kart).getByText("Şu an: Veritabanı (deneme)")).toBeTruthy();
    fireEvent.click(within(kart).getByRole("radio", { name: /Tablolar \(Google Sheets\)/ }));
    fireEvent.click(within(kart).getByRole("button", { name: "Değiştir" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Veri kaynağını değiştir" })).getByRole("button", { name: "Evet, değiştir" }));
    sec.toHaveBeenCalledWith("tablo");
  });
});

describe("Tabloları veritabanına kopyala", () => {
  const ackopya = async (k: TabloKaynagi) => {
    await ac(k, true, <ListeKarti etiket="Yönetim araçları"><TabloKopyasiPaneli /></ListeKarti>);
    fireEvent.click(await screen.findByRole("button", { name: /Tabloları veritabanına kopyala/ }));
    return screen.findByRole("dialog", { name: "Tabloları veritabanına kopyala" });
  };

  it("lists each bound workbook with its tabs and rows, and copies one with a count of what went in", async () => {
    const { k, kopyala } = kaynakKur();
    const pencere = await ackopya(k);
    const tablo = within(pencere).getByRole("table", { name: "Tablo dosyaları" });
    expect(within(tablo).getAllByRole("row").length).toBeGreaterThan(5); // the heading row, six workbooks, the connection file
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını kopyala" }));
    await waitFor(() => expect(kopyala.calls).toEqual([SAHTE_DOSYA.dosya]));
    await within(pencere).findByText("2 sekme kopyalandı: DAVALAR 3 satır · İCRA 2 satır");
  });

  it("a copy that fails says why in plain words", async () => {
    const { k, kopyala } = kaynakKur();
    kopyala.mockResolvedValueOnce(red("kopya_okunamadi"));
    const pencere = await ackopya(k);
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını kopyala" }));
    await within(pencere).findByText(/Tablo Google'dan okunamadı/);
  });

  it("while the database is the source, a copy first asks before it writes over the database's own changes", async () => {
    const { k, kopyala } = kaynakKur("veritabani");
    const pencere = await ackopya(k);
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını kopyala" }));
    const onay = within(pencere).getByRole("group", { name: "Üzerine yazmayı onayla" });
    expect(kopyala.calls).toEqual([]);
    fireEvent.click(within(onay).getByRole("button", { name: "Vazgeç" }));
    expect(kopyala.calls).toEqual([]);
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını kopyala" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Üzerine yazmayı onayla" })).getByRole("button", { name: "Evet, üzerine yaz" }));
    await waitFor(() => expect(kopyala.calls).toHaveLength(1));
  });

  it("Karşılaştır reads both sides: the same cells say so, a different cell is named", async () => {
    const { k, db } = kaynakKur();
    const pencere = await ackopya(k);
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını karşılaştır" }));
    await within(pencere).findByText(/^Hepsi aynı \(\d[\d.]* dolu hücre karşılaştırıldı\)\.$/);
    db.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, 2, "Elle değişti");
    fireEvent.click(within(pencere).getByRole("button", { name: "dosya dosyasını karşılaştır" }));
    await within(pencere).findByText(/Fark var\. İlk fark: “DAVALAR” B2 — tablolarda “.*”, veritabanında “Elle değişti”\./);
  });

  it("closes with its close button and leaves the page as it was", async () => {
    const { k } = kaynakKur();
    const pencere = await ackopya(k);
    fireEvent.click(within(pencere).getByRole("button", { name: "Pencereyi kapat" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Tabloları veritabanına kopyala" })).toBeNull());
    expect(screen.getByRole("button", { name: /Tabloları veritabanına kopyala/ })).toBeTruthy();
  });
});

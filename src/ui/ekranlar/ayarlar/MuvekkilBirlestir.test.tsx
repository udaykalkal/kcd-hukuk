// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { MuvekkilSayfa } from "../dosya/Muvekkil";
import { BirlestirPenceresi } from "./BirlestirPenceresi";
import { MuvekkilBirlestirKarti } from "./MuvekkilBirlestir";

const MUV = SAHTE_DOSYA.muvekkil ?? "";
const DOSYA = SAHTE_DOSYA.dosya ?? "";
const GELIR = SAHTE_DOSYA.gelir ?? "";
const SIMDI = new Date("2026-11-23T07:00:00Z");

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  history.replaceState(null, "", "#ayarlar?g=yonetim");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** M-0001 "Kurgu Ltd" (1 live dosya of its own) and M-0002 "Kurgu Ltd. Şti." (3 dosyalar, 2 tahsilat rows): the same client twice. */
async function hazir(yonetici: boolean): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 1, 15, "NOTLAR");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 1, "M-0002");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 2, "Kurgu Ltd. Şti.");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 3, "Aktif");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 2, 12, "0555 111 11 11");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 12, "0212 000 00 00");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 13, "sirket@example.test");
  for (let i = 0; i < 3; i++) {
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 1, `D-010${i}`);
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 2, "Kurgu Ltd. Şti.");
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 3, "M-0002");
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 4, "Derdest");
  }
  for (let i = 0; i < 2; i++) {
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 1, `T-000${i + 1}`);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 4, "Kurgu Ltd. Şti.");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 5, "M-0002");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 8, "10,00");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 19, "Tahsil edildi");
  }
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const kart = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><ListeKarti etiket="Yönetim araçları"><MuvekkilBirlestirKarti /></ListeKarti></OturumSaglayici>);
const pencere = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><BirlestirPenceresi bekle={async (ms) => t.ileri(ms)} onKapat={() => undefined} /></OturumSaglayici>);
const davaNolari = (t: SahteOturum) => t.sheets.hucreler(DOSYA, "DAVALAR").slice(1).map((r) => r[2] ?? "");
const muv = (t: SahteOturum) => t.sheets.hucreler(MUV, "MÜVEKKİLLER");
async function paraAc(t: SahteOturum) {
  pencere(t);
  fireEvent.click(await screen.findByRole("button", { name: /M-0001 ve M-0002 çiftini aç/ }));
  await screen.findByText("Hangisi kalsın?");
}

describe("Müvekkil birleştir: the card", () => {
  it("a person who is not a yönetici sees no card", async () => {
    const t = await hazir(false);
    kart(t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /Müvekkil birleştir/ })).toBeNull();
  });

  it("a yönetici sees the card with the number of possible pairs; Aç lists them with the reason", async () => {
    const t = await hazir(true);
    kart(t);
    const k = await screen.findByRole("button", { name: /Müvekkil birleştir/ });
    expect(within(k).getByText("1 olası çift")).toBeTruthy();
    fireEvent.click(k);
    const pencere = await screen.findByRole("dialog", { name: "Müvekkil birleştir" });
    const tablo = within(pencere).getByRole("table", { name: "Olası çiftler" });
    expect(within(tablo).getByText("Kurgu Ltd")).toBeTruthy();
    expect(within(tablo).getByText("Kurgu Ltd. Şti.")).toBeTruthy();
    expect(within(pencere).getByText("aynı ad")).toBeTruthy();
    // searchable
    fireEvent.change(within(pencere).getByRole("searchbox", { name: "Olası çiftler: ara" }), { target: { value: "yok böyle" } });
    expect(within(pencere).getByText("Aramaya uyan kayıt yok.")).toBeTruthy();
  });
});

describe("Müvekkil birleştir: one pair", () => {
  it("shows both records side by side, keeps the one with more records by default and says what will move, in numbers that are the merge's", async () => {
    const t = await hazir(true);
    await paraAc(t);
    // M-0002 has 3 dosyalar + 2 tahsilat (5 records), M-0001 has 1: M-0002 stays
    expect((screen.getByRole("radio", { name: /M-0002 · Kurgu Ltd\. Şti\./ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("region", { name: "M-0001 Kurgu Ltd" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "M-0002 Kurgu Ltd. Şti." })).toBeTruthy();
    expect(screen.getByText("M-0001'in 1 dosyası M-0002'ye taşınacak; M-0001 silinmez, 'Birleştirildi' olarak kalır.")).toBeTruthy();
    // choosing the other one to stay changes the sentence
    fireEvent.click(screen.getByRole("radio", { name: /M-0001 · Kurgu Ltd \(/ }));
    expect(screen.getByText("M-0002'nin 3 dosyası, 2 tahsilatı M-0001'e taşınacak; M-0002 silinmez, 'Birleştirildi' olarak kalır.")).toBeTruthy();
    // both phones are filled and differ: a choice per field
    expect(screen.getByRole("group", { name: "Telefon" })).toBeTruthy();
  });

  it("Birleştir asks once; nothing is written before 'Evet, birleştir'; then the rows, the status and a way back", async () => {
    const t = await hazir(true);
    await paraAc(t);
    fireEvent.click(screen.getByRole("radio", { name: /M-0001 · Kurgu Ltd \(/ }));
    const once = davaNolari(t).filter((x) => x === "M-0002").length;
    fireEvent.click(screen.getByRole("button", { name: "Birleştir" }));
    expect(screen.getByRole("group", { name: "Birleştirmeyi onayla" })).toBeTruthy();
    expect(davaNolari(t).filter((x) => x === "M-0002").length).toBe(once);
    fireEvent.click(screen.getByRole("button", { name: "Evet, birleştir" }));
    await waitFor(() => expect(screen.getByText(/Birleştirildi: M-0002 → M-0001/)).toBeTruthy());
    expect(davaNolari(t).filter((x) => x === "M-0002")).toEqual([]);
    const bas = muv(t)[0] ?? [];
    expect(muv(t)[2]?.[bas.indexOf("DURUM")]).toBe("Birleştirildi");
    expect(muv(t)).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Birleştirmeyi geri al" }));
    await waitFor(() => expect(screen.getByText(/iki kayıt da eski haline döndü/)).toBeTruthy());
    expect(davaNolari(t).filter((x) => x === "M-0002")).toHaveLength(3);
    expect(muv(t)[2]?.[bas.indexOf("DURUM")]).toBe("Aktif");
  });

  it("'Aynı kişi değil' takes the pair out of the list at once even when the sheet cannot be read again afterwards", async () => {
    const t = await hazir(true);
    await paraAc(t);
    t.istek.sifirla();
    t.hava.yazdiktanSonraOku = 1;
    fireEvent.click(screen.getByRole("button", { name: "Aynı kişi değil" }));
    await waitFor(() => expect(screen.getByText("Birleştirilecek olası çift yok.")).toBeTruthy());
    cleanup();
    kart(t);
    expect(await screen.findByText("0 olası çift")).toBeTruthy();
  });

  it("'Aynı kişi değil' remembers the pair as dismissed: it is gone from the list and the card, and nothing is merged or deleted", async () => {
    const t = await hazir(true);
    await paraAc(t);
    fireEvent.click(screen.getByRole("button", { name: "Aynı kişi değil" }));
    await waitFor(() => expect(screen.getByText("Birleştirilecek olası çift yok.")).toBeTruthy());
    expect(davaNolari(t).filter((x) => x === "M-0002")).toHaveLength(3);
    const ayar = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").flat().map(String);
    expect(ayar).toContain("birlesmeyenCiftler");
    expect(ayar.some((x) => x.includes("M-0001|M-0002"))).toBe(true);
    cleanup();
    kart(t);
    expect(await screen.findByText("0 olası çift")).toBeTruthy();
  });
});

describe("Müvekkil page: Başka bir kayıtla birleştir…", () => {
  const okuma: OfisIzgara = {
    davalar: [["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM"], ["D-0001", "Kurgu Ltd", "M-0001", "Derdest"]],
    icra: [["KCD NO", "MÜVEKKİL"]], sorusturma: [["KCD NO", "MÜVEKKİL"]], arabuluculuk: [["KCD NO", "MÜVEKKİL"]],
    muvekkiller: [["KCD NO", "AD / UNVAN", "DURUM", "TÜR"], ["M-0001", "Kurgu Ltd", "Aktif", "Tüzel kişi"], ["M-0002", "Kurgu Ltd. Şti.", "Aktif", "Tüzel kişi"]],
    durusmalar: [["KCD NO", "TARİH", "SAAT", "MAHKEME", "DOSYA NO", "DOSYA KCD NO"]],
  };
  const sayfa = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><MuvekkilSayfa no="M-0001" okuma={okuma} simdi={SIMDI} /></OturumSaglayici>);

  it("a person who is not a yönetici does not see the action", async () => {
    const t = await hazir(false);
    sayfa(t);
    fireEvent.click(screen.getByRole("button", { name: "Diğer işlemler" }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("menuitem", { name: /birleştir/ })).toBeNull();
  });

  it("a yönetici picks the second record by name and gets the same window with both records", async () => {
    const t = await hazir(true);
    sayfa(t);
    await new Promise((r) => setTimeout(r, 20));
    fireEvent.click(screen.getByRole("button", { name: "Diğer işlemler" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Başka bir kayıtla birleştir…" }));
    const pencere = await screen.findByRole("dialog", { name: "Müvekkil birleştir" });
    fireEvent.change(within(pencere).getByRole("searchbox", { name: "Birleştirilecek müvekkil" }), { target: { value: "şti" } });
    fireEvent.click(await within(pencere).findByRole("button", { name: /M-0002 · Kurgu Ltd\. Şti\./ }));
    expect(await within(pencere).findByRole("region", { name: "M-0001 Kurgu Ltd" })).toBeTruthy();
    expect(within(pencere).getByRole("region", { name: "M-0002 Kurgu Ltd. Şti." })).toBeTruthy();
    expect(within(pencere).getByRole("button", { name: "Birleştir" })).toBeTruthy();
  });
});

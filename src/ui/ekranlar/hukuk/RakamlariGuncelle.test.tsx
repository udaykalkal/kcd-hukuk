// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../../oturum/sahteOturum";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { OturumSaglayici } from "../../kancalar";
import { RakamlariGuncelle } from "./RakamlariGuncelle";

afterEach(cleanup);
const tablo = (ad: string, baslik: string): TabloGorunumu => ({ tanim: { ad, baslik, tur: "oran" }, durum: "Değer yok", satirlar: [], elle: null, gecmis: [], bozuk: false });
const getir = (async () => ({ status: 200, json: async () => ({ acik: true, son4: "1234", sonKontrol: null, hata: null, oneriler: [{ tablo: "ticari-avans", a: "2026-01-01", b: 39.75, kaynak: "TCMB EVDS · x" }] }) })) as unknown as OranGetir;

describe("Rakamları güncelle (publish 1.38)", () => {
  it("shows each found change first, with Kaydet and Yanlış, the figure tapped to correct it, and lists the rest to check by hand with a source", async () => {
    const t = sahteOturum({});
    render(<OturumSaglayici oturum={t.oturum}><RakamlariGuncelle gorunum={[tablo("ticari-avans", "Ticari avans faizi"), tablo("aaut", "AAÜT")]} getir={getir} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Güncellemeleri kontrol et" }));
    expect(await screen.findByRole("button", { name: /^Kaydet · Ticari/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Ticari avans faizi .*: değeri değiştir$/ }));
    expect((screen.getByLabelText("Yeni değer") as HTMLInputElement).value).toContain("39");
    expect(screen.getByText("Kaynak: Resmî Gazete")).toBeTruthy(); // a name, no link to the gazette's front page (20-UB-08)
    expect(screen.queryByRole("link", { name: /kaynağı/ })).toBeNull();
    fireEvent.keyDown(screen.getByLabelText("Yeni değer"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /^Yanlış · Ticari/ }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Kaydet · Ticari/ })).toBeNull()); // the rejection goes to the relay, then the row leaves
  });

  it("without a TCMB key it says the key is missing, not that an administrator or a connection is (found on live)", async () => {
    const t = sahteOturum({});
    const anahtarsiz = (async (u: string) => (u.endsWith("/durum") ? { status: 200, json: async () => ({ acik: false }) } : { status: 409, json: async () => ({ kod: "anahtar_yok" }) })) as unknown as OranGetir;
    render(<OturumSaglayici oturum={t.oturum}><RakamlariGuncelle gorunum={[tablo("ticari-avans", "Ticari avans faizi")]} getir={anahtarsiz} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Güncellemeleri kontrol et" }));
    expect(await screen.findByText(/TCMB veri servisi anahtarı eklenmemiş.*Güncel oranlar/)).toBeTruthy();
    expect(screen.queryByText(/yönetici ve bağlantı/)).toBeNull();
  });

  it("names the latest figure of a table and the day it is in force from", async () => {
    const t = sahteOturum({});
    const yasal: TabloGorunumu = { ...tablo("yasal-faiz", "Yasal faiz"), durum: "Kayıtlı", son: "26.11.2026 22:05", satirlar: [{ a: "2026-07-31", goster: "31.07.2026", b: "31" }, { a: "2020-01-01", goster: "01.01.2020", b: "9" }] };
    render(<OturumSaglayici oturum={t.oturum}><RakamlariGuncelle gorunum={[yasal]} getir={getir} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Güncellemeleri kontrol et" }));
    expect(await screen.findByText(/^Son değer: 31 · 31\.07\.2026/)).toBeTruthy();
    expect(screen.queryByText(/22:05/)).toBeNull();
  });

  it("without a key, lists by hand every table the public pages do not carry", async () => {
    const t = sahteOturum({});
    const sayfadan = (async () => ({ status: 200, json: async () => ({ acik: true, anahtarli: false, okunan: ["ticari-avans"], oneriler: [] }) })) as unknown as OranGetir;
    render(<OturumSaglayici oturum={t.oturum}><RakamlariGuncelle gorunum={[tablo("ticari-avans", "Ticari avans faizi"), tablo("tufe-ortalama", "TÜFE on iki aylık ortalama")]} getir={sayfadan} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Güncellemeleri kontrol et" }));
    // both are listed until the answer arrives; then only the one the pages do not carry
    await waitFor(() => expect(screen.queryByText("Ticari avans faizi")).toBeNull());
    expect(screen.getByText("TÜFE on iki aylık ortalama")).toBeTruthy();
  });
});

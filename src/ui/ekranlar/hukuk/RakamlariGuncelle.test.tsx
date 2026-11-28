// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  it("shows each found change first, with apply, correct by hand and ignore, and lists the rest to check by hand with a source", async () => {
    const t = sahteOturum({});
    render(<OturumSaglayici oturum={t.oturum}><RakamlariGuncelle gorunum={[tablo("ticari-avans", "Ticari avans faizi"), tablo("aaut", "AAÜT")]} getir={getir} /></OturumSaglayici>);
    fireEvent.click(screen.getByRole("button", { name: "Rakamları güncelle" }));
    expect(await screen.findByRole("button", { name: /^Uygula: Ticari/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Elle düzelt: Ticari/ }));
    expect((screen.getByLabelText("Yeni değer") as HTMLInputElement).value).toContain("39");
    expect((screen.getByRole("link", { name: "AAÜT kaynağı" }) as HTMLAnchorElement).href).toContain("resmigazete.gov.tr");
    expect(screen.queryByRole("link", { name: "Ticari avans faizi kaynağı" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    fireEvent.click(screen.getByRole("button", { name: /^Yoksay: Ticari/ }));
    expect(screen.queryByRole("button", { name: /^Uygula: Ticari/ })).toBeNull();
  });
});

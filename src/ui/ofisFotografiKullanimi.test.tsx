// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fotografKurulumSayisi, ofisFotografi } from "../oturum/ortak";
import { SAHTE_BAGLANTI_DOSYASI } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import { gazeteGetir } from "../servis/gazete";
import { Kabuk } from "./app/Kabuk";
import { OturumSaglayici } from "./kancalar";
import { izgaraGorunumu } from "./kancalar/izgaraGorunumu";

vi.mock("../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../servis/gazete")>()), gazeteGetir: vi.fn() }));

function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.tsx?$/.test(ad) ? [yol] : [];
  });
}

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("16-U-01 · the screens read the one cached picture", () => {
  it("no screen reads the old name through useSorgu or by a bare call", () => {
    const kotu = kaynaklar("src/ui").filter((y) => /useSorgu\(ofisIzgara\)|\bofisIzgara\(/.test(readFileSync(y, "utf8")));
    expect(kotu).toEqual([]);
  });

  it("the picture is built once while the shell, a list of rows and every row draw", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const once = fotografKurulumSayisi();
    location.hash = "#dosyalar";
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    await waitFor(() => expect(document.querySelectorAll("a.tablo-baglanti").length).toBeGreaterThan(0));
    expect(fotografKurulumSayisi() - once).toBeLessThanOrEqual(1);
  });
});

describe("izgaraGorunumu · the picture as the old row readers take it", () => {
  it("turns the retired set into an array once per picture and keeps every other field", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    const f = ofisFotografi(t.oturum.al().magaza);
    expect(f).not.toBeNull();
    const g = izgaraGorunumu(f);
    expect(Array.isArray(g?.emekli)).toBe(true);
    expect(g?.emekli).toEqual([...(f?.emekli ?? [])]);
    expect(g?.davalar).toBe(f?.davalar);
    expect(izgaraGorunumu(f)).toBe(g);
    expect(izgaraGorunumu(null)).toBeNull();
  });
});

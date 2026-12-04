// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { bloklar, kagit, odakla } from "./kagitTest";
import { taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <BelgePencere taslak={t} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: t.dosyaNo }} /> : null;
}

async function ac() {
  const o = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
  await o.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await o.oturum.baglan();
  await o.oturum.kisiSec("ayse@example.test", "gizli1");
  const t = taslakMetinden("Dilekçe", "Davacı vekiliyiz.\n\nDAVACI ve davacının talebi.", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<OturumSaglayici oturum={o.oturum}><Bagli id={t.id} /></OturumSaglayici>);
  return t;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

const metinler = () => bloklar().map((b) => b.textContent);
const cubuk = () => screen.queryByRole("search", { name: "Bul ve değiştir" });
const durum = () => cubuk()!.querySelector("[role=status]")!.textContent;
const yaz = (ad: string, v: string) => fireEvent.change(screen.getByRole("textbox", { name: ad }), { target: { value: v } });
const bas = (ad: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: ad }));
const ILK = ["Davacı vekiliyiz.", "DAVACI ve davacının talebi."];

describe("2.25 find and replace in the open paper", () => {
  it("the toolbar button opens one bar; the places are counted and stepped through", async () => {
    await ac();
    expect(cubuk()).toBeNull();
    bas("Bul ve değiştir");
    yaz("Bul", "davacı");
    expect(durum()).toBe("1 / 3");
    bas("Sonraki");
    expect(durum()).toBe("2 / 3");
    bas("Önceki");
    bas("Önceki");
    expect(durum()).toBe("3 / 3");
    yaz("Bul", "yoktur");
    expect(durum()).toBe("Bulunamadı");
    expect((screen.getByRole("button", { name: /^Tümünü değiştir/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("Tümünü değiştir changes every place with its capitals, and one Geri al brings all back", async () => {
    await ac();
    bas("Bul ve değiştir");
    yaz("Bul", "davacı");
    yaz("Yerine", "davalı");
    bas("Tümünü değiştir (3)");
    expect(metinler()).toEqual(["Davalı vekiliyiz.", "DAVALI ve davalının talebi."]);
    expect(durum()).toBe("3 yer değiştirildi. Geri al ile döner.");
    bas("Geri al");
    expect(metinler()).toEqual(ILK);
  });

  it("Değiştir changes the shown place only and goes on to the next", async () => {
    await ac();
    bas("Bul ve değiştir");
    yaz("Bul", "davacı");
    yaz("Yerine", "davalı");
    bas("Değiştir");
    expect(metinler()).toEqual(["Davalı vekiliyiz.", "DAVACI ve davacının talebi."]);
    expect(durum()).toBe("1 / 2");
    bas("Değiştir");
    expect(metinler()).toEqual(["Davalı vekiliyiz.", "DAVALI ve davacının talebi."]);
    expect(durum()).toBe("1 / 1");
  });

  it("a replacement that still holds the searched word moves past itself", async () => {
    await ac();
    bas("Bul ve değiştir");
    yaz("Bul", "davacı");
    yaz("Yerine", "karşı davacı");
    bas("Değiştir");
    expect(durum()).toBe("2 / 3");
  });

  it("Ctrl+H in the paper opens it, Esc closes it and leaves the paper", async () => {
    await ac();
    odakla("vekiliyiz");
    fireEvent.keyDown(kagit(), { key: "h", code: "KeyH", ctrlKey: true });
    expect(cubuk()).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Bul" }), { key: "Escape" });
    expect(cubuk()).toBeNull();
    expect(kagit()).toBeTruthy();
  });
});

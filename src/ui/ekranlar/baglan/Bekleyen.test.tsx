// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { KayitNo } from "../../../cekirdek/kayit";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import type { Oturum } from "../../../oturum/oturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { BekleyenPaneli, OturumSonuDialog } from "./Bekleyen";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "baglanti", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#ayarlar";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

type Plan = Parameters<Oturum["komutCalistir"]>[0];
const PLAN: Plan = { komutId: "k1", ad: "Durum değişti", kim: "AY", at: new Date().toISOString(), adimlar: [{ tur: "yaz", ref: { dosya: SAHTE_DOSYA.dosya ?? "", sekmeId: 191406802, kayitNo: "D-0001" as KayitNo }, hucreler: [{ alan: "durum", once: "Derdest", sonra: "İstinaf" }] }], kirli: [] };

async function bekleyenli(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  t.hava.yazHatasi = true;
  await t.oturum.komutCalistir(PLAN);
  return t;
}

function panel(t: SahteOturum) {
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <BekleyenPaneli simdi={() => Date.now()} />
      <OturumSonuDialog />
    </OturumSaglayici>,
  );
}

describe("waiting list panel", () => {
  it("shows nothing when nothing waits", async () => {
    const t = sahteOturum();
    panel(t);
    expect(screen.queryByRole("region", { name: "Yazılmayı bekleyenler" })).toBeNull();
  });

  it("shows where, what and why in plain Turkish", async () => {
    const t = await bekleyenli();
    panel(t);
    const r = await screen.findByRole("region", { name: "Yazılmayı bekleyenler" });
    expect(r.textContent).toContain("D-0001 · durum → İstinaf");
    expect(r.textContent).toContain("Sunucuya ulaşılamıyor; internet bağlantınızı kontrol edin.");
  });

  it("the card lists five lines at most, the ones with buttons first; the rest is in a window", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    t.hava.yazHatasi = true;
    const adim = PLAN.adimlar[0];
    if (!adim || adim.tur !== "yaz") throw new Error("plan");
    const cok: Plan = { ...PLAN, adimlar: [{ ...adim, hucreler: Array.from({ length: 7 }, (_, i) => ({ alan: "durum", once: "Derdest", sonra: `Durum ${i + 1}` })) }] };
    await t.oturum.komutCalistir(cok);
    panel(t);
    const r = await screen.findByRole("region", { name: "Yazılmayı bekleyenler" });
    expect(within(r).getAllByRole("listitem")).toHaveLength(5);
    fireEvent.click(within(r).getByRole("button", { name: /Tüm satırlar \(7\)/ }));
    const d = await screen.findByRole("dialog", { name: "Yazılmayı bekleyenler: tümü" });
    expect(within(d).getAllByRole("listitem")).toHaveLength(7);
  });

  it("Yeniden dene writes the change once Google is back, and the list empties", async () => {
    const t = await bekleyenli();
    t.hava.yazHatasi = false;
    panel(t);
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Yeniden dene" }));
    });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Yazılmayı bekleyenler" })).toBeNull());
    expect(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[1]?.[3]).toBe("İstinaf");
  });

  it("the wait runs out on screen: Yeniden dene appears by itself", async () => {
    const t = await bekleyenli();
    // the page's clock starts at the session's fake time, so the 2 s back-off is really ahead
    const basla = Date.now();
    const sahteSimdi = () => new Date("2026-11-23T07:00:00Z").getTime() + (Date.now() - basla);
    render(
      <OturumSaglayici oturum={t.oturum}>
        <BekleyenPaneli simdi={sahteSimdi} />
      </OturumSaglayici>,
    );
    await screen.findByRole("region", { name: "Yazılmayı bekleyenler" });
    expect(screen.queryByRole("button", { name: "Yeniden dene" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy(), { timeout: 5000 });
  });

  it("Vazgeç needs a second click", async () => {
    const t = await bekleyenli();
    panel(t);
    fireEvent.click(await screen.findByRole("button", { name: "Vazgeç" }));
    expect(t.oturum.al().bekleyen).toHaveLength(1);
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: /Emin misiniz/ }));
    });
    await waitFor(() => expect(t.oturum.al().bekleyen).toEqual([]));
  });

  it("copies a list with places and reasons and no value", async () => {
    const t = await bekleyenli();
    let yazilan = "";
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (m: string) => void (yazilan = m) }, configurable: true });
    panel(t);
    fireEvent.click(await screen.findByRole("button", { name: "Listeyi kopyala" }));
    expect(yazilan).toContain("D-0001 · durum");
    expect(yazilan).not.toContain("İstinaf");
  });

  it("warns when the list is only in memory", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    t.hava.yazHatasi = true;
    t.depo.bozul(3);
    await t.oturum.komutCalistir(PLAN);
    panel(t);
    expect((await screen.findByRole("alert")).textContent).toContain("yalnız bu sayfanın belleğinde");
  });
});

describe("end-of-session dialog", () => {
  it("opens on Çıkış while a change waits, 'Forma dön' closes only the dialog", async () => {
    const t = await bekleyenli();
    panel(t);
    await act(async () => {
      await t.oturum.cikisYap();
    });
    const d = await screen.findByRole("dialog", { name: "Oturum sonu" });
    expect(d.textContent).toContain("Kayıtlara yazılmamış 1 değişiklik var");
    fireEvent.click(screen.getByRole("button", { name: "Forma dön" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Oturum sonu" })).toBeNull());
    expect(t.oturum.al().profil).not.toBeNull();
  });

  it("'Vazgeç ve kapat' asks twice, then gives the change up and signs out", async () => {
    const t = await bekleyenli();
    panel(t);
    await act(async () => {
      await t.oturum.cikisYap();
    });
    fireEvent.click(await screen.findByRole("button", { name: "Vazgeç ve kapat" }));
    expect(t.oturum.al().profil).not.toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Emin misiniz/ }));
    });
    await waitFor(() => expect(t.oturum.al().profil).toBeNull());
    expect(t.oturum.al().bekleyen).toEqual([]);
  });
});

describe("the shell", () => {
  it("shows the amber chip with the count while a change waits", async () => {
    const t = await bekleyenli();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date()} />
      </OturumSaglayici>,
    );
    expect((await screen.findAllByText("1 değişiklik yazılmayı bekliyor")).length).toBeGreaterThan(0);
  });

  it("asks the browser to confirm closing only when the list is not stored", async () => {
    const t = await bekleyenli();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date()} />
      </OturumSaglayici>,
    );
    const olay = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(olay);
    expect(olay.defaultPrevented).toBe(false);
    cleanup();
    const k = sahteOturum();
    await k.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await k.oturum.baglan();
    k.hava.yazHatasi = true;
    k.depo.bozul(3);
    await k.oturum.komutCalistir(PLAN);
    render(
      <OturumSaglayici oturum={k.oturum}>
        <Kabuk simdi={new Date()} />
      </OturumSaglayici>,
    );
    await waitFor(() => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    });
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { taslakMetinden, taslaklariTemizle } from "../ekranlar/belge/taslakDurum";
import { OturumSaglayici } from "../kancalar";
import { sonrakiIz } from "./geri";
import { Kabuk } from "./Kabuk";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
});
afterEach(() => {
  cleanup();
  taslaklariTemizle();
  localStorage.clear();
  sessionStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
/** The program opened at an address, as a fresh tab: a new history entry with nothing kept on it. */
async function ac(t: SahteOturum, adres: string) {
  history.pushState(null, "", adres);
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
}
/** Goes to an address as a link of the program does. */
async function git(adres: string) {
  await act(async () => {
    location.hash = adres;
    await new Promise((r) => setTimeout(r, 30));
  });
}
const bas = async (el: Element) => {
  await act(async () => {
    fireEvent.click(el, { button: 0 });
    await new Promise((r) => setTimeout(r, 60));
  });
};
const geriBagi = () => document.querySelector<HTMLAnchorElement>(".bw-geri, .bw-geri-yazili, .dyh-geri") as HTMLAnchorElement;

describe("“Back” goes to where the lawyer was", () => {
  it("a draft opened from Belgeler goes back to Belgeler with its search, and says so", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    await ac(t, "#belgeler?ara=Yeni");
    await bas(await screen.findByRole("link", { name: "Yeni taslak" }));
    await waitFor(() => expect(location.hash).toMatch(/^#belgeler\?b=/));
    expect(geriBagi().textContent).toContain("Belgeler");
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toBe("#belgeler?ara=Yeni"));
  });

  it("a draft opened by its address alone goes back to its dosya", async () => {
    const t = await hazir();
    const d = taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    await ac(t, `#belgeler?b=${d.id}`);
    await waitFor(() => expect(geriBagi()).toBeTruthy());
    expect(geriBagi().getAttribute("href")).toBe("#dosyalar?k=D-0001");
    expect(geriBagi().getAttribute("aria-label")).toMatch(/^Dosyaya dön/);
  });

  it("a dosya opened from Bugün goes back to Bugün, however many of its tabs were looked at", async () => {
    const t = await hazir();
    await ac(t, "#bugun");
    await git("#dosyalar?k=D-0001");
    await git("#dosyalar?k=D-0001&s=is");
    await git("#dosyalar?k=D-0001&s=mali");
    expect(geriBagi().textContent).toContain("Bugün");
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toBe("#bugun"));
  });

  it("a dosya opened by its address alone goes back to the list of its kind", async () => {
    const t = await hazir();
    await ac(t, "#dosyalar?k=D-0001");
    await waitFor(() => expect(geriBagi()).toBeTruthy());
    expect(geriBagi().textContent).toContain("Dosyalar");
    expect(geriBagi().getAttribute("href")).toMatch(/^#dosyalar/);
  });

  it("list → dosya → draft → back → back walks the same way home", async () => {
    const t = await hazir();
    const d = taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    await ac(t, "#takvim");
    await git("#dosyalar?k=D-0001");
    await git(`#belgeler?b=${d.id}`);
    expect(geriBagi().getAttribute("aria-label")).toMatch(/^Dosyaya dön/);
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toBe("#dosyalar?k=D-0001"));
    expect(geriBagi().textContent).toContain("Takvim");
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toMatch(/^#takvim/));
  });

  it("a browser that refuses to note the entry (Safari, after very many in a few seconds) does not lose the way back", async () => {
    const t = await hazir();
    await ac(t, "#bugun");
    const red = vi.spyOn(history, "replaceState").mockImplementation(() => { throw new DOMException("çok sık", "SecurityError"); });
    try {
      await git("#dosyalar?k=D-0001");
      expect(geriBagi().textContent).toContain("Bugün");
    } finally {
      red.mockRestore();
    }
  });

  it("a file opened again from another place leads back to that place, not past it", async () => {
    const t = await hazir();
    await ac(t, "#bugun");
    await git("#dosyalar?k=D-0001");
    await git("#takvim");
    await git("#dosyalar?k=D-0001");
    expect(geriBagi().textContent).toContain("Takvim");
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toBe("#takvim"));
  });

  it("a client page opened from a dosya goes back to that dosya", async () => {
    const t = await hazir();
    await ac(t, "#dosyalar?k=D-0001");
    await git("#dosyalar?m=M-0001");
    expect(geriBagi().textContent).toContain("D-0001");
    await bas(geriBagi());
    await waitFor(() => expect(location.hash).toBe("#dosyalar?k=D-0001"));
  });
});

describe("a calculator is a page of its own", () => {
  it("opened from far down the list it starts at its top, not where the list was", async () => {
    const t = await hazir();
    await ac(t, "#hukuk?s=hesap");
    const govde = () => document.querySelector<HTMLElement>("main.view") as HTMLElement;
    const kidem = await screen.findByRole("button", { name: /^Kıdem tazminatı/ });
    govde().scrollTop = 400;
    expect(govde().scrollTop).toBe(400);
    await bas(kidem);
    await waitFor(() => expect(location.hash).toContain("modul=kidem"));
    expect(govde().scrollTop).toBe(0);
  });

  const liste = { adres: "#hukuk?s=hesap", iz: { adres: "#bugun", adim: 1, once: null } };

  it("opened from the list, “Back” leads to the list, not past it", () => {
    expect(sonrakiIz(liste, "#hukuk?s=hesap&modul=kidem&dosya=D-0001")).toMatchObject({ adres: "#hukuk?s=hesap", adim: 1 });
  });

  it("leaving it for the list by the list's own button gives the list its origin back", () => {
    const hesap = { adres: "#hukuk?s=hesap&modul=kidem", iz: sonrakiIz(liste, "#hukuk?s=hesap&modul=kidem") };
    expect(sonrakiIz(hesap, "#hukuk?s=hesap")).toMatchObject({ adres: "#bugun", adim: 3 });
  });

  it("another file or amount in the same calculator is the same page", () => {
    const hesap = { adres: "#hukuk?s=hesap&modul=kidem", iz: { adres: "#dosyalar?k=D-0001", adim: 1, once: null } };
    expect(sonrakiIz(hesap, "#hukuk?s=hesap&modul=kidem&dosya=D-0001")).toMatchObject({ adres: "#dosyalar?k=D-0001", adim: 2 });
  });
});

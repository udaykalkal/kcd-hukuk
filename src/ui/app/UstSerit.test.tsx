// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bakimYaz } from "../../cekirdek/bakim";
import { kur } from "../../oturum/sahteKur";
import { yedekSahte, type SahteYedek } from "../../oturum/sahteYedek";
import { OturumSaglayici } from "../kancalar";
import { UstSerit } from "./UstSerit";

afterEach(() => {
  cleanup();
  localStorage.clear();
  bakimYaz(false);
});

let an = new Date("2026-11-23T07:00:00Z");
const saat = () => an;
const gorunurOl = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));

async function ac(yonetici: boolean, yedek: SahteYedek | undefined = yedekSahte({ saat })) {
  an = new Date("2026-11-23T07:00:00Z");
  const k = await kur({}, undefined, { yonetici, ...(yedek ? { yedek } : {}) });
  const r = render(
    <OturumSaglayici oturum={k.o}>
      <UstSerit saat={saat} />
    </OturumSaglayici>,
  );
  return { ...k, yedek, r };
}

describe("the daily backup the first yönetici starts", () => {
  it("is asked once when the page opens, says nothing when it works, and is asked again only on the next Istanbul day", async () => {
    const t = await ac(true);
    await waitFor(() => expect(t.yedek.cagri).toEqual(["al:otomatik"]));
    expect(t.r.container.textContent).toBe("");
    await gorunurOl();
    // 23:59 in Istanbul is still the same day
    an = new Date("2026-11-23T20:59:00Z");
    await gorunurOl();
    expect(t.yedek.cagri).toEqual(["al:otomatik"]);
    an = new Date("2026-11-23T21:01:00Z");
    await gorunurOl();
    await waitFor(() => expect(t.yedek.cagri).toEqual(["al:otomatik", "al:otomatik"]));
  });

  it("a member starts nothing", async () => {
    const t = await ac(false);
    await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
    await gorunurOl();
    expect(t.yedek.cagri).toEqual([]);
  });

  it("a failure is said out loud with its reason and the way to Settings, and can be closed", async () => {
    const yedek = yedekSahte({ saat });
    yedek.hata.al = "yedek_dogrulanamadi";
    await ac(true, yedek);
    const uyari = await screen.findByRole("status");
    expect(uyari.textContent).toContain("Bugünkü yedek alınamadı");
    expect(uyari.textContent).toContain("uyuşmadı");
    expect(screen.getByRole("link", { name: "Veri ve bakım" }).getAttribute("href")).toBe("#ayarlar?g=veri");
    fireEvent.click(screen.getByRole("button", { name: "Uyarıyı kapat" }));
    expect(screen.queryByText(/Bugünkü yedek alınamadı/)).toBeNull();
    // a failed backup is not tried again and again the same day
    await gorunurOl();
    expect(yedek.cagri).toEqual(["al:otomatik"]);
  });

  it("19-AS-04: the line is quiet (not an alert), stays closed for the day it was closed, and returns the next day if the backup failed again", async () => {
    const yedek = yedekSahte({ saat });
    yedek.hata.al = "yedek_dogrulanamadi";
    const t = await ac(true, yedek);
    const satir = await screen.findByRole("status");
    expect(satir.className).toContain("hata");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Uyarıyı kapat" }));
    expect(screen.queryByText(/Bugünkü yedek alınamadı/)).toBeNull();
    // the same day, looked at again, even after the page is opened anew: still closed
    await gorunurOl();
    t.r.unmount();
    render(<OturumSaglayici oturum={t.o}><UstSerit saat={saat} /></OturumSaglayici>);
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByText(/Bugünkü yedek alınamadı/)).toBeNull();
    // the next Istanbul day it fails again: the line comes back
    an = new Date("2026-11-24T07:00:00Z");
    await gorunurOl();
    await screen.findByText(/Bugünkü yedek alınamadı/);
  });

  it("with no connection it is tried again when the page is looked at", async () => {
    const yedek = yedekSahte({ saat });
    yedek.hata.al = "baglanti_yok";
    await ac(true, yedek);
    await screen.findByText(/Bugünkü yedek alınamadı/);
    delete yedek.hata.al;
    await gorunurOl();
    await waitFor(() => expect(yedek.cagri).toEqual(["al:otomatik", "al:otomatik"]));
    await waitFor(() => expect(screen.queryByText(/Bugünkü yedek alınamadı/)).toBeNull());
  });

  it("a host without backups shows and asks nothing", async () => {
    const t = await ac(true, null as unknown as undefined);
    expect(t.r.container.textContent).toBe("");
  });
});

describe("the Bakım strip", () => {
  it("shows while the office is in maintenance, for everyone, and offers to read again", async () => {
    await ac(false);
    expect(screen.queryByRole("status", { name: "Bakım" })).toBeNull();
    act(() => bakimYaz(true));
    const serit = screen.getByRole("status", { name: "Bakım" });
    expect(serit.textContent).toContain("yeni değişiklik yazılmaz");
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    act(() => bakimYaz(false));
    expect(screen.queryByRole("status", { name: "Bakım" })).toBeNull();
  });
});

// 20-DS-02: the daily rate check, started by the first session of the Istanbul day, for every member; one calm line for an administrator
describe("the daily rate check (C-oran)", () => {
  interface Cagri { url: string; yontem: string | undefined }
  function oranGetir(yanit: () => { status: number; govde?: unknown } | Error) {
    const cagrilar: Cagri[] = [];
    const getir = async (url: string, init: { method?: string; body?: string }) => {
      cagrilar.push({ url, yontem: init?.method });
      const y = yanit();
      if (y instanceof Error) throw y;
      return { status: y.status, json: async () => y.govde };
    };
    return { getir, cagrilar };
  }
  async function acOran(yonetici: boolean, getir: ReturnType<typeof oranGetir>["getir"], karari?: ({ acik, kapat }: { acik: boolean; kapat: () => void }) => React.ReactNode) {
    an = new Date("2026-11-23T07:00:00Z");
    const k = await kur({}, undefined, { yonetici, yedek: yedekSahte({ saat }) });
    const r = render(
      <OturumSaglayici oturum={k.o}>
        <UstSerit saat={saat} getir={getir} {...(karari ? { oranKarari: karari } : {})} />
      </OturumSaglayici>,
    );
    return { ...k, r };
  }
  const SIFIR = () => new Promise((r) => setTimeout(r, 15));

  it("is asked once when the page opens, for a member too, and once more only on the next Istanbul day", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: 0, sonKontrol: "2026-11-23T07:00:00Z" } }));
    await acOran(false, o.getir);
    await waitFor(() => expect(o.cagrilar).toEqual([{ url: "/aktarici/oran/otomatik-kontrol", yontem: "POST" }]));
    await gorunurOl();
    an = new Date("2026-11-23T20:59:00Z");
    await gorunurOl();
    await act(async () => void (await SIFIR()));
    expect(o.cagrilar.length).toBe(1);
    an = new Date("2026-11-23T21:01:00Z");
    await gorunurOl();
    await waitFor(() => expect(o.cagrilar.length).toBe(2));
  });

  it("shows a member nothing new, even when proposals wait", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: 3, sonKontrol: "x" } }));
    const t = await acOran(false, o.getir);
    await waitFor(() => expect(o.cagrilar.length).toBe(1));
    await act(async () => void (await SIFIR()));
    expect(t.r.container.textContent).toBe("");
  });

  it("shows an administrator ONE calm line with the count when proposals wait, nothing when none do", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: 2, sonKontrol: "x" } }));
    await acOran(true, o.getir);
    const satir = await screen.findByRole("status", { name: "Resmî oran önerileri" });
    expect(satir.textContent).toContain("2 resmî oran önerisi");
    expect(satir.className).not.toContain("bakim");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: "İncele" }).getAttribute("href")).toBe("#hukuk?s=resmi");
    cleanup();
    const hic = oranGetir(() => ({ status: 200, govde: { bekleyen: 0, sonKontrol: "x" } }));
    const t = await acOran(true, hic.getir);
    await waitFor(() => expect(hic.cagrilar.length).toBe(1));
    await act(async () => void (await SIFIR()));
    expect(t.r.container.textContent).toBe("");
  });

  it("says one proposal in the singular and can be closed for the day, returning the next day", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: 1 } }));
    const t = await acOran(true, o.getir);
    expect((await screen.findByRole("status", { name: "Resmî oran önerileri" })).textContent).toContain("1 resmî oran önerisi ·");
    fireEvent.click(screen.getByRole("button", { name: "Uyarıyı kapat" }));
    expect(screen.queryByText(/resmî oran önerisi/)).toBeNull();
    await gorunurOl();
    t.r.unmount();
    render(<OturumSaglayici oturum={t.o}><UstSerit saat={saat} getir={o.getir} /></OturumSaglayici>);
    await act(async () => void (await SIFIR()));
    expect(screen.queryByText(/resmî oran önerisi/)).toBeNull();
    an = new Date("2026-11-24T07:00:00Z");
    await gorunurOl();
    await screen.findByText(/1 resmî oran önerisi/);
  });

  it("a failed call is silent and tried again when the page is looked at; a good answer is not asked for again the same day", async () => {
    let durum: { status: number; govde?: unknown } | Error = new Error("ağ yok");
    const o = oranGetir(() => durum);
    const t = await acOran(true, o.getir);
    await waitFor(() => expect(o.cagrilar.length).toBe(1));
    await act(async () => void (await SIFIR()));
    expect(t.r.container.textContent).toBe("");
    durum = { status: 503, govde: { hata: "oran_deposu" } };
    await gorunurOl();
    await waitFor(() => expect(o.cagrilar.length).toBe(2));
    expect(t.r.container.textContent).toBe("");
    durum = { status: 200, govde: { bekleyen: 4 } };
    await gorunurOl();
    await screen.findByText(/4 resmî oran önerisi/);
    expect(o.cagrilar.length).toBe(3);
    await gorunurOl();
    await act(async () => void (await SIFIR()));
    expect(o.cagrilar.length).toBe(3);
  });

  it("a host without the relay (the fake build, a plain page) is never asked: no failed request in the console", async () => {
    const o = oranGetir(() => ({ status: 404 }));
    an = new Date("2026-11-23T07:00:00Z");
    const k = await kur({}, undefined, { yonetici: true });
    render(<OturumSaglayici oturum={k.o}><UstSerit saat={saat} getir={o.getir} /></OturumSaglayici>);
    await act(async () => void (await SIFIR()));
    await gorunurOl();
    await act(async () => void (await SIFIR()));
    expect(o.cagrilar).toEqual([]);
  });

  it("an answer that is not what C-oran says shows nothing", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: "çok" } }));
    const t = await acOran(true, o.getir);
    await waitFor(() => expect(o.cagrilar.length).toBe(1));
    await act(async () => void (await SIFIR()));
    expect(t.r.container.textContent).toBe("");
  });

  it("opens the decision sheet of the screen lane through the slot instead of linking to the page", async () => {
    const o = oranGetir(() => ({ status: 200, govde: { bekleyen: 2 } }));
    const karar = ({ acik, kapat }: { acik: boolean; kapat: () => void }) => (acik ? <div role="dialog" aria-label="Öneriler"><button type="button" onClick={kapat}>Vazgeç</button></div> : null);
    await acOran(true, o.getir, karar);
    expect(screen.queryByRole("link", { name: "İncele" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "İncele" }));
    expect(screen.getByRole("dialog", { name: "Öneriler" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

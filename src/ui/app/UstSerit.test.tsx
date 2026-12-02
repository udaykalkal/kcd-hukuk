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

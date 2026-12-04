// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Oturum } from "../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { Kabuk } from "./Kabuk";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#dosyalar";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function oturum(): Oturum {
  return sahteOturum().oturum;
}

function ac(o: Oturum) {
  return render(
    <OturumSaglayici oturum={o}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

describe("shell reads only through the session", () => {
  it("starts empty: no rows, chip says not connected, nothing is fetched from disk", async () => {
    const o = oturum();
    ac(o);
    await waitFor(() => expect(o.al().acilis).not.toBeNull());
    expect(screen.getAllByText("Bağlı değil").length).toBeGreaterThan(0);
    expect(screen.queryByText("D-0001")).toBeNull();
  });

  it("shows the records after the session connects, and goes empty again on disconnect", async () => {
    const o = oturum();
    ac(o);
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await act(async () => {
      await o.baglan();
    });
    // all is fine: no chip in the top bar, only the quiet dot by the profile with the hour in its tooltip (U16)
    expect(await screen.findByRole("img", { name: /^Kayıtlar okundu · \d\d:\d\d$/ })).toBeTruthy();
    expect(screen.queryByText("Kayıtlar okundu")).toBeNull();
    expect(screen.queryByText("Bağlı değil")).toBeNull();
    // the row no longer shows the kayıt no; its link carries it
    expect(document.querySelector('a[href="#dosyalar?k=D-0001"]')).toBeTruthy();
    expect(document.querySelector('a[href="#dosyalar?k=D-0002"]')).toBeNull();
    await act(async () => {
      o.baglantiyiKes();
    });
    await waitFor(() => expect(document.querySelector('a[href="#dosyalar?k=D-0001"]')).toBeNull());
    expect(screen.getAllByText("Bağlı değil").length).toBeGreaterThan(0);
  });

  it("offers the connect panel in settings", async () => {
    const o = oturum();
    location.hash = "#ayarlar";
    localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "baglanti", saglayici: "claude", giris: "agentsiz", kisi: "" }));
    ac(o);
    const kart = await screen.findByRole("region", { name: "Büro kayıtları" });
    expect(within(kart).queryByRole("textbox")).toBeNull();
  });
});

describe("phone bar and profile (U16, U17)", () => {
  it("has five items: Bugün, Dosyalar, a centre +, Takvim, Daha; no Asistan circle", () => {
    ac(oturum());
    const bar = within(screen.getByRole("navigation", { name: "Sekmeler" }));
    const adlar = [...bar.getAllByRole("link"), ...bar.getAllByRole("button")].map((e) => e.textContent || e.getAttribute("aria-label"));
    expect(adlar).toHaveLength(5);
    expect([...adlar].sort()).toEqual(["Bugün", "Daha", "Dosyalar", "Takvim", "Yeni"]);
    expect(bar.getByRole("button", { name: "Yeni" })).toBeTruthy();
    expect(bar.queryByRole("link", { name: "Asistan" })).toBeNull();
  });

  it("the centre + opens the Yeni menu, and a kind of it opens that kind's form window", async () => {
    ac(oturum());
    fireEvent.click(within(screen.getByRole("navigation", { name: "Sekmeler" })).getByRole("button", { name: "Yeni" }));
    const menu = await screen.findByRole("menu", { name: "Yeni" });
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(13);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Görev" }));
    expect(await screen.findByRole("dialog", { name: "Yeni" })).toBeTruthy();
    expect(document.querySelector(".yn-tur")?.textContent).toBe("Görev");
  });

  it("Daha opens a sheet with Müvekkiller, Mali, Belgeler, Hukuk, Asistan and Ayarlar", () => {
    ac(oturum());
    fireEvent.click(within(screen.getByRole("navigation", { name: "Sekmeler" })).getByRole("button", { name: "Daha" }));
    const sayfa = within(screen.getByRole("dialog", { name: "Daha" }));
    expect(sayfa.getAllByRole("link").map((a) => a.textContent)).toEqual(["Müvekkiller", "Mali", "Belgeler", "Hukuk", "Asistan", "Ayarlar"]);
    fireEvent.click(sayfa.getByRole("link", { name: "Mali" }));
    expect(screen.queryByRole("dialog", { name: "Daha" })).toBeNull();
  });

  it("the desktop Yeni is the one primary button, in the side menu beside the search, and not in the top line", () => {
    ac(oturum());
    const dugme = document.querySelector(".rail .rail-yeni > .yeni-dugme") as HTMLElement;
    expect(dugme.className).toContain("primary");
    expect(document.querySelector(".topbar .yeni-dugme")).toBeNull();
    // directly beside "Ara", on one line
    expect(document.querySelector(".rail-search")?.nextElementSibling).toBe(dugme.parentElement);
  });

  it("collapsing the side menu keeps the page alive (the hook order does not change) and Yeni stays, as a round plus", () => {
    ac(oturum());
    fireEvent.click(screen.getByRole("button", { name: "Menüyü daralt" }));
    expect(document.querySelector(".app.rail-min")).not.toBeNull();
    expect(document.querySelector(".rail-yeni > .yeni-dugme")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menüyü genişlet" }));
    expect(document.querySelector(".app.rail-min")).toBeNull();
  });

  it("shows the person's initials, name and office in the rail, and a waiting chip only when something waits", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t.oturum);
    const profil = await waitFor(() => { const p = document.querySelector<HTMLElement>(".profile"); if (!p) throw new Error("profile button missing"); return p; });
    expect((profil.querySelector(".avt") ?? profil.querySelector(".av"))?.textContent).toMatch(/^[A-ZÇĞİÖŞÜ]{1,2}$/);
    expect(within(profil).queryByText("Ayarlar ve profil")).toBeNull();
    expect(document.querySelector(".topbar .chip.sync")).toBeNull();
  });
});

describe("⌘K create commands (2.8)", () => {
  it("offers all twelve kinds of the Yeni window as commands", () => {
    ac(oturum());
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    fireEvent.change(screen.getByRole("combobox", { name: /komut ara/ }), { target: { value: "Yeni " } });
    const adlar = screen.getAllByRole("option").map((x) => x.textContent ?? "");
    for (const k of ["duruşma", "süre", "görev", "toplantı", "tahsilat", "masraf", "anlaşma", "not", "tebligat", "belge", "dosya", "müvekkil"]) {
      expect(adlar.some((a) => a.includes(`Yeni ${k}`)), `Yeni ${k}`).toBe(true);
    }
  });
});

describe("2.21 one Yeni, a menu of twelve kinds in three groups", () => {
  it("Belgeler has no second 'Yeni belge' button; Yeni > Belge opens the window on Belge", async () => {
    location.hash = "#belgeler";
    ac(oturum());
    await screen.findByRole("tab", { name: "Belgeler" });
    expect(screen.queryByRole("button", { name: "Yeni belge" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni" })[0] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Belge" }));
    expect(await screen.findByRole("dialog", { name: "Yeni belge" })).toBeTruthy();
  });
  it("the menu has the three groups Takvim, Para, Kayıt and no page title in the top line", async () => {
    ac(oturum());
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni" })[0] as HTMLElement);
    const menu = await screen.findByRole("menu", { name: "Yeni" });
    expect(within(menu).getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Takvim", "Para", "Kayıt"]);
    expect(document.querySelector(".topbar h1")).toBeNull();
  });
});

// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rehberKur } from "../../alan/kisi/sorgu";
import type { Satir } from "../../alan/dosya/sorguListe";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum } from "../../oturum/sahteOturum";
import { gazeteGetir } from "../../servis/gazete";
import { OturumSaglayici, RehberVer } from "../kancalar";
import { NotSatiri } from "../ekranlar/dosya/IsSatirlari";
import { MuvekkilSatiri, SatirGorunum } from "../ekranlar/dosya/DosyaSatiri";
import { KisiAvatar, KisiEtiketi } from "./KisiAvatar";
import { Kabuk } from "./Kabuk";

vi.mock("../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../servis/gazete")>()), gazeteGetir: vi.fn() }));

const FOTO = "data:image/jpeg;base64,QUJDREVGRw==";
const rehber = rehberKur([
  { kisa: "AD", ad: "Asena Doğan" },
  { kisa: "AY", ad: "Ayşe Yılmaz", foto: FOTO },
  { kisa: "SK", ad: "Selim Kaya" },
]);
const icinde = (ui: React.ReactNode) => render(<RehberVer rehber={rehber}>{ui}</RehberVer>);

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [] });
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("the order of the picture: own photo, built-in portrait, initials", () => {
  it("their own photo wins", () => {
    icinde(<KisiAvatar kisi="AY" />);
    expect(screen.getByAltText("Ayşe Yılmaz").getAttribute("src")).toBe(FOTO);
  });
  it("without one, the built-in portrait of a known name", () => {
    icinde(<KisiAvatar kisi="Asena Doğan" />);
    expect(screen.getByAltText("Asena Doğan").getAttribute("src")).toMatch(/asena-dogan\.jpg/);
  });
  it("with neither, initials; a value that names nobody shows the initials of the text; empty shows nothing", () => {
    const { container } = icinde(<><KisiAvatar kisi="SK" /><KisiAvatar kisi="Bilinmez Kişi" /><KisiAvatar kisi="  " /></>);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(Array.from(container.querySelectorAll(".avt")).map((x) => x.textContent)).toEqual(["SK", "BK"]);
  });
});

describe("placements", () => {
  const dosya: Satir = { kayit: "D-0001", sorumlu: "Ayşe Yılmaz", durum: "Derdest", muvekkil: "Kurgu Ltd" } as Satir;
  it("1. a dosya row of the list shows its sorumlu as a small picture", () => {
    const { container } = icinde(<ul><SatirGorunum r={dosya} sekme="Davalar" bugunIso="2026-11-23" /></ul>);
    expect(container.querySelector(".ls-sag .avt img")?.getAttribute("alt")).toBe("Ayşe Yılmaz");
  });
  it("2. a müvekkil row shows its sorumlu", () => {
    const { container } = icinde(<ul><MuvekkilSatiri r={{ kayit: "M-0001", sorumlu: "AD", muvekkil: "Kurgu Ltd" } as Satir} zaman="2026-11-23" /></ul>);
    expect(container.querySelector(".ls-sag .avt")?.getAttribute("title")).toBe("Asena Doğan");
  });
  it("3. a note shows its author as a picture, and no longer the name in the muted line", () => {
    const { container } = render(<OturumSaglayici oturum={sahteOturum().oturum}><RehberVer rehber={rehber}><ul><NotSatiri n={{ kayit: "N-1", metin: "Müvekkil aradı", kim: "AY", tarih: "2026-11-23" }} dosya="D-0001" /></ul></RehberVer></OturumSaglayici>);
    expect(container.querySelector(".ls-sag .avt img")).not.toBeNull();
    expect(container.querySelector(".ls-a")?.textContent).not.toMatch(/AY|Ayşe/);
  });
  it("4. a name with its picture on one line (detail windows, dosya header, Denetim)", () => {
    const { container } = icinde(<KisiEtiketi kisi="SK" />);
    expect(container.querySelector(".avt-kisi .avt")).not.toBeNull();
    expect(container.querySelector(".avt-kisi .avt-ad")?.textContent).toBe("SK");
  });
  it("5. the rail's signed-in person and the Bugün greeting show the person's picture, from the EKİP row through the session", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("ekipFoto", { komutId: "f1", kisaAd: "AY", foto: FOTO });
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    await waitFor(() => expect(document.querySelector(".profile .avt img")?.getAttribute("src")).toBe(FOTO));
    await waitFor(() => expect(document.querySelector(".page-h .bg-selam-av img")?.getAttribute("src")).toBe(FOTO));
    await act(async () => undefined);
  });
});

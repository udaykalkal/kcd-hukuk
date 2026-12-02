// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazeteGetir } from "../../../servis/gazete";
import { Gundem, GundemSatiri } from "./Gundem";
import { GUNDEM_BOS, gundemPenceresi, sonIkiHaftaGunleri } from "./gundem14";

vi.mock("../../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../../servis/gazete")>()), gazeteGetir: vi.fn() }));

const madde = (id: string, baslik: string, bolum: "Yargı" | "Yürütme ve idare" = "Yürütme ve idare") => ({ id, tarih: "2026-11-23", baslik, bolum, tur: bolum === "Yargı" ? "Karar" : "Yönetmelik", konular: [] });

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [madde("a", "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği"), madde("b", "İcra ve İflas Kanununda Değişiklik"), madde("c", "Anayasa Mahkemesi Kararı", "Yargı")] });
});
afterEach(cleanup);

describe("Hukuk › Gündem", () => {
  it("20-UB-09 (replaces the old list of all of the day titles): lists only the titles that concern the office, in the order Bugün reads them, under the day; no title wears a badge without a file match", async () => {
    render(<Gundem okuma={null} simdi={new Date("2026-11-23T07:00:00Z")} />);
    const liste = await screen.findAllByRole("listitem");
    expect(liste.map((x) => x.textContent ?? "").map((t) => (t.includes("Anayasa") ? 0 : t.includes("İcra") ? 1 : 2))).toEqual([0, 1]);
    expect(screen.queryByText(/Üniversitesi/)).toBeNull(); // not about a law office: not listed
    expect(screen.getByText("23.11.2026")).toBeTruthy();
    for (const l of liste) expect(within(l).queryByText("İlgili olabilir")).toBeNull();
    expect(screen.queryByText(/Büroyu ilgilendirebilir/)).toBeNull();
  });

  it("19-UB-03: a real match gives the badge and at most three files as links, in plain words", () => {
    render(<ul><GundemSatiri m={madde("a", "İcra ve İflas Kanununda Değişiklik")} ilgili={["D-0001", "D-0002", "D-0003", "D-0004"]} /><GundemSatiri m={madde("b", "Kira yönetmeliği")} ilgili={[]} /></ul>);
    const [ilk, ikinci] = screen.getAllByRole("listitem") as [HTMLElement, HTMLElement];
    expect(within(ilk).getByText("İlgili olabilir")).toBeTruthy();
    expect(within(ilk).getByText(/İlgili olabilecek dosyalar:/)).toBeTruthy();
    expect(within(ilk).getAllByRole("link").filter((a) => (a.getAttribute("href") ?? "").startsWith("#dosyalar")).map((a) => a.textContent)).toEqual(["D-0001", "D-0002", "D-0003"]);
    expect(within(ikinci).queryByText("İlgili olabilir")).toBeNull();
    expect(within(ikinci).queryByText(/İlgili olabilecek dosyalar/)).toBeNull();
  });

  it("'Tümü' lists the same links: each row opens the document (or the day's issue) in a new tab with no referrer", async () => {
    vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [{ ...madde("a", "İcra ve İflas Kanununda Değişiklik"), url: "https://www.resmigazete.gov.tr/eskiler/2026/11/20261123-2.htm" }, madde("b", "Kira yönetmeliği"), { ...madde("c", "Başka kaynak yönetmeliği"), url: "javascript:alert(1)" }] });
    render(<Gundem okuma={null} simdi={new Date("2026-11-23T07:00:00Z")} />);
    const baglantilar = await screen.findAllByRole("link");
    const href = (ad: RegExp) => baglantilar.find((a) => ad.test(a.getAttribute("aria-label") ?? ""))?.getAttribute("href");
    expect(href(/İcra ve İflas/)).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123-2.htm");
    expect(href(/Kira yönetmeliği/)).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123.htm");
    for (const a of baglantilar) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });
});

describe("20-UB-09: today and the last 14 days, nothing older (injected clock)", () => {
  const simdi = new Date("2026-12-02T07:00:00Z");
  const gunMadde = (gun: string) => ({ ...madde(`m-${gun}`, `İcra ve İflas Kanununda Değişiklik (${gun})`), tarih: gun });

  it("the window is exactly the fourteen days ending today, newest first", () => {
    const gunler = sonIkiHaftaGunleri("2026-12-02");
    expect(gunler).toHaveLength(14);
    expect(gunler[0]).toBe("2026-12-02");
    expect(gunler[13]).toBe("2026-11-19");
  });

  it("days outside the window and from the future are dropped, whatever the service sent; days with nothing for a law office are left out", () => {
    const g = (gun: string, ...b: string[]) => ({ gun, maddeler: b.map((x) => gunMadde(x)).map((m) => ({ ...m, baslik: m.baslik })) });
    const sonuc = gundemPenceresi([g("2026-11-18", "2026-11-18"), g("2026-11-19", "2026-11-19"), g("2026-12-02", "2026-12-02"), g("2026-12-03", "2026-12-03"), { gun: "2026-12-01", maddeler: [madde("u", "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği")] }], "2026-12-02");
    expect(sonuc.map((x) => x.gun)).toEqual(["2026-12-02", "2026-11-19"]);
  });

  it("the page asks for the fourteen days, shows each day that has titles under its date (newest first) and nothing older", async () => {
    vi.mocked(gazeteGetir).mockImplementation(async (gun: string) => ({ ok: true, tarih: gun, maddeler: gun === "2026-12-02" || gun === "2026-11-20" || gun === "2026-11-10" ? [gunMadde(gun)] : [] }));
    render(<Gundem okuma={null} simdi={simdi} />);
    expect(await screen.findByText("02.12.2026")).toBeTruthy();
    expect(screen.getByText("20.11.2026")).toBeTruthy();
    expect(screen.queryByText("10.11.2026")).toBeNull();
    expect(vi.mocked(gazeteGetir).mock.calls.map((c) => c[0]).sort()).toEqual(sonIkiHaftaGunleri("2026-12-02").sort());
    const basliklar = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent ?? "").filter((x) => /^\d{2}\.\d{2}\.\d{4}$/.test(x));
    expect(basliklar).toEqual(["02.12.2026", "20.11.2026"]);
  });

  it("with nothing in two weeks: one line", async () => {
    vi.mocked(gazeteGetir).mockImplementation(async (gun: string) => ({ ok: true, tarih: gun, maddeler: [] }));
    render(<Gundem okuma={null} simdi={simdi} />);
    expect(await screen.findByText(GUNDEM_BOS)).toBeTruthy();
  });
});

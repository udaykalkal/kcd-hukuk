// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazeteGetir } from "../../../servis/gazete";
import { Gundem, GundemSatiri } from "./Gundem";

vi.mock("../../../servis/gazete", async (asil) => ({ ...(await asil<typeof import("../../../servis/gazete")>()), gazeteGetir: vi.fn() }));

const madde = (id: string, baslik: string, bolum: "Yargı" | "Yürütme ve idare" = "Yürütme ve idare") => ({ id, tarih: "2026-11-23", baslik, bolum, tur: bolum === "Yargı" ? "Karar" : "Yönetmelik", konular: [] });

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [madde("a", "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği"), madde("b", "İcra ve İflas Kanununda Değişiklik"), madde("c", "Anayasa Mahkemesi Kararı", "Yargı")] });
});
afterEach(cleanup);

describe("Hukuk › Gündem", () => {
  it("lists all of the day's titles in the order Bugün reads them; with no file matching, no title wears a badge", async () => {
    render(<Gundem okuma={null} simdi={new Date("2026-11-23T07:00:00Z")} />);
    const liste = await screen.findAllByRole("listitem");
    expect(liste.map((x) => x.textContent ?? "").map((t) => (t.includes("Anayasa") ? 0 : t.includes("İcra") ? 1 : 2))).toEqual([0, 1, 2]);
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
    expect(href(/Başka kaynak/)).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261123.htm");
    for (const a of baglantilar) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });
});

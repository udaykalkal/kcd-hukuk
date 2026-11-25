// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gazeteGetir } from "../../../servis/gazete";
import { Gundem } from "./Gundem";

vi.mock("../../../servis/gazete", () => ({ gazeteGetir: vi.fn() }));

const madde = (id: string, baslik: string, bolum: "Yargı" | "Yürütme ve idare" = "Yürütme ve idare") => ({ id, tarih: "2026-11-23", baslik, bolum, tur: bolum === "Yargı" ? "Karar" : "Yönetmelik", konular: [] });

beforeEach(() => {
  vi.mocked(gazeteGetir).mockResolvedValue({ ok: true, tarih: "2026-11-23", maddeler: [madde("a", "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği"), madde("b", "İcra ve İflas Kanununda Değişiklik"), madde("c", "Anayasa Mahkemesi Kararı", "Yargı")] });
});
afterEach(cleanup);

describe("Hukuk › Gündem", () => {
  it("lists all of the day's titles in the order Bugün reads them, the office's own marked", async () => {
    render(<Gundem okuma={null} simdi={new Date("2026-11-23T07:00:00Z")} />);
    const liste = await screen.findAllByRole("listitem");
    expect(liste.map((x) => x.textContent ?? "").map((t) => (t.includes("Anayasa") ? 0 : t.includes("İcra") ? 1 : 2))).toEqual([0, 1, 2]);
    expect(within(liste[0] as HTMLElement).getByText("Büroyu ilgilendirebilir")).toBeTruthy();
    expect(within(liste[1] as HTMLElement).getByText("Büroyu ilgilendirebilir")).toBeTruthy();
    expect(within(liste[2] as HTMLElement).queryByText("Büroyu ilgilendirebilir")).toBeNull();
  });
});

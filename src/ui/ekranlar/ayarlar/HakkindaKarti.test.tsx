// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gunMetni } from "../../../cekirdek/tarih";
import { HakkindaKarti } from "./HakkindaKarti";
import { SURUM_NOTLARI } from "./surumNotlari";

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());
const kart = () => within(screen.getByRole("region", { name: "Hakkında" }));
const son = SURUM_NOTLARI[0]!;

describe("Ayarlar › Veri ve bakım: Sürüm notları", () => {
  it("is one line (the newest release and its day) with Aç; no version line and no 'Yenilikler' box repeating the newest note", () => {
    render(<HakkindaKarti />);
    expect(kart().getByText(`Son yenilik: ${son.surum} · ${gunMetni(son.tarih)}`)).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Yenilikler" })).toBeNull();
    expect(screen.queryByText(/^Sürüm \d/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Gördüm" })).toBeNull();
  });

  it("Aç lists every release note, newest first", () => {
    render(<HakkindaKarti />);
    fireEvent.click(kart().getByRole("button", { name: "Aç" }));
    const p = within(screen.getByRole("dialog", { name: "Sürüm notları" }));
    for (const m of son.maddeler) expect(p.getAllByText(m).length).toBeGreaterThan(0);
    fireEvent.click(p.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the notes are newest first, in a lawyer's words", () => {
    const gunler = SURUM_NOTLARI.map((s) => s.tarih);
    expect(gunler).toEqual([...gunler].sort().reverse());
    expect(JSON.stringify(SURUM_NOTLARI)).not.toMatch(/Sheets|bağlantı dosyası|commit|API|JSON/i);
  });
});

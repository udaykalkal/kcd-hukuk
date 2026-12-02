// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GenelSekmesi } from "./MuvekkilGenel";
import { muvekkilOzeti } from "./MuvekkilVeri";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";

afterEach(cleanup);
const DAVA = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "KARŞI TARAF", "MAHKEME", "ESAS NO"];
const okuma: OfisIzgara = { davalar: [DAVA, ["D-0001", "Kurgu Ltd", "M-0001", "Derdest", "Çelikler Alüminyum-Plastik", "Ankara 3. Asliye Hukuk", "2026/11"]], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [["KCD NO", "AD / UNVAN"], ["M-0001", "Kurgu Ltd"]], durusmalar: [] };

describe("19-UA-08 a file title on the client page", () => {
  it("shows the other side's name without a leading dash", () => {
    render(<GenelSekmesi ozet={muvekkilOzeti(okuma, "M-0001", "2026-11-23")} mali={null} ozetleri={null} simdi={new Date("2026-11-23T12:00:00Z")} onSekme={() => undefined} />);
    const satir = screen.getByRole("list", { name: "Süren dosyalar" });
    expect(satir.textContent).toContain("Çelikler Alüminyum-Plastik");
    expect(satir.textContent).not.toMatch(/[–-]\s*Çelikler/);
  });
});

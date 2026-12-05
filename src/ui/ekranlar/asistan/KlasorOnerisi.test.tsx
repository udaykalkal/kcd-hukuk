// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { OnerilenBelge } from "../../../alan/asistan/sorgular";
import { KlasorOnerisi } from "./KlasorOnerisi";

afterEach(cleanup);

const belgeler: OnerilenBelge[] = Array.from({ length: 8 }, (_, i) => ({
  id: `b${i + 1}`,
  ad: `Belge ${i + 1}.pdf`,
  tarih: `2026-11-${String(i + 10).padStart(2, "0")}`,
  katman: 1,
}));
const hepsi = new Set(belgeler.map((b) => b.id));

describe("2.35 Y1: KlasorOnerisi remaining document notice", () => {
  it("shows collapsed header count, then shows the sentence once when expanded", () => {
    render(<KlasorOnerisi belgeler={belgeler} secili={hepsi} onDegis={() => {}} kapali={false} kalan={3} />);
    const baslik = screen.getByRole("button");
    expect(baslik.textContent).toContain("Dosya klasöründen 8 belge okunacak · 3 belge daha var");
    expect(screen.queryByText("Klasörde 3 belge daha var. Gerekirse ＋ ile ekleyin.")).toBeNull();
    fireEvent.click(baslik);
    expect(baslik.textContent).not.toContain("3 belge daha var");
    expect(screen.getAllByText("Klasörde 3 belge daha var. Gerekirse ＋ ile ekleyin.")).toHaveLength(1);
  });

  it("shows no extra sentence when kalan is 0", () => {
    render(<KlasorOnerisi belgeler={belgeler.slice(0, 3)} secili={new Set(["b1", "b2", "b3"])} onDegis={() => {}} kapali={false} kalan={0} acik />);
    expect(screen.queryByText(/belge daha var/)).toBeNull();
  });
});

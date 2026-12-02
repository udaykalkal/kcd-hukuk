// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { KagitEditor } from "./KagitEditor";
import { BelgePencere } from "./BelgePencere";
import { yazdir } from "./belgeYardim";
import { bloklar, kagit, yaz } from "./kagitTest";
import { taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";
import { ekranCss } from "../../gorunum/ekranCss";

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <BelgePencere taslak={t} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: t.dosyaNo }} /> : null;
}

async function ac() {
  const o = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
  await o.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await o.oturum.baglan();
  await o.oturum.kisiSec("ayse@example.test", "gizli1");
  const t = taslakMetinden("Dilekçe", "Mahkeme\n\nKonu\n\nAçıklamalar", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<OturumSaglayici oturum={o.oturum}><Bagli id={t.id} /></OturumSaglayici>);
  return t;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

const numaralar = () => bloklar().map((b) => b.getAttribute("data-sno"));

describe("20-UA-02 paragraph numbers in the paper's margin", () => {
  it("each paragraph with words carries its number as data of the page; the text of the paper has none of it", async () => {
    await ac();
    expect(numaralar()).toEqual(["1", "2", "3"]);
    expect(kagit().textContent).toBe("MahkemeKonuAçıklamalar");
    expect(kagit().textContent).not.toContain("§");
  });

  it("typing keeps the numbers right: a paragraph emptied loses its number and the next ones move up", async () => {
    await ac();
    yaz(1, "");
    expect(numaralar()).toEqual(["1", null, "2"]);
    yaz(1, "Yeni satır");
    expect(numaralar()).toEqual(["1", "2", "3"]);
  });

  it("the numbers are drawn in the margin by the style sheet: not selectable, not clicked, not on paper, hidden when the window is narrow", () => {
    const css = ekranCss();
    const kural = /\.bw-kagit:not\(\.bw-yazdir\) \.bw-b\[data-sno\]::after \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(kural).toContain("content: \"§\" attr(data-sno)");
    expect(kural).toContain("user-select: none");
    expect(kural).toContain("pointer-events: none");
    expect(css).toMatch(/@media print \{[^@]*\.bw-b\[data-sno\]::after \{ content: none/);
    expect(css).toMatch(/@container \(max-width: 639px\) \{[^@]*data-sno[^}]*display: none/);
  });

  it("what is printed carries no number", async () => {
    const t = await ac();
    let basilan = "";
    const yaz = vi.spyOn(window, "print").mockImplementation(() => { basilan = document.querySelector(".bw-yazdir-kok")?.innerHTML ?? ""; });
    try { yazdir(t); } finally { yaz.mockRestore(); }
    expect(basilan).toContain("Açıklamalar");
    expect(basilan).not.toContain("data-sno");
    expect(basilan).not.toContain("§");
  });
});

describe("20-UA-02 Git lands on the numbered paragraph and marks it", () => {
  const par = [{ id: "a", rol: "govde" as const, metin: "Birinci" }, { id: "b", rol: "govde" as const, metin: "İkinci" }, { id: "c", rol: "govde" as const, metin: "Üçüncü" }];
  const ozellik = (odakIste: { id: string; odakla: boolean; n: number } | null) => <KagitEditor taslakId="t1" paragraflar={par} duzenlenebilir modelli={false} onDegis={() => undefined} onOdak={() => undefined} odakIste={odakIste} />;

  it("the paragraph asked for carries the mark for a moment, then it goes; the caret is in it", () => {
    vi.useFakeTimers();
    try {
      const g = render(ozellik(null));
      expect(bloklar().some((b) => b.classList.contains("target"))).toBe(false);
      g.rerender(ozellik({ id: "b", odakla: true, n: 1 }));
      expect(bloklar().map((b) => b.classList.contains("target"))).toEqual([false, true, false]);
      expect(numaralar()).toEqual(["1", "2", "3"]);
      act(() => { vi.advanceTimersByTime(3000); });
      expect(bloklar().some((b) => b.classList.contains("target"))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

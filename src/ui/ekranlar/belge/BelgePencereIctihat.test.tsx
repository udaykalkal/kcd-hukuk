// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ictihatSahte } from "../../../servis/ictihat";
import { BelgePencere } from "./BelgePencere";
import { odakla } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const KUNYE = "3. Hukuk Dairesi · 2025/10 E., 2026/5 K. · 12.01.2026";

function Bagli({ id, ictihat }: { id: string; ictihat: ReturnType<typeof ictihatSahte> }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo }} ictihat={ictihat} />;
}

const metinler = (id: string) => (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);

async function karariAc() {
  const f = ictihatSahte();
  await f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  const t = taslakMetinden("Cevap dilekçesi", "Birinci paragraf\n\nİkinci paragraf\n\nÜçüncü paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<Bagli id={t.id} ictihat={f} />);
  return t.id;
}

async function pencereAcVeKarar() {
  fireEvent.click(screen.getByRole("button", { name: "⋯" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "İçtihat" }));
  const pencere = await screen.findByRole("dialog", { name: "İçtihat" });
  fireEvent.change(within(pencere).getByLabelText("Ne arıyorsunuz"), { target: { value: "kira bedelinin" } });
  fireEvent.click(within(pencere).getByRole("button", { name: "Ara" }));
  const liste = await within(pencere).findByRole("list", { name: "Sonuçlar" });
  fireEvent.click(within(liste).getAllByRole("button", { name: "Kararı aç" })[0]!);
  await within(pencere).findByText(/kiracının itirazı yerindedir/, { selector: ".ic-metin" });
  return pencere;
}

/** A selection of the browser, stubbed: the words and the node they sit in. */
function secimKoy(metin: string, dugum: Node | null) {
  vi.spyOn(window, "getSelection").mockReturnValue({ isCollapsed: metin === "", anchorNode: dugum, focusNode: dugum, toString: () => metin } as unknown as Selection);
  act(() => {
    document.dispatchEvent(new Event("selectionchange"));
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
  vi.restoreAllMocks();
});

describe("İçtihat from the document window", () => {
  it("Dilekçeye ekle is disabled until words of the decision are selected, then adds the verbatim paragraph and closes the window", async () => {
    const id = await karariAc();
    const pencere = await pencereAcVeKarar();
    const ekle = within(pencere).getByRole("button", { name: "Dilekçeye ekle" }) as HTMLButtonElement;
    expect(ekle.disabled).toBe(true);
    expect(ekle.title).toBe("Önce karardan bir bölüm seçin");
    // a selection outside the decision text does not count
    secimKoy("başka yerden", document.body);
    expect((within(pencere).getByRole("button", { name: "Dilekçeye ekle" }) as HTMLButtonElement).disabled).toBe(true);
    const metin = pencere.querySelector("[data-karar-metni]")!;
    secimKoy("  Kira bedelinin tespiti\n davasında   kiracının itirazı yerindedir. ", metin);
    const etkin = within(pencere).getByRole("button", { name: "Dilekçeye ekle" }) as HTMLButtonElement;
    // the button follows the selection after the page hears of it; on a slow machine that is not the same instant
    await waitFor(() => expect(etkin.disabled).toBe(false), { timeout: 5000 });
    fireEvent.click(etkin);
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci paragraf", "Üçüncü paragraf", `${KUNYE}: “Kira bedelinin tespiti davasında kiracının itirazı yerindedir.”`]);
    expect(screen.queryByRole("dialog", { name: "İçtihat" })).toBeNull();
    const yeniId = taslakBul(id)!.paragraflar[3]!.id;
    expect(vi.mocked(Element.prototype.scrollIntoView)).toHaveBeenCalled();
    expect(document.getElementById(`bw-${id}-${yeniId}`)).toBeTruthy();
  });

  it("goes after the paragraph that was last focused", async () => {
    const id = await karariAc();
    odakla("Birinci paragraf");
    const pencere = await pencereAcVeKarar();
    secimKoy("itirazı yerindedir", pencere.querySelector("[data-karar-metni]"));
    // the window may not be listening yet the instant its text appears (a loaded full run): the browser says it again
    await waitFor(() => {
      document.dispatchEvent(new Event("selectionchange"));
      expect((within(pencere).getByRole("button", { name: "Dilekçeye ekle" }) as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(within(pencere).getByRole("button", { name: "Dilekçeye ekle" }));
    const m = metinler(id);
    expect(m.slice(0, 2)).toEqual(["Birinci paragraf", `${KUNYE}: “itirazı yerindedir”`]);
    expect(m).toHaveLength(4);
  });
});

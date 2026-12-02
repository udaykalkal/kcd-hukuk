// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KomutYaniti } from "../../oturum/komutKos";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici, useBildirim } from "../kancalar";
import { KomutBildirimi } from "./KomutBildirimi";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ky = (yanit: KomutYaniti["yanit"], geriAlinabilir = false): KomutYaniti => ({ yanit, uyarilar: [], etkinlik: "Görev eklendi · G-0001", geriAlinabilir });

function Koy({ yanit, geriAlinabilir }: { yanit: KomutYaniti["yanit"]; geriAlinabilir: boolean }) {
  const { koy } = useBildirim();
  return <button type="button" onClick={() => koy({ komutId: "k1", ad: "gorevEkle", yaniti: ky(yanit, geriAlinabilir), geri: false })}>goster</button>;
}

function ac(yanit: KomutYaniti["yanit"], geriAlinabilir = false) {
  const t = sahteOturum();
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Koy yanit={yanit} geriAlinabilir={geriAlinabilir} />
      <KomutBildirimi />
    </OturumSaglayici>,
  );
  fireEvent.click(screen.getByText("goster"));
}

const gorunuyor = () => screen.queryByLabelText("Komut sonucu") !== null;

describe("the notice closes itself", () => {
  it("a success notice goes after 6 seconds (the one clock of every notice)", () => {
    ac({ durum: "yazildi", komutId: "k1" });
    expect(gorunuyor()).toBe(true);
    act(() => void vi.advanceTimersByTime(5900));
    expect(gorunuyor()).toBe(true);
    act(() => void vi.advanceTimersByTime(200));
    expect(gorunuyor()).toBe(false);
  });

  it("a success notice that carries Geri al stays 20 seconds", () => {
    ac({ durum: "yazildi", komutId: "k1" }, true);
    expect(screen.queryByRole("button", { name: "Geri al" })).not.toBeNull();
    act(() => void vi.advanceTimersByTime(19900));
    expect(gorunuyor()).toBe(true);
    act(() => void vi.advanceTimersByTime(200));
    expect(gorunuyor()).toBe(false);
  });

  it("waits while the pointer is over it and starts again when it leaves", () => {
    ac({ durum: "yazildi", komutId: "k1" });
    const kutu = screen.getByLabelText("Komut sonucu");
    fireEvent.mouseEnter(kutu);
    act(() => void vi.advanceTimersByTime(30000));
    expect(gorunuyor()).toBe(true);
    fireEvent.mouseLeave(kutu);
    act(() => void vi.advanceTimersByTime(8100));
    expect(gorunuyor()).toBe(false);
  });

  it("waits while focus is inside it", () => {
    ac({ durum: "yazildi", komutId: "k1" });
    fireEvent.focus(screen.getByRole("button", { name: "Kapat" }));
    act(() => void vi.advanceTimersByTime(30000));
    expect(gorunuyor()).toBe(true);
  });

  it("a refusal stays until closed", () => {
    ac({ durum: "reddedildi", kod: "zorunlu_alan" });
    act(() => void vi.advanceTimersByTime(60000));
    expect(gorunuyor()).toBe(true);
  });

  it("a waiting notice stays until closed", () => {
    ac({ durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" });
    act(() => void vi.advanceTimersByTime(60000));
    expect(gorunuyor()).toBe(true);
  });
});

describe("a notice about a wait that has ended", () => {
  it("says it is saved once the command is written, and then goes", () => {
    const t = sahteOturum();
    let yazildi = false;
    const oturum = { ...t.oturum, yazildiMi: () => yazildi };
    const agac = () => (
      <OturumSaglayici oturum={oturum}>
        <Koy yanit={{ durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" }} geriAlinabilir={false} />
        <KomutBildirimi />
      </OturumSaglayici>
    );
    const g = render(agac());
    fireEvent.click(screen.getByText("goster"));
    expect(screen.getByLabelText("Komut sonucu").textContent).toContain("Yazılamadı, listeye alındı");
    yazildi = true;
    g.rerender(agac());
    expect(screen.getByLabelText("Komut sonucu").textContent).toContain("Kaydedildi");
    act(() => void vi.advanceTimersByTime(8100));
    expect(gorunuyor()).toBe(false);
  });
});

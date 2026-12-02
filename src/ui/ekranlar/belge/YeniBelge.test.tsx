// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { KagitDosya } from "../../../alan/belge/sorgular";
import { YeniBelge, YeniBelgeFormu } from "./YeniBelge";
import { taslakBul, taslaklariTemizle } from "./taslakDurum";

afterEach(() => {
  cleanup();
  taslaklariTemizle();
});

const DAVA: KagitDosya = { tur: "dava", kayitNo: "D-0001", merci: "Ankara 3. Asliye Hukuk Mahkemesi", esas: "2026/1", konu: "Alacak", muvekkil: "Ayşe Yılmaz", sifat: "davacı", karsi: "Ali Veli", sorumlu: "Av. Can" };
const ICRA: KagitDosya = { ...DAVA, tur: "icra", kayitNo: "I-0001" };
const formu = (dosya: KagitDosya | null, onAc = vi.fn()) =>
  render(<YeniBelgeFormu dosya={dosya} zaman="2026-11-26T08:00:00Z" kim="AY" onAc={onAc} onBitti={() => undefined} onKapat={() => undefined} />);
const baslat = () => screen.getByRole("button", { name: "Taslağı başlat" }) as HTMLButtonElement;
const sec = (ad: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${ad}`) }));

describe("Yeni › Belge: the Tür list", () => {
  it("before a dosya is chosen all eight kinds show, under four headings, each with its one line; nothing is chosen", () => {
    formu(null);
    for (const g of ["Dava", "İcra", "Soruşturma", "Her dosyada"]) expect(screen.getByText(g, { selector: ".belge-grup" })).toBeTruthy();
    expect(screen.getAllByRole("button", { pressed: false }).filter((b) => b.classList.contains("tpl"))).toHaveLength(13);
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(screen.queryByText("Ofis şablonu")).toBeNull();
    // 19-F1-05 (point 9): a kind's description shows only on the chosen card, not under every card
    expect(screen.queryByText(/Hiçbir iskelet yok/)).toBeNull();
  });

  it("an icra dosya shows only the kinds that apply to it", () => {
    formu(ICRA);
    expect(screen.getByRole("button", { name: /^İtiraz dilekçesi/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Beyan dilekçesi/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Dava dilekçesi/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Soruşturma dilekçesi/ })).toBeNull();
  });

  it("says that office templates live in the Şablonlar tab", () => {
    formu(DAVA);
    expect(screen.getByText("Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür")).toBeTruthy();
  });
});

describe("Yeni › Belge: when the button is enabled, and what is said when it is not", () => {
  it("with nothing chosen the button is dimmed and the line asks for the kind first", () => {
    formu(DAVA);
    expect(baslat().disabled).toBe(true);
    expect(screen.getByText("Önce belge türünü seçin.")).toBeTruthy();
  });

  it("a kind that needs a dosya, without a dosya: the line says so", () => {
    formu(null);
    sec("Dava dilekçesi");
    expect(baslat().disabled).toBe(true);
    expect(screen.getByText("Bu tür için önce hangi dosya olduğunu seçin.")).toBeTruthy();
  });

  it("a kind that needs no dosya starts without one; the dosya is marked isteğe bağlı", () => {
    const onAc = vi.fn();
    formu(null, onAc);
    sec("İhtarname");
    expect(screen.getByText(/Dosya \(isteğe bağlı\)/)).toBeTruthy();
    expect(baslat().disabled).toBe(false);
    fireEvent.click(baslat());
    expect(onAc).toHaveBeenCalledTimes(1);
    const t = taslakBul(onAc.mock.calls[0]?.[0] as string);
    expect(t?.sablon).toBe("İhtarname");
    expect(t?.paragraflar[0]?.metin).toBe("İHTARNAME");
  });

  it("the short instruction is optional: empty starts from the dosya facts, with no error", () => {
    const onAc = vi.fn();
    formu(DAVA, onAc);
    sec("Cevap dilekçesi");
    expect(baslat().disabled).toBe(false);
    fireEvent.click(baslat());
    expect(screen.queryByText("Kısa bir talimat yazın.")).toBeNull();
    const t = taslakBul(onAc.mock.calls[0]?.[0] as string);
    expect(t?.sablon).toBe("Cevap dilekçesi");
    expect(t?.oneri).toBeUndefined();
    expect(t?.paragraflar.map((p) => p.metin).join("\n")).toContain("CEVAPLARIMIZ");
  });

  it("a typed instruction still becomes a proposal", () => {
    const onAc = vi.fn();
    formu(DAVA, onAc);
    sec("Dava dilekçesi");
    fireEvent.change(screen.getByLabelText("Kısa talimat"), { target: { value: "Alacak davası" } });
    fireEvent.click(baslat());
    expect(taslakBul(onAc.mock.calls[0]?.[0] as string)?.oneri?.yeni).toBe("Alacak davası");
  });

  it("changing the dosya so the chosen kind no longer applies un-chooses it", () => {
    const { rerender } = formu(DAVA);
    sec("Dava dilekçesi");
    expect(baslat().disabled).toBe(false);
    rerender(<YeniBelgeFormu dosya={ICRA} zaman="2026-11-26T08:00:00Z" kim="AY" onAc={() => undefined} onBitti={() => undefined} onKapat={() => undefined} />);
    expect(baslat().disabled).toBe(true);
    expect(screen.getByText("Önce belge türünü seçin.")).toBeTruthy();
  });
});

describe("Yeni belge on the dosya page", () => {
  it("lists the kinds of that dosya, enables the button only after a choice, and opens the draft", () => {
    const onAc = vi.fn();
    render(<YeniBelge dosya={DAVA} zaman="2026-11-26T08:00:00Z" kim="AY" onKapat={() => undefined} onAc={onAc} />);
    const d = screen.getByRole("dialog", { name: "Yeni belge" });
    const dugme = within(d).getByRole("button", { name: "Taslağı aç" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    expect(within(d).queryByRole("button", { name: /^İtiraz dilekçesi/ })).toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: /^Boş sayfa/ }));
    expect(dugme.disabled).toBe(false);
    fireEvent.click(dugme);
    expect(taslakBul(onAc.mock.calls[0]?.[0] as string)?.paragraflar).toEqual([{ id: "p1", rol: "govde", metin: "" }]);
  });
});

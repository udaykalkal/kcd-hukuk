// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { istekAnla } from "../../../alan/asistan/sorgular";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { sohbetDeposu } from "../belge/sohbetDurum";
import { adliParagrafBaglami } from "../belge/paragrafHedefi";
import { AsistanKonusma } from "./AsistanKonusma";
import type { AcikTaslak } from "./konusmaTipleri";

beforeEach(() => { localStorage.clear(); sohbetDeposu.temizle(); });
afterEach(cleanup);

const PAR = [{ id: "a", metin: "Birinci kurgu paragraf." }, { id: "b", metin: "" }, { id: "c", metin: "İkinci kurgu paragraf, oldukça uzun." }, { id: "d", metin: "Son kurgu paragraf." }];

async function kur(secilen = "", yanit = "Kısa kurgu paragraf.") {
  const istemler: string[] = [];
  const uygula = vi.fn(() => true);
  const taslak: AcikTaslak = {
    baglam: () => ({ ad: "Kurgu dilekçe", metin: PAR.map((p) => p.metin).join("\n"), secilen, kayitliSurum: 0, hedef: { belge: "b1", surum: 0, secim: { bas: { p: 0, o: 0 }, son: { p: 0, o: 0 } } }, paragraflar: PAR }),
    uygula,
    geriAl: () => true,
    git: vi.fn(),
  };
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (i: string) => (istemler.push(i), { text: yanit, model: "sahte" }) } });
  const AN = new Date("2026-12-04T09:00:00Z");
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma yer="belge" simdi={AN} onBelgeAc={() => undefined} taslak={taslak} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  await waitFor(() => expect(t.oturum.al().magaza).not.toBeNull());
  await screen.findByLabelText("Asistana yazın");
  // the box is drawn anew once the conversation starts: always look it up
  const kutuSimdi = () => screen.getByLabelText("Asistana yazın") as HTMLTextAreaElement;
  const yaz = async (v: string) => {
    fireEvent.change(kutuSimdi(), { target: { value: v } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  };
  return { istemler, uygula, yaz, kutuSimdi };
}

const bolum = (istem: string) => istem.slice(istem.indexOf("DÜZENLENECEK SEÇİM"));

describe("editing the open paper from the box", () => {
  it("a named paragraph is sent as the part to edit, and 'Taslağa uygula' replaces exactly that paragraph", async () => {
    const s = await kur();
    await s.yaz("2. paragrafı kısalt");
    await waitFor(() => expect(s.istemler).toHaveLength(1));
    expect(s.istemler[0]).toContain("DÜZENLENECEK SEÇİM");
    expect(bolum(s.istemler[0] as string).slice(0, 200)).toContain("İkinci kurgu paragraf");
    fireEvent.click(await screen.findByRole("button", { name: "Taslağa uygula" }));
    expect(s.uygula).toHaveBeenCalledWith("Kısa kurgu paragraf.", expect.objectContaining({ secim: { bas: { p: 2, o: 0 }, son: { p: 2, o: PAR[2]!.metin.length } } }));
    expect(screen.queryByRole("button", { name: "Belge olarak aç" })).toBeNull();
  });

  it("a selection is edited when the sentence asks for a change", async () => {
    const s = await kur("Birinci kurgu paragraf.");
    await s.yaz("daha resmi yaz");
    await waitFor(() => expect(s.istemler).toHaveLength(1));
    expect(s.istemler[0]).toContain("DÜZENLENECEK SEÇİM");
    expect(await screen.findByRole("button", { name: "Taslağa uygula" })).toBeTruthy();
  });

  it("a request with no paragraph and no selection stays a question: nothing is offered for the paper", async () => {
    const s = await kur();
    await s.yaz("taslaktaki süreleri çıkar");
    await waitFor(() => expect(s.istemler).toHaveLength(1));
    expect(s.istemler[0]).not.toContain("DÜZENLENECEK SEÇİM");
    expect(screen.queryByRole("button", { name: "Taslağa uygula" })).toBeNull();
  });
});

describe("Öner beside an observation of a review", () => {
  it("puts an edit of that paragraph in the box, keeping what was typed, and the send edits that paragraph", async () => {
    const s = await kur("", "paragraf 2: 1. paragraftaki tarih burada eksik.");
    await s.yaz("taslağı gözden geçir");
    const oner = await screen.findByRole("button", { name: "Öner: paragraf 2" });
    expect(s.istemler).toHaveLength(1);
    fireEvent.change(s.kutuSimdi(), { target: { value: "kısa tut" } });
    fireEvent.click(oner);
    expect(s.kutuSimdi().value).toMatch(/^2\. paragrafı şu gözleme göre düzenle: /);
    expect(s.kutuSimdi().value).toContain("kısa tut");
    expect(s.istemler).toHaveLength(1);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await waitFor(() => expect(s.istemler).toHaveLength(2));
    expect(bolum(s.istemler[1] as string).slice(0, 200)).toContain("İkinci kurgu paragraf");
  });
});

describe("which sentences ask for an edit", () => {
  const ORTAM = { dosya: false, belgeSayisi: 0, taslak: true, secim: false, konusma: false, isler: ["duzenle", "gozden", "dilekce", "emsal", "eposta", "rapor"] };
  const isi = (y: string, o: Partial<typeof ORTAM> = {}) => istekAnla(y, { ...ORTAM, ...o })?.is ?? null;
  it("a named paragraph", () => {
    for (const y of ["3. paragrafı kısalt", "üçüncü paragrafı daha resmi yaz", "son paragrafı yumuşatır mısın", "2. paragrafa faiz talebini ekle", "ilk paragraftaki tarihi sil", "paragraf 4'ü yeniden yaz"]) expect(isi(y), y).toBe("duzenle");
  });
  it("a selection", () => {
    for (const y of ["kısalt", "bunu sadeleştir", "daha sert yaz"]) expect(isi(y, { secim: true }), y).toBe("duzenle");
  });
  it("not an edit", () => {
    for (const y of ["süreleri çıkar", "kronolojiyi çıkar", "3. paragraf nasıl kısaltılır", "3. paragraf ne diyor"]) expect(isi(y), y).not.toBe("duzenle");
    expect(isi("buradan tarihleri çıkar", { secim: true })).not.toBe("duzenle");
    expect(isi("3. paragrafı kısalt", { taslak: false })).not.toBe("duzenle");
  });
  it("with nothing selected and nothing named, a change means the whole open paper (2.32)", () => {
    for (const y of ["kısalt", "bunu ekle"]) expect(isi(y), y).toBe("duzenle");
  });
  it("a new paper can still be asked for while one is open, when the sentence says so", () => {
    expect(isi("yeni bir ihtarname hazırla")).toBe("dilekce");
    expect(isi("ihtarname hazırla")).not.toBe("dilekce");
    expect(isi("dilekçeye faiz talebini yaz")).not.toBe("dilekce");
    expect(isi("yeni delil listesini dilekçeye ekle", { secim: true })).not.toBe("dilekce");
  });
  it("two paragraphs side by side are one target (2.24); paragraphs apart or unnamed are not guessed", () => {
    const b = { secilen: "", paragraflar: PAR, hedef: { belge: "b1", surum: 0, secim: { bas: { p: 0, o: 0 }, son: { p: 0, o: 0 } } } };
    expect(adliParagrafBaglami(b, "2. ve 3. paragrafı kısalt").secilen).toBe("İkinci kurgu paragraf, oldukça uzun.\nSon kurgu paragraf.");
    expect(adliParagrafBaglami(b, "1. ve 3. paragrafı kısalt")).toBe(b);
    expect(adliParagrafBaglami(b, "paragrafları kısalt")).toBe(b);
    expect(adliParagrafBaglami(b, "9. paragrafı kısalt")).toBe(b);
    expect(adliParagrafBaglami(b, "son paragrafı kısalt").secilen).toBe("Son kurgu paragraf.");
    expect(adliParagrafBaglami({ ...b, secilen: "x" }, "2. paragrafı kısalt").secilen).toBe("x");
  });
});

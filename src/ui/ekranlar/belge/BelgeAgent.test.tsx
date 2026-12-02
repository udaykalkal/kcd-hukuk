// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import type { AcikTaslak } from "../asistan/AsistanKonusma";
import { icerikSurumu, dosyaMesajiEkle, sohbetDeposu } from "./sohbetDurum";
import { BelgePencere } from "./BelgePencere";
import { acikBelgeBolumu } from "./istemTest";
import { bloklar, sec } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslakYaz, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const AN = new Date("2026-11-23T07:00:00Z");

let sonKol: AcikTaslak | null = null;
function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} agent={{ simdi: AN, dosya: { kayitNo: "D-0118", baslik: "Alacak davası", klasor: "" } }} onKol={(k) => { sonKol = k; }} />;
}

async function ac(sample: (istem: string) => Promise<{ text: string; model: string }> = async () => ({ text: "x", model: "sahte" })) {
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample } });
  await isaretciSec(t.depo, SAHTE_BAGLANTI_DOSYASI, () => "u0", AN);
  const taslak = taslakMetinden("Cevap dilekçesi", "Birinci paragraf\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<OturumSaglayici oturum={t.oturum}><Bagli id={taslak.id} /></OturumSaglayici>);
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().modelli).toBe(true));
  return taslak.id;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sohbetDeposu.temizle();
});
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

const metinler = (id: string) => (taslakBul(id)?.paragraflar ?? []).map((p) => p.metin);

describe("the Agent in the document window", () => {
  it("is the first tab of the right panel and the window opens on it when the draft came from the Agent", async () => {
    await ac();
    expect(document.querySelector(".bw-dock")).toBeNull();
    const sekmeler = within(screen.getByRole("tablist", { name: "Belge paneli" })).getAllByRole("tab");
    expect(sekmeler.map((s) => s.textContent)).toEqual(["Asistan", "İçtihat", "Kontrol", "Sürümler"]);
    expect(sekmeler[0]?.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByLabelText("Asistana yazın")).toBeTruthy();
    // the composer knows the open document: its context line names it
    expect(document.body.textContent).toContain("Belge: Cevap dilekçesi");
  });

  it("holds the conversation of the dosya: what was said before the window opened is there", async () => {
    dosyaMesajiEkle("D-0118", { kim: "ben", metin: "Cevap yaz", at: 1 });
    dosyaMesajiEkle("D-0118", { kim: "model", metin: "Hazır cevap metni", at: 2 });
    await ac();
    expect(screen.getByText("Cevap yaz")).toBeTruthy();
    expect(screen.getByText("Hazır cevap metni")).toBeTruthy();
  });

  it("Taslağa uygula replaces the selected words, Geri al takes it back, and Sürümler names it", async () => {
    const id = await ac();
    act(() => dosyaMesajiEkle("D-0118", { kim: "model", metin: "Yeni birinci paragraf", at: 2, ek: { baslik: "Öneri", okunan: [], acilabilir: true, hedef: { belge: id, surum: icerikSurumu(taslakBul(id)!.paragraflar), secim: { bas: { p: 0, o: 0 }, son: { p: 0, o: 16 } } } } }));
    sec(1, 0);
    fireEvent.click(screen.getByRole("button", { name: "İmlece ekle" }));
    expect(metinler(id)).toEqual(["Yeni birinci paragraf", "İkinci paragraf"]);
    expect(bloklar()[0]?.textContent).toBe("Yeni birinci paragraf");
    fireEvent.click(screen.getByRole("tab", { name: "Sürümler" }));
    expect(screen.getByText(/Asistan yanıtı taslağa uygulandı/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Asistan" }));
    fireEvent.click(within(screen.getByText("Taslağa uygulandı").parentElement as HTMLElement).getByRole("button", { name: "Geri al" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinci paragraf"]);
  });

  it("with the caret in a paragraph and nothing selected, the answer goes in at the caret", async () => {
    const id = await ac();
    act(() => dosyaMesajiEkle("D-0118", { kim: "model", metin: "EK", at: 2, ek: { baslik: "Öneri", okunan: [], acilabilir: true, hedef: { belge: id, surum: icerikSurumu(taslakBul(id)!.paragraflar), secim: { bas: { p: 1, o: 6 }, son: { p: 1, o: 6 } } } } }));
    sec(0, 0);
    fireEvent.click(screen.getByRole("button", { name: "İmlece ekle" }));
    expect(metinler(id)).toEqual(["Birinci paragraf", "İkinciEK paragraf"]);
  });
});

describe("18-B-03: the review of the draft is the /gözden job of the composer", () => {
  it("/gözden with Enter sets the chip and Gönder sends the open draft once as the open document", async () => {
    const istemler: string[] = [];
    await ac(async (istem) => {
      istemler.push(istem);
      return { text: "Gözlem yok.", model: "sahte" };
    });
    const kutu = screen.getByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "/gözden" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gönder" }));
    });
    await waitFor(() => expect(istemler).toHaveLength(1));
    expect(acikBelgeBolumu(istemler[0] ?? "")).toContain("Birinci paragraf");
    expect(istemler[0]!.split("İkinci paragraf").length - 1).toBe(1);
  });
});

describe("the handle the composer gets of the open draft (lane A's message 2)", () => {
  it("its context says whether the document is on screen and whether it was filed", async () => {
    const id = await ac();
    expect(sonKol?.baglam?.()).toMatchObject({ gorunur: true, sunuldu: false });
    const t = taslakBul(id)!;
    act(() => taslakYaz({ ...t, gonderim: { kanal: "UYAP", tarih: "2026-11-22", kim: "oturum" } as never }));
    expect(sonKol?.baglam?.()).toMatchObject({ gorunur: true, sunuldu: true });
  });
});

describe("18-B-06: the handle's Git and the paragraph ids", () => {
  it("baglam() lists the paragraph ids and git(id) shows that paragraph with the caret in it", async () => {
    await ac();
    const b = sonKol?.baglam?.() as unknown as { paragraflar: { id: string; metin: string }[] };
    expect(b.paragraflar.map((p) => p.metin)).toEqual(["Birinci paragraf", "İkinci paragraf"]);
    const ikinci = b.paragraflar[1]!.id;
    act(() => (sonKol as unknown as { git(id: string): void }).git(ikinci));
    const sel = document.getSelection();
    expect(sel?.anchorNode && bloklar()[1]?.contains(sel.anchorNode)).toBe(true);
  });
});

describe("18-B-07: the selection reaches the composer in the docked window", () => {
  it("in the docked view the handle carries the selected words, which the composer's /emsal and other jobs read", async () => {
    const t = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const taslak = taslakMetinden("Cevap", "Birinci paragraf\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    let kol: AcikTaslak | null = null;
    render(<OturumSaglayici oturum={t.oturum}><BelgePencere taslak={taslak} mode="dock" simdi="2026-11-22" kim="oturum" dosyadayiz onKol={(k) => { kol = k; }} /></OturumSaglayici>);
    sec(1, 0, 1, 6);
    const b = (kol as AcikTaslak | null)?.baglam?.();
    expect(b?.secilen).toBe("İkinci");
    expect(b?.gorunur).toBe(true);
  });
});

describe("the right panel control of the document window", () => {
  it("has a header button that folds the panel to a strip with its icons, and shows it again", async () => {
    await ac();
    fireEvent.click(screen.getByRole("button", { name: "Belge panelini gizle" }));
    expect(screen.queryByLabelText("Asistana yazın")).toBeNull();
    expect(screen.getByRole("button", { name: "Kontrol" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Belge panelini göster" }));
    expect(screen.getByLabelText("Asistana yazın")).toBeTruthy();
  });
});

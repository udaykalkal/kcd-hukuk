// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { dosyaSohbetiniTemizle } from "../belge/sohbetDurum";
import { AsistanKonusma, type AcikTaslak } from "./AsistanKonusma";

const AN = new Date("2026-11-23T07:00:00Z");
const DOSYA = { kayitNo: "D-0001", baslik: "Kira", klasor: "" };

beforeEach(() => { localStorage.clear(); dosyaSohbetiniTemizle("D-0001"); });
afterEach(cleanup);

function kol(b: { secilen: string; gorunur?: boolean; sunuldu?: boolean }): AcikTaslak {
  return {
    baglam: () => ({ ad: "Cevap", metin: "Sayın Mahkeme", secilen: b.secilen, hedef: { belge: "t1", surum: 1, secim: { tur: "imlec", paragraf: 0, baslangic: 0, bitis: 0 } as never }, ...(b.gorunur !== undefined ? { gorunur: b.gorunur } : {}), ...(b.sunuldu !== undefined ? { sunuldu: b.sunuldu } : {}) }),
    uygula: () => true,
    geriAl: () => undefined,
  };
}

async function ac(taslak: AcikTaslak, is?: string, yanit = "Önerilen paragraf.") {
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: yanit, model: "sahte" }) } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} yer="belge" dosya={DOSYA} taslak={taslak} onBelgeAc={() => undefined} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  const kutu = await screen.findByLabelText("Asistana yazın");
  if (is) { fireEvent.change(kutu, { target: { value: `/${is}` } }); fireEvent.keyDown(kutu, { key: "Enter" }); }
  fireEvent.change(kutu, { target: { value: "Bir paragraf yaz." } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  await screen.findByRole("button", { name: "Kopyala" });
}

describe("18-A-03 insertion only where it belongs", () => {
  it("a paper job with a real selection: before / after and Taslağa uygula", async () => {
    await ac(kol({ secilen: "eski metin" }), "dilekçe");
    expect(screen.getByRole("button", { name: "Taslağa uygula" })).toBeTruthy();
    expect(screen.getByText("Mevcut metin")).toBeTruthy();
  });
  it("a paper job with no selection: İmlece ekle, no before / after", async () => {
    await ac(kol({ secilen: "" }), "dilekçe");
    expect(screen.getByRole("button", { name: "İmlece ekle" })).toBeTruthy();
    expect(screen.queryByText("Mevcut metin")).toBeNull();
  });
  it("a filed document accepts no insertion; neither does one that is not on screen", async () => {
    await ac(kol({ secilen: "", sunuldu: true }), "dilekçe");
    expect(screen.queryByRole("button", { name: /İmlece ekle|Taslağa uygula/ })).toBeNull();
    cleanup();
    dosyaSohbetiniTemizle("D-0001");
    await ac(kol({ secilen: "", gorunur: false }), "dilekçe");
    expect(screen.queryByRole("button", { name: /İmlece ekle|Taslağa uygula/ })).toBeNull();
  });
  it("F6: a plain question about the selection is answered in the conversation, never as an edit", async () => {
    await ac(kol({ secilen: "eski metin" }));
    expect(screen.queryByRole("button", { name: /İmlece ekle|Taslağa uygula/ })).toBeNull();
    expect(screen.queryByText("Mevcut metin")).toBeNull();
    expect(screen.getByRole("button", { name: "Kopyala" })).toBeTruthy();
  });
});

describe("2.25 a change proposed in the conversation is marked word by word", () => {
  it("words added and removed are marked in one text, before Taslağa uygula", async () => {
    await ac(kol({ secilen: "Davalı kira bedelini ödememiştir." }), "dilekçe", "Davalı aylık kira borcunu ödememiştir.");
    expect(screen.getByText("Değişiklikler")).toBeTruthy();
    expect(Array.from(document.querySelectorAll("ins"), (e) => e.textContent!.trim())).toEqual(["aylık", "borcunu"]);
    expect(Array.from(document.querySelectorAll("del"), (e) => e.textContent!.trim())).toEqual(["bedelini"]);
    expect(screen.queryByText("Mevcut metin")).toBeNull();
    expect(screen.getByRole("button", { name: "Taslağa uygula" })).toBeTruthy();
  });
});

describe("18-A-13 Git in the review answer (the handle of lane B: git(paragrafId) and baglam().paragraflar)", () => {
  const GOZDEN = "Gözlemler:\n- Paragraf 2: tutar çelişiyor\n- Genel not (paragraf 0)";
  async function gozdenAc(taslak: AcikTaslak) {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: GOZDEN, model: "sahte" }) } });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} yer="belge" dosya={DOSYA} taslak={taslak} onBelgeAc={() => undefined} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    const kutu = await screen.findByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "/gözden" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await screen.findByRole("list", { name: "Gözlemler" });
  }

  it("each observation that names a paragraph has a quiet Git that calls the handle with that paragraph's id", async () => {
    const gidilen: string[] = [];
    const baz = kol({ secilen: "" });
    await gozdenAc({ ...baz, baglam: () => ({ ...baz.baglam!()!, paragraflar: [{ id: "pa", metin: "a" }, { id: "pb", metin: "b" }, { id: "pc", metin: "c" }] }), git: (id) => void gidilen.push(id) });
    const liste = screen.getByRole("list", { name: "Gözlemler" });
    expect(liste.querySelectorAll("li")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Git: paragraf 2" }));
    expect(gidilen).toEqual(["pb"]);
  });

  it("20-UA-02 the number is the margin's number: an empty line between paragraphs is not counted, so Git lands on the paragraph that carries it", async () => {
    const gidilen: string[] = [];
    const baz = kol({ secilen: "" });
    await gozdenAc({ ...baz, baglam: () => ({ ...baz.baglam!()!, paragraflar: [{ id: "pa", metin: "a" }, { id: "bos", metin: "  " }, { id: "pb", metin: "b" }, { id: "pc", metin: "c" }] }), git: (id) => void gidilen.push(id) });
    fireEvent.click(screen.getByRole("button", { name: "Git: paragraf 2" }));
    expect(gidilen).toEqual(["pb"]);
  });

  it("a handle that cannot jump shows no Git", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: GOZDEN, model: "sahte" }) } });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
    render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} yer="belge" dosya={DOSYA} taslak={kol({ secilen: "" })} onBelgeAc={() => undefined} /></OturumSaglayici>);
    await act(async () => { await t.oturum.ac(); });
    const kutu = await screen.findByLabelText("Asistana yazın");
    fireEvent.change(kutu, { target: { value: "/gözden" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
    await screen.findByText(/tutar çelişiyor/);
    expect(screen.queryByRole("button", { name: /^Git/ })).toBeNull();
  });
});

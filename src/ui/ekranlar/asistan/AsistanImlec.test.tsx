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

async function ac(taslak: AcikTaslak, is?: string) {
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Önerilen paragraf.", model: "sahte" }) } });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  render(<OturumSaglayici oturum={t.oturum}><AsistanKonusma simdi={AN} yer="belge" dosya={DOSYA} taslak={taslak} onBelgeAc={() => undefined} /></OturumSaglayici>);
  await act(async () => { await t.oturum.ac(); });
  const kutu = await screen.findByLabelText("Asistana yazın");
  if (is) { fireEvent.change(kutu, { target: { value: `/${is}` } }); fireEvent.keyDown(kutu, { key: "Enter" }); }
  fireEvent.change(kutu, { target: { value: "Bir paragraf yaz." } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gönder" })); });
  await screen.findByText("Önerilen paragraf.");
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

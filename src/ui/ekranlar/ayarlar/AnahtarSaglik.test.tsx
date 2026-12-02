// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import type { AnahtarDurumu, AnahtarOzeti } from "../../../oturum/oturum";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";

afterEach(cleanup);

const anahtar = (id: string, saglayici: string, saglik?: unknown): AnahtarOzeti => ({ id, ad: "", saglayici, model: "", son4: "4321", tarih: "2026-11-24", ...(saglik ? { saglik } : {}) } as AnahtarOzeti);

async function hazir(ofis: AnahtarOzeti[]) {
  const k = await kur({}, undefined, { yonetici: true });
  await k.o.komut("ayarYaz", { komutId: "r0", anahtar: "asistanModelleri", deger: JSON.stringify({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "llama-3", ucretli: false }] }] }) });
  const durum: AnahtarDurumu = { kendi: null, ofis: ofis[0] ?? null, kendiListe: [], ofisListe: ofis, azami: 8, yonetici: true, saglayicilar: [{ id: "groq", ad: "Groq" }] };
  k.o.anahtarDurumu = async () => tamam(durum);
  render(<OturumSaglayici oturum={k.o}><Anahtarlar /></OturumSaglayici>);
  return k;
}

describe("19-UB-06: the state of each key, its time and the roles it serves", () => {
  it("a working key: the word, the time and the date as 24.11.2026", async () => {
    await hazir([anahtar("1", "groq", { durum: "calisiyor", zaman: "2026-11-24T10:30:00Z" })]);
    const satir = (await screen.findByText(/…4321/)).closest("li") as HTMLElement;
    expect(satir.textContent).toContain("24.11.2026");
    expect(satir.textContent).not.toContain("2026-11-24");
    expect(satir.textContent).toContain("Çalışıyor");
    expect(satir.textContent).toContain("Son deneme 24.11.2026 13:30");
    expect(satir.textContent).toContain("Roller: Hızlı");
  });
  it("a refused key says so in words, and a key never tried says that", async () => {
    await hazir([anahtar("1", "groq", { durum: "reddedildi", zaman: "2026-11-24T10:30:00Z" }), anahtar("2", "nvidia")]);
    const satirlar = (await screen.findAllByText(/…4321/)).map((x) => (x.closest("li") as HTMLElement).textContent ?? "");
    expect(satirlar[0]).toContain("Kabul edilmedi");
    expect(satirlar[1]).toContain("Henüz denenmedi");
    expect(satirlar[1]).not.toContain("Çalışıyor");
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import type { AnahtarDurumu, AnahtarOzeti, AnahtarSaglik } from "../../../oturum/oturum";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";

afterEach(cleanup);

const anahtar = (id: string, saglayici: string, saglik?: AnahtarSaglik): AnahtarOzeti => ({ id, ad: "", saglayici, model: "", son4: "4321", tarih: "2026-11-24", ...(saglik ? { saglik } : {}) });

async function hazir(ofis: AnahtarOzeti[]) {
  const k = await kur({}, undefined, { yonetici: true });
  await k.o.komut("ayarYaz", { komutId: "r0", anahtar: "asistanModelleri", deger: JSON.stringify({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "llama-3", ucretli: false }] }] }) });
  const durum: AnahtarDurumu = { kendi: null, ofis: ofis[0] ?? null, kendiListe: [], ofisListe: ofis, azami: 8, yonetici: true, saglayicilar: [{ id: "groq", ad: "Groq" }] };
  k.o.anahtarDurumu = async () => tamam(durum);
  render(<OturumSaglayici oturum={k.o}><Anahtarlar /></OturumSaglayici>);
  return k;
}

/** The key rows (2.21: a row shows name, provider and state only: no date added and no last four characters). */
const satirlariBul = async (): Promise<HTMLElement[]> => (await screen.findAllByRole("button", { name: /işlemleri/ })).map((b) => b.closest("li") as HTMLElement);

describe("19-UB-06: the state of each key, its time and the roles it serves", () => {
  it("a working key: the word, the time and the date as 24.11.2026", async () => {
    await hazir([anahtar("1", "groq", { durum: "calisiyor", zaman: "2026-11-24T10:30:00Z" })]);
    const satir = (await satirlariBul())[0] as HTMLElement;
    expect(satir.textContent).not.toMatch(/…\d{4}/);
    expect(satir.textContent).not.toContain("2026-11-24");
    expect(satir.textContent).toContain("Çalışıyor");
    expect(satir.textContent).toContain("Son deneme 24.11.2026 13:30");
    expect(satir.textContent).toContain("Groq · Büro modeli");
  });
  it("a refused key says so in words, and a key never tried says that", async () => {
    await hazir([anahtar("1", "groq", { durum: "reddedildi", zaman: "2026-11-24T10:30:00Z" }), anahtar("2", "nvidia")]);
    const satirlar = (await satirlariBul()).map((x) => x.textContent ?? "");
    expect(satirlar[0]).toContain("Kabul edilmedi");
    expect(satirlar[1]).toContain("Henüz denenmedi");
    expect(satirlar[1]).not.toContain("Çalışıyor");
  });
});

describe("19-SB-02: Anahtarı yenile", () => {
  it("opens a window asking for the new key only, swaps by id, and never shows the key", async () => {
    const k = await hazir([anahtar("7", "groq", { durum: "reddedildi", zaman: "2026-11-24T10:30:00Z" })]);
    const cagri: string[] = [];
    k.o.anahtarYenile = async (id, a, kapsam) => (cagri.push(`${kapsam}:${id}:${a}`), tamam(null));
    const satir = (await satirlariBul())[0] as HTMLElement;
    fireEvent.click(within(satir).getByRole("button", { name: /işlemleri/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Anahtarı yenile" }));
    const pencere = await screen.findByRole("dialog", { name: "Anahtarı yenile" });
    const alan = within(pencere).getByLabelText("Yeni anahtar") as HTMLInputElement;
    expect(alan.type).toBe("password");
    expect((within(pencere).getByRole("button", { name: "Yenile" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(alan, { target: { value: "yeni-gizli-anahtar-9999" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Yenile" }));
    await waitFor(() => expect(cagri).toEqual(["ofis:7:yeni-gizli-anahtar-9999"]));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Anahtarı yenile" })).toBeNull());
    expect(await screen.findByText(/Anahtar yenilendi/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("yeni-gizli-anahtar-9999");
  });
  it("a refusal stays in the window in words and keeps what was typed", async () => {
    const k = await hazir([anahtar("7", "groq")]);
    k.o.anahtarYenile = async () => ({ ok: false, kod: "saglayici_uyumsuz" });
    const satir = (await satirlariBul())[0] as HTMLElement;
    fireEvent.click(within(satir).getByRole("button", { name: /işlemleri/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Anahtarı yenile" }));
    const pencere = await screen.findByRole("dialog", { name: "Anahtarı yenile" });
    fireEvent.change(within(pencere).getByLabelText("Yeni anahtar"), { target: { value: "baska-saglayici-anahtar" } });
    fireEvent.click(within(pencere).getByRole("button", { name: "Yenile" }));
    expect((await within(pencere).findByRole("alert")).textContent).toContain("aynı sağlayıcı");
    expect((within(pencere).getByLabelText("Yeni anahtar") as HTMLInputElement).value).toBe("baska-saglayici-anahtar");
  });
});

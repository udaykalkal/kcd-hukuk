// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import type { AnahtarOzeti } from "../../../oturum/oturum";
import { kur } from "../../../oturum/sahteKur";
import { OturumSaglayici } from "../../kancalar";
import { AnahtarUyarisi } from "./AnahtarUyarisi";

afterEach(cleanup);
const anahtar = (saglik?: unknown): AnahtarOzeti => ({ id: "1", ad: "", saglayici: "groq", model: "", son4: "1111", tarih: "2026-11-24", ...(saglik ? { saglik } : {}) } as AnahtarOzeti);

async function hazir(ofis: AnahtarOzeti[]) {
  const k = await kur({}, undefined, { yonetici: true });
  await k.o.komut("ayarYaz", { komutId: "r0", anahtar: "asistanModelleri", deger: JSON.stringify({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [{ saglayici: "groq", model: "llama-3", ucretli: false }] }] }) });
  k.o.anahtarDurumu = async () => tamam({ kendi: null, ofis: null, kendiListe: [], ofisListe: ofis, azami: 8, yonetici: true, saglayicilar: [] });
  render(<OturumSaglayici oturum={k.o}><AnahtarUyarisi /></OturumSaglayici>);
}

describe("19-UB-06: the administrator's Bugün line", () => {
  it("one line, naming the role and linking to Ayarlar › Asistan, when its key is refused", async () => {
    await hazir([anahtar({ durum: "reddedildi", zaman: "2026-11-24T10:30:00Z" })]);
    const satir = await screen.findByRole("status");
    expect(satir.textContent).toContain("“Hızlı” rolünün anahtarı kabul edilmiyor.");
    expect(satir.querySelector("a")?.getAttribute("href")).toBe("#ayarlar?g=asistan");
  });
  it("nothing when the key works or the relay says nothing", async () => {
    await hazir([anahtar({ durum: "calisiyor", zaman: "2026-11-24T10:30:00Z" })]);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    cleanup();
    await hazir([anahtar()]);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

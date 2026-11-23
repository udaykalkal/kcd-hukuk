import { afterEach, describe, expect, it, vi } from "vitest";
import { hataMetni } from "../cekirdek/hata";
import { temizMi } from "../cekirdek/temiz";
import { denemeSor } from "./deneme";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("denemeSor", () => {
  it("posts only a prepared body and does not send the typed question raw", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ metin: "tamam" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const sonuc = await denemeSor("Bir cümleyle merhaba de.", "anahtar-deneme", "23.11.2026 10:00");
    expect(sonuc).toEqual({ ok: true, deger: "tamam" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const cagri = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    expect(cagri[0]).toBe("/deneme");
    const govde = JSON.parse(cagri[1].body) as { soru?: string; istem?: string };
    expect(govde.soru).toBeUndefined();
    expect(govde.istem).toBeTypeOf("string");
    expect(temizMi(govde.istem)).toBe(true);
    expect(govde.istem).not.toBe("Bir cümleyle merhaba de.");
    expect(govde.istem).toContain("Bir cümleyle merhaba de.");
  });

  it("reports a gone trial address instead of a missing connection", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ kod: "deneme_kapandi" }), { status: 410 }));
    vi.stubGlobal("fetch", fetchMock);
    const sonuc = await denemeSor("Bir cümleyle merhaba de.", "anahtar-deneme", "23.11.2026 10:00");
    expect(sonuc).toEqual({ ok: false, kod: "deneme_kapandi" });
    if (!sonuc.ok) {
      expect(sonuc.kod).not.toBe("baglanti_yok");
      expect(hataMetni(sonuc.kod)).toBe("Deneme adresi artık yok.");
    }
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not call the trial host with a case, a document, or a client title", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ metin: "olmaz" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const yasak = ["d-0118 ne durumda?", "esas 2026/41", "Kurgu Ltd ne yapmalı?", "DAVACI : Birisi\n1. Metin."];
    for (const soru of yasak) {
      const sonuc = await denemeSor(soru, "anahtar-deneme", "23.11.2026 10:00");
      expect(sonuc.ok).toBe(false);
      if (!sonuc.ok) expect(sonuc.kod).toBe("deneme_yasak");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a rejected key and a network failure apart", async () => {
    const red = vi.fn(async () => new Response("{}", { status: 403 }));
    vi.stubGlobal("fetch", red);
    const anahtar = await denemeSor("Bir cümleyle merhaba de.", "anahtar-deneme", "23.11.2026 10:00");
    expect(anahtar.ok).toBe(false);
    if (!anahtar.ok) expect(anahtar.kod).toBe("anahtar_red");
    expect(red).toHaveBeenCalledOnce();

    const kopuk = vi.fn(async () => {
      throw new Error("kopuk");
    });
    vi.stubGlobal("fetch", kopuk);
    const ag = await denemeSor("Bir cümleyle merhaba de.", "anahtar-deneme", "23.11.2026 10:00");
    expect(ag.ok).toBe(false);
    if (!ag.ok) expect(ag.kod).toBe("baglanti_yok");
    expect(kopuk).toHaveBeenCalledOnce();
  });
});

import { describe, expect, it } from "vitest";
import { temizYap } from "../cekirdek/temiz";
import { sahteClaude, sayfaClaude, sor, type ClaudeHost } from "./claude";

function kayitli(): ClaudeHost & { istemler: string[] } {
  const istemler: string[] = [];
  return {
    istemler,
    async sample(istem) {
      istemler.push(istem);
      return { text: "yanıt", model: "kayit" };
    },
  };
}

describe("claude sor", () => {
  it("refuses a plain string on both hosts", async () => {
    for (const host of [sahteClaude(), kayitli()]) {
      const sonuc = await sor("müvekkil metni", { modelTier: "complex" }, host);
      expect(sonuc).toEqual({ ok: false, kod: "temiz_degil" });
      expect(host.istemler).toEqual([]);
    }
  });

  it("sends the unmarked text to the fake", async () => {
    const host = sahteClaude("Taslak");
    const sonuc = await sor(temizYap("GÖREV\nsoru"), { modelTier: "complex", model: "claude-sonnet-5-5" }, host);
    expect(sonuc).toEqual({ ok: true, deger: { metin: "Taslak", model: "sahte" } });
    expect(host.istemler).toEqual(["GÖREV\nsoru"]);
  });

  it("maps a usage limit and a missing page host", async () => {
    const limit: ClaudeHost = {
      sample() {
        return Promise.reject(new Error("429"));
      },
    };
    expect(await sor(temizYap("soru"), { modelTier: "quick" }, limit)).toEqual({ ok: false, kod: "claude_limit" });
    expect(await sor(temizYap("soru"), { modelTier: "quick" }, sayfaClaude())).toEqual({ ok: false, kod: "claude_ulasilamadi" });
  });

  it("stops when the lawyer already cancelled", async () => {
    const sinyal = new AbortController();
    sinyal.abort();
    const host = sahteClaude();
    expect(await sor(temizYap("soru"), { modelTier: "quick" }, host, sinyal.signal)).toEqual({ ok: false, kod: "claude_durduruldu" });
    expect(host.istemler).toEqual([]);
  });

  it("passes through a code the dictionary knows, so the true reason reaches the lawyer", async () => {
    const host: ClaudeHost = { sample: () => Promise.reject(new Error("gizlenmemis_numara")) };
    expect(await sor(temizYap("soru"), { modelTier: "quick" }, host)).toEqual({ ok: false, kod: "gizlenmemis_numara" });
    const bilinmeyen: ClaudeHost = { sample: () => Promise.reject(new Error("bu_kod_yok")) };
    expect(await sor(temizYap("soru"), { modelTier: "quick" }, bilinmeyen)).toEqual({ ok: false, kod: "claude_ulasilamadi" });
  });
});

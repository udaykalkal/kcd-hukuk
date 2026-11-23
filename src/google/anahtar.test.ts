import { describe, expect, it } from "vitest";
import { temizYap } from "../cekirdek/temiz";
import { modelAnahtar, type AnahtarGetir } from "./anahtar";
import { sor } from "./claude";

function sunucu(status: number, govde: unknown = {}) {
  const istekler: { adres: string; headers: Record<string, string>; govde: { model: string; messages: { content: string }[] } }[] = [];
  const getir: AnahtarGetir = async (adres, init) => {
    istekler.push({ adres, headers: init.headers, govde: JSON.parse(init.body) });
    return { status, json: async () => govde };
  };
  return { getir, istekler };
}

describe("model by API key", () => {
  it("sends the key only as a header and the text as the one message", async () => {
    const s = sunucu(200, { model: "claude-sonnet-5-5", content: [{ type: "text", text: "Taslak" }] });
    const r = await sor(temizYap("soru"), { modelTier: "complex" }, modelAnahtar("sk-gizli", s.getir));
    expect(r).toEqual({ ok: true, deger: { metin: "Taslak", model: "claude-sonnet-5-5" } });
    const i = s.istekler[0];
    expect(i?.adres).toBe("https://api.anthropic.com/v1/messages");
    expect(i?.headers["x-api-key"]).toBe("sk-gizli");
    expect(JSON.stringify(i?.govde)).not.toContain("sk-gizli");
    expect(i?.govde.messages).toEqual([{ role: "user", content: "soru" }]);
  });

  it("refuses a plain string before any request", async () => {
    const s = sunucu(200);
    expect(await sor("müvekkil metni", { modelTier: "quick" }, modelAnahtar("k", s.getir))).toEqual({ ok: false, kod: "temiz_degil" });
    expect(s.istekler).toEqual([]);
  });

  it("picks the model by tier unless one is named", async () => {
    const s = sunucu(200, { content: [] });
    await sor(temizYap("a"), { modelTier: "quick" }, modelAnahtar("k", s.getir));
    await sor(temizYap("a"), { modelTier: "quick", model: "claude-opus-5-5" }, modelAnahtar("k", s.getir));
    expect(s.istekler.map((i) => i.govde.model)).toEqual(["claude-haiku-5-5", "claude-opus-5-5"]);
  });

  it("maps a refused key, a limit and a server failure, without the key in any message", async () => {
    expect(await sor(temizYap("a"), { modelTier: "quick" }, modelAnahtar("k", sunucu(401).getir))).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await sor(temizYap("a"), { modelTier: "quick" }, modelAnahtar("k", sunucu(429).getir))).toEqual({ ok: false, kod: "claude_limit" });
    expect(await sor(temizYap("a"), { modelTier: "quick" }, modelAnahtar("k", sunucu(500).getir))).toEqual({ ok: false, kod: "claude_ulasilamadi" });
    const kopuk: AnahtarGetir = async () => {
      throw new Error("offline sk-gizli");
    };
    const r = await sor(temizYap("a"), { modelTier: "quick" }, modelAnahtar("sk-gizli", kopuk));
    expect(r).toEqual({ ok: false, kod: "claude_ulasilamadi" });
  });
});

import type { ClaudeHost, ModelSecenek } from "./claude";

const ADRES = "https://api.anthropic.com/v1/messages";

const SEVIYE: Record<string, string> = {
  quick: "claude-haiku-5-5",
  default: "claude-sonnet-5-5",
  complex: "claude-sonnet-5-5",
};

export interface AnahtarYanit {
  status: number;
  json(): Promise<unknown>;
}
export type AnahtarGetir = (adres: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<AnahtarYanit>;

/**
 * The model plug for a page outside Claude: one Anthropic API key chosen from the person's ANAHTARLAR rows.
 * It is a `ClaudeHost`, so `sor` still demands a `Temiz` body before anything is sent. The key is only used as
 * the request header; it is never logged, stored here, or put in an error message.
 */
export function modelAnahtar(anahtar: string, getir: AnahtarGetir): ClaudeHost {
  return {
    async sample(istem: string, secenek: ModelSecenek, sinyal?: AbortSignal) {
      const model = secenek.model ?? SEVIYE[secenek.modelTier] ?? "claude-sonnet-5-5";
      const y = await getir(ADRES, {
        method: "post",
        headers: {
          "content-type": "application/json",
          "x-api-key": anahtar,
          "anthropic-version": "2023-06-01", // yil-izinli: the provider API version (a protocol constant)
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({ model, max_tokens: 4096, messages: [{ role: "user", content: istem }] }),
        ...(sinyal ? { signal: sinyal } : {}),
      });
      if (y.status === 401 || y.status === 403) throw new Error("anahtar_red");
      if (y.status === 429 || y.status === 529) throw new Error("429 limit");
      if (y.status < 200 || y.status >= 300) throw new Error("ulasilamadi");
      const g = (await y.json()) as { content?: { type?: string; text?: string }[]; model?: string };
      const metin = (g.content ?? []).filter((p) => p.type === "text").map((p) => p.text ?? "").join("");
      return { text: metin, model: g.model ?? model };
    },
  };
}

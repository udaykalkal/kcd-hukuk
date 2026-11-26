import { describe, expect, it } from "vitest";
import { modelEtiketi } from "./modelEtiket";

describe("modelEtiketi", () => {
  it("the owner's example: family, maker and size class from the id", () => {
    const e = modelEtiketi("nvidia/nemotron-3-ultra-550b-a55b");
    expect(e.etiket).toBe("Nemotron 3 Ultra · NVIDIA · çok büyük");
    expect(e.ad).toBe("Nemotron 3 Ultra");
  });
  it("Claude ids: the maker is told from the first word and 5-5 is 5.5", () => {
    expect(modelEtiketi("claude-sonnet-5-5").etiket).toBe("Claude Sonnet 5.5 · Anthropic · orta");
    expect(modelEtiketi("claude-opus-5-5").etiket).toBe("Claude Opus 5.5 · Anthropic · büyük");
  });
  it("the size comes from the parameter count when no tier word is in the name", () => {
    expect(modelEtiketi("meta/llama-4-70b-instruct").etiket).toBe("Llama 4 · Meta · büyük");
    expect(modelEtiketi("meta/llama-x").etiket).toBe("Llama X · Meta");
    expect(modelEtiketi("nvidia/rerank-qa-mistral-4b").boyut).toBe("küçük");
  });
  it("a tier word in the name wins", () => {
    expect(modelEtiketi("mistralai/mistral-large-4").etiket).toBe("Mistral Large 4 · Mistral · büyük");
  });
  it("an unknown maker is shown as written; an empty id stays empty", () => {
    expect(modelEtiketi("acme/zeta-7b").etiket).toBe("Zeta · Acme · küçük");
    expect(modelEtiketi("").etiket).toBe("");
  });
  it("GPT keeps its capitals", () => {
    expect(modelEtiketi("gpt-4o-mini").etiket).toBe("GPT 4o Mini · OpenAI · küçük");
  });
  it("capitalises model names in English, not with the Turkish dotted İ", () => {
    expect(modelEtiketi("nvidia/ising-calibration-1.5").ad.startsWith("Ising")).toBe(true);
  });
});

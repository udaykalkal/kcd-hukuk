import { describe, expect, it } from "vitest";
import { EFOR_SEVIYELERI, eforDegeri, eforSeviyesi, eforVarMi } from "./eforSeviye";

const ANTHROPIC = ["low", "medium", "high", "xhigh", "max"];
const UYUMLU = ["low", "medium", "high"];

describe("effort levels", () => {
  it("map onto the values the model supports", () => {
    expect(eforDegeri("hizli", ANTHROPIC)).toBe("low");
    expect(eforDegeri("dengeli", ANTHROPIC)).toBe("medium");
    expect(eforDegeri("derin", ANTHROPIC)).toBe("max");
    expect(eforDegeri("derin", UYUMLU)).toBe("high");
    expect(eforDegeri("dengeli", ["low", "high"])).toBe("low");
    expect(eforDegeri("dengeli", ["high"])).toBe("high");
    expect(eforDegeri("derin", [])).toBe("");
  });
  it("İşe göre stands for no fixed value, and is the first choice with the plain name", () => {
    expect(eforDegeri("ise", ANTHROPIC)).toBe("");
    expect(EFOR_SEVIYELERI.map((x) => x.ad)).toEqual(["İşe göre", "Hızlı", "Dengeli", "Derin"]);
    expect(EFOR_SEVIYELERI[0]?.id).toBe("ise");
  });
  it("order of the offered list does not matter", () => {
    expect(eforDegeri("derin", ["max", "low", "high"])).toBe("max");
  });
  it("a stored value shows as its level; nothing stored is İşe göre (the job decides), not Derin", () => {
    expect(eforSeviyesi("", ANTHROPIC)).toBe("ise");
    expect(eforSeviyesi("", [])).toBe("ise");
    expect(eforSeviyesi("low", ANTHROPIC)).toBe("hizli");
    expect(eforSeviyesi("medium", ANTHROPIC)).toBe("dengeli");
    expect(eforSeviyesi("max", ANTHROPIC)).toBe("derin");
    expect(eforSeviyesi("high", ANTHROPIC)).toBe("derin");
    expect(eforSeviyesi("high", UYUMLU)).toBe("derin");
  });
  it("is offered only when the model has an effort setting", () => {
    expect(eforVarMi("claude-sonnet-5-5", ANTHROPIC)).toBe(true);
    expect(eforVarMi("claude-sonnet-5-5", [])).toBe(false);
    expect(eforVarMi("", ANTHROPIC)).toBe(false);
    expect(eforVarMi("nvidia/rerank-qa-mistral-4b", UYUMLU)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { baslikEsle } from "./baslik";

const ALAN = [
  { alan: "kayit", basliklar: ["KCD NO", "KAYIT NO"] },
  { alan: "ad", basliklar: ["AD / UNVAN"] },
];

describe("baslikEsle", () => {
  it("finds a column by its heading, not by its place", () => {
    const s = baslikEsle(["Not", "AD / UNVAN", "KCD NO"], ALAN);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.eslesen).toEqual([
      { alan: "ad", sutun: 1, baslik: "AD / UNVAN" },
      { alan: "kayit", sutun: 2, baslik: "KCD NO" },
    ]);
    expect(s.bilinmeyen).toEqual([0]);
  });

  it("refuses a repeated heading", () => {
    const s = baslikEsle(["KCD NO", "Kayıt no"], ALAN);
    expect(s).toEqual({ ok: false, neden: "yinelenen", baslik: "Kayıt no" });
  });
});

import { describe, expect, it } from "vitest";
import { eskiSirlariSil } from "./eskiKalinti";

function depo(ilk: Record<string, string>) {
  const d = new Map(Object.entries(ilk));
  return { d, getItem: (k: string) => d.get(k) ?? null, removeItem: (k: string) => void d.delete(k) };
}

describe("old secrets in the browser", () => {
  it("removes the plain-text profiles, the model key and the case-law key; leaves everything else", () => {
    const t = depo({ "kcd2:profiller": '[{"sifre":"x"}]', "kcd2:yz": "anahtar", "kcd2:ictihat": "{}", "kcd2:tercihler": "{}", baska: "1" });
    expect(eskiSirlariSil(t)).toBe(3);
    expect([...t.d.keys()].sort()).toEqual(["baska", "kcd2:tercihler"]);
    expect(eskiSirlariSil(t)).toBe(0);
  });

  it("does nothing without storage and survives a browser that refuses", () => {
    expect(eskiSirlariSil(null)).toBe(0);
    expect(eskiSirlariSil({ getItem: () => { throw new Error("kapalı"); }, removeItem: () => undefined })).toBe(0);
  });
});

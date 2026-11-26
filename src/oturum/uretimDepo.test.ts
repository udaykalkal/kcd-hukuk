import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../cekirdek/sifreli";
import { uretimDeposu } from "./uretimDepo";

beforeEach(() => anahtarDeposuKoy(bellekAnahtarDeposu()));
afterEach(() => anahtarDeposuKoy(undefined));

function tarayici(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage;
}

describe("the production device store", () => {
  it("keeps the waiting list encrypted in the browser's own storage, other items as before", async () => {
    const t = tarayici();
    const d = uretimDeposu(() => t, "c-1");
    await d.yaz("c-1~bekleyenler/k1", { kim: "AY", ad: "Ahmet Yılmaz" });
    await d.yaz("profil", { eposta: "a@k.com" });
    const bekleyen = t.getItem("kcd2:c-1~bekleyenler/k1") ?? "";
    expect(bekleyen).not.toContain("Ahmet");
    expect(t.getItem("kcd2:profil")).toContain("a@k.com");
    expect(await d.oku("c-1~bekleyenler/k1")).toEqual({ ok: true, deger: { kim: "AY", ad: "Ahmet Yılmaz" } });
  });
  it("on a shared computer the waiting list is not written to the device at all", async () => {
    const t = tarayici();
    t.setItem("kcd2:ortak", "1");
    const d = uretimDeposu(() => t, "c-1");
    expect((await d.yaz("c-1~bekleyenler/k1", { kim: "AY" })).ok).toBe(false);
    expect(t.getItem("kcd2:c-1~bekleyenler/k1")).toBeNull();
  });
});

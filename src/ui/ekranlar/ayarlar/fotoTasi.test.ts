import { describe, expect, it } from "vitest";
import { fotoSay, fotoTasi } from "./fotoTasi";

const yanit = (durum: number, govde: unknown) => async () => new Response(JSON.stringify(govde), { status: durum });

describe("19-UB-15 photo move calls", () => {
  it("counting sends an empty body (never { tasi: true })", async () => {
    let istek: { url: string; init?: RequestInit } | null = null;
    const r = await fotoSay(async (url, init) => { istek = { url, init: init as RequestInit }; return new Response(JSON.stringify({ ok: true, bulunan: 4, gecersiz: 1, tasinan: 0, atlanan: 0, hatalar: [] })); });
    expect(r).toEqual({ bulunan: 4, gecersiz: 1 });
    expect(istek).not.toBeNull();
    expect((istek as unknown as { url: string }).url).toBe("/aktarici/foto/tasi");
    expect(JSON.parse(String(((istek as unknown as { init: RequestInit }).init).body))).toEqual({});
  });
  it("moving sends tasi: true and reports the counts", async () => {
    let govde = "";
    const r = await fotoTasi(async (_u, init) => { govde = String((init as RequestInit).body); return new Response(JSON.stringify({ ok: true, bulunan: 4, gecersiz: 0, tasinan: 3, atlanan: 1, hatalar: [{ satir: 5, kod: "foto_cakisma" }] })); });
    expect(JSON.parse(govde)).toEqual({ tasi: true });
    expect(r).toEqual({ tasinan: 3, atlanan: 1, hatalar: 1 });
  });
  it("a refusal, a network failure or a strange answer is null, never a made-up count", async () => {
    expect(await fotoSay(yanit(403, { ok: false, kod: "yonetici_degil" }))).toBeNull();
    expect(await fotoSay(async () => { throw new Error("ağ"); })).toBeNull();
    expect(await fotoSay(yanit(200, { bulunan: 3 }))).toBeNull();
    expect(await fotoTasi(yanit(409, { kod: "baglanti_yok" }))).toBeNull();
  });
});

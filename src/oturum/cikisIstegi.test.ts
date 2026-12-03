import { describe, expect, it, vi } from "vitest";
import { cikisIstegiGonder, cikisYapVeGit, KALICI_DEGIL } from "./cikisIstegi";

describe("sign-out request (security audit R-07)", () => {
  it("is a POST from the page, never a link", async () => {
    const getir = vi.fn(async () => new Response(null, { status: 303 }));
    await cikisIstegiGonder("/aktarici/oturum/cikis", getir as unknown as typeof fetch);
    expect(getir).toHaveBeenCalledTimes(1);
    const [adres, init] = getir.mock.calls[0] as unknown as [string, RequestInit];
    expect(adres).toBe("/aktarici/oturum/cikis");
    expect(String(init.method).toUpperCase()).toBe("POST");
    expect(init.credentials).toBe("same-origin");
  });

  it("leaves for the start page after the answer, and also when the relay cannot be reached", async () => {
    const git = vi.fn();
    await cikisYapVeGit("/aktarici/oturum/cikis", git, (async () => new Response(null, { status: 303 })) as unknown as typeof fetch);
    expect(git).toHaveBeenLastCalledWith("/");
    await cikisYapVeGit("/aktarici/oturum/cikis", git, (async () => { throw new Error("ag yok"); }) as unknown as typeof fetch);
    expect(git).toHaveBeenCalledTimes(2);
    expect(git).toHaveBeenLastCalledWith("/");
  });

  it("R-46: the answer's `kalici: false` is told to the lawyer in plain words, and never as plain success", async () => {
    const jsonYanit = (g: unknown) => (async () => new Response(JSON.stringify(g), { headers: { "content-type": "application/json" } })) as unknown as typeof fetch;
    expect(await cikisIstegiGonder("/a", jsonYanit({ iptal: true, kalici: false }))).toEqual({ kalici: false });
    expect(await cikisIstegiGonder("/a", jsonYanit({ iptal: true }))).toEqual({ kalici: true });
    expect(await cikisIstegiGonder("/a", (async () => new Response(null, { status: 303 })) as unknown as typeof fetch)).toEqual({ kalici: true });
    const git = vi.fn();
    const bildir = vi.fn();
    await cikisYapVeGit("/a", git, jsonYanit({ iptal: true, kalici: false }), bildir, 0);
    expect(bildir).toHaveBeenCalledWith(KALICI_DEGIL);
    expect(KALICI_DEGIL).toBe("Oturumlar bu cihazda kapatıldı ama kalıcı olarak kaydedilemedi; birazdan tekrar deneyin.");
    const bildir2 = vi.fn();
    await cikisYapVeGit("/a", git, jsonYanit({ iptal: true }), bildir2, 0);
    expect(bildir2).not.toHaveBeenCalled();
  });
});

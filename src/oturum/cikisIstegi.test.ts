import { describe, expect, it, vi } from "vitest";
import { cikisIstegiGonder, cikisYapVeGit } from "./cikisIstegi";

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
});

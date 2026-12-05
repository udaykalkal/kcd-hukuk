import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu, coz, indexedDbAnahtarDeposu, sifrele, sifreliMi } from "./sifreli";

beforeEach(() => anahtarDeposuKoy(bellekAnahtarDeposu()));
afterEach(() => anahtarDeposuKoy(undefined));

describe("encryption at rest (audit M-03)", () => {
  it("round-trips text, and the stored form shows nothing of it", async () => {
    const k = await sifrele("a", "Müvekkil Ahmet Yılmaz, IBAN TR33…");
    expect(k).not.toBeNull();
    expect(sifreliMi(k)).toBe(true);
    expect(k).not.toContain("Ahmet");
    expect(await coz("a", k ?? "")).toBe("Müvekkil Ahmet Yılmaz, IBAN TR33…");
  });
  it("uses a fresh IV every time: the same text never gives the same ciphertext", async () => {
    expect(await sifrele("a", "x")).not.toBe(await sifrele("a", "x"));
  });
  it("another name (another person) cannot open it", async () => {
    const k = (await sifrele("a", "gizli")) ?? "";
    expect(await coz("b", k)).toBeNull();
  });
  it("a new key store (a copied profile folder) cannot open it", async () => {
    const k = (await sifrele("a", "gizli")) ?? "";
    anahtarDeposuKoy(bellekAnahtarDeposu());
    expect(await coz("a", k)).toBeNull();
  });
  it("damaged, truncated and plain text are refused, never thrown", async () => {
    const k = (await sifrele("a", "gizli")) ?? "";
    expect(await coz("a", `${k.slice(0, 20)}!!`)).toBeNull();
    expect(await coz("a", k.slice(0, 12))).toBeNull();
    expect(await coz("a", "düz metin")).toBeNull();
  });
  it("the key cannot be exported out of the browser", async () => {
    const anahtar = await bellekAnahtarDeposu().al("a");
    expect(anahtar?.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", anahtar as CryptoKey)).rejects.toThrow();
  });
  it("with no key store nothing is encrypted and nothing opens: the caller keeps nothing", async () => {
    anahtarDeposuKoy(null);
    expect(await sifrele("a", "x")).toBeNull();
    expect(await coz("a", "kcd2e1:AAAA")).toBeNull();
  });
  it("the browser store answers null when IndexedDB does not exist (this test host has none)", async () => {
    expect(await indexedDbAnahtarDeposu().al("a")).toBeNull();
  });
});

describe("2.29: a long text is kept like a short one (drafts of a whole office day are hundreds of thousands of letters)", () => {
  it("encrypts and opens two million characters", async () => {
    anahtarDeposuKoy(bellekAnahtarDeposu());
    const uzun = "Dilekçe metni ğüşİ. ".repeat(100_000);
    const kapali = await sifrele("uzun", uzun);
    expect(kapali).not.toBeNull();
    expect(await coz("uzun", kapali!)).toBe(uzun);
    anahtarDeposuKoy(undefined);
  });
});

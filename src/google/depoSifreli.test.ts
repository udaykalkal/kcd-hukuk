import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../cekirdek/sifreli";
import { depoSahte } from "./depo.sahte";
import { depoSifreli } from "./depoSifreli";

beforeEach(() => anahtarDeposuKoy(bellekAnahtarDeposu()));
afterEach(() => anahtarDeposuKoy(undefined));

const OGE = { id: "k1", kim: "AY", plan: { adimlar: [{ tur: "yaz", hucreler: [{ alan: "Ad", sonra: "Ahmet Yılmaz 12.500,00 TL" }] }] } };

function kur(ortak = false) {
  const ic = depoSahte();
  let ortakMi = ortak;
  const d = depoSifreli(ic, { koleksiyonlar: ["bekleyenler"], anahtarAdi: "bekleyen:c1", ortak: () => ortakMi });
  return { ic, d, ortakYap: (v: boolean) => (ortakMi = v) };
}

describe("the waiting list is encrypted at rest (audit M-03)", () => {
  it("stores no readable text, and reads it back whole", async () => {
    const { ic, d } = kur();
    expect((await d.yaz("c1~bekleyenler/k1", OGE)).ok).toBe(true);
    const ham = JSON.stringify((await ic.oku("c1~bekleyenler/k1")).ok ? await ic.oku("c1~bekleyenler/k1") : null);
    expect(ham).not.toContain("Ahmet");
    expect(ham).not.toContain("12.500");
    expect(await d.oku("c1~bekleyenler/k1")).toEqual({ ok: true, deger: OGE });
    const l = await d.liste("c1~bekleyenler");
    expect(l.ok && l.deger.map((x) => x.deger)).toEqual([OGE]);
  });
  it("other collections pass through untouched", async () => {
    const { ic, d } = kur();
    await d.yaz("c1~profil/x", { eposta: "a@k.com" });
    expect(await ic.oku("c1~profil/x")).toEqual({ ok: true, deger: { eposta: "a@k.com" } });
  });
  it("an older plain item is read, and written back encrypted (migration)", async () => {
    const { ic, d } = kur();
    await ic.yaz("c1~bekleyenler/k1", OGE);
    expect(await d.oku("c1~bekleyenler/k1")).toEqual({ ok: true, deger: OGE });
    expect(JSON.stringify(await ic.oku("c1~bekleyenler/k1"))).not.toContain("Ahmet");
  });
  it("an older plain item is removed in a browser that cannot encrypt, never left in clear", async () => {
    anahtarDeposuKoy(null);
    const { ic, d } = kur();
    await ic.yaz("c1~bekleyenler/k1", OGE);
    expect(await d.oku("c1~bekleyenler/k1")).toEqual({ ok: true, deger: null });
    expect(await ic.oku("c1~bekleyenler/k1")).toEqual({ ok: true, deger: null });
  });
  it("a browser that cannot encrypt refuses the write: the list then lives in memory only", async () => {
    anahtarDeposuKoy(null);
    const { ic, d } = kur();
    expect(await d.yaz("c1~bekleyenler/k1", OGE)).toEqual({ ok: false, kod: "depo_yok" });
    expect((await ic.anahtarlar()).length).toBe(0);
  });
  it("a shared computer refuses the write too", async () => {
    const { ic, d } = kur(true);
    expect(await d.yaz("c1~bekleyenler/k1", OGE)).toEqual({ ok: false, kod: "depo_yok" });
    expect(ic.anahtarlar()).toEqual([]);
  });
  it("an item that no longer opens (another key) is skipped, not shown", async () => {
    const { d } = kur();
    await d.yaz("c1~bekleyenler/k1", OGE);
    anahtarDeposuKoy(bellekAnahtarDeposu());
    expect(await d.oku("c1~bekleyenler/k1")).toEqual({ ok: true, deger: null });
    const l = await d.liste("c1~bekleyenler");
    expect(l.ok && l.deger).toEqual([]);
  });
});

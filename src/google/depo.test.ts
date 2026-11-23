import { describe, expect, it } from "vitest";
import { cihazDeposu, depoClaude, depoTarayici, depoUygulamaDb, yolGecerli, type Depo, type TarayiciDepo, type UygulamaDb } from "./depo";
import { depoSahte } from "./depo.sahte";

function tarayiciNesnesi(): TarayiciDepo & { ham: Map<string, string> } {
  const ham = new Map<string, string>();
  return {
    ham,
    getItem: (k) => ham.get(k) ?? null,
    setItem: (k, v) => void ham.set(k, v),
    removeItem: (k) => void ham.delete(k),
    get length() {
      return ham.size;
    },
    key: (i) => [...ham.keys()][i] ?? null,
  };
}

function dbNesnesi(): UygulamaDb {
  const belgeler = new Map<string, unknown>();
  return {
    doc: (yol) => ({
      get: async () => ({ exists: belgeler.has(yol), data: () => belgeler.get(yol) }),
      set: async (v) => void belgeler.set(yol, structuredClone(v)),
      delete: async () => void belgeler.delete(yol),
    }),
    collection: (ad) => ({
      limit: (n) => ({
        get: async () => ({ docs: [...belgeler.entries()].filter(([y]) => y.startsWith(`${ad}/`)).slice(0, n).map(([, v]) => ({ data: () => v })) }),
      }),
    }),
  };
}

function sozlesme(ad: string, uret: () => Depo) {
  describe(`depo contract: ${ad}`, () => {
    it("reads null for a missing item, then what was written", async () => {
      const d = uret();
      expect(await d.oku("bekleyen/a")).toEqual({ ok: true, deger: null });
      await d.yaz("bekleyen/a", { n: 1, liste: ["x"] });
      expect(await d.oku("bekleyen/a")).toEqual({ ok: true, deger: { n: 1, liste: ["x"] } });
    });

    it("overwrites and deletes", async () => {
      const d = uret();
      await d.yaz("k/a", 1);
      await d.yaz("k/a", 2);
      expect(await d.oku("k/a")).toEqual({ ok: true, deger: 2 });
      await d.sil("k/a");
      expect(await d.oku("k/a")).toEqual({ ok: true, deger: null });
    });

    it("lists one collection only and respects the limit", async () => {
      const d = uret();
      await d.yaz("k/a", 1);
      await d.yaz("k/b", 2);
      await d.yaz("baska/c", 3);
      const s = await d.liste("k");
      expect(s.ok && s.deger.map((x) => x.yol).sort()).toEqual(["k/a", "k/b"]);
      const bir = await d.liste("k", 1);
      expect(bir.ok && bir.deger.length).toBe(1);
    });

    it("keeps null and false values distinct from a missing item", async () => {
      const d = uret();
      await d.yaz("k/f", false);
      expect(await d.oku("k/f")).toEqual({ ok: true, deger: false });
    });
  });
}

sozlesme("fake", () => depoSahte());
sozlesme("browser storage", () => {
  const t = tarayiciNesnesi();
  return depoTarayici(() => t);
});
sozlesme("app database", () => depoUygulamaDb((() => { const d = dbNesnesi(); return () => d; })()));

describe("browser storage", () => {
  it("prefixes every key with kcd2:", async () => {
    const t = tarayiciNesnesi();
    await depoTarayici(() => t).yaz("tercih/tema", "koyu");
    expect([...t.ham.keys()]).toEqual(["kcd2:tercih/tema"]);
  });

  it("answers depo_yok when storage is missing or throws, never an exception", async () => {
    expect(await depoTarayici(() => null).oku("a/b")).toEqual({ ok: false, kod: "depo_yok" });
    const atar: TarayiciDepo = { ...tarayiciNesnesi(), getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
    expect(await depoTarayici(() => atar).oku("a/b")).toEqual({ ok: false, kod: "depo_yok" });
    expect(await depoTarayici(() => atar).yaz("a/b", 1)).toEqual({ ok: false, kod: "depo_yok" });
  });

  it("answers depo_yok for unreadable stored text", async () => {
    const t = tarayiciNesnesi();
    t.ham.set("kcd2:a/b", "{bozuk");
    expect(await depoTarayici(() => t).oku("a/b")).toEqual({ ok: false, kod: "depo_yok" });
  });

  it("ignores keys of other programs when listing", async () => {
    const t = tarayiciNesnesi();
    t.ham.set("baska:k/x", "1");
    t.ham.set("kcd2:k/a", "1");
    const s = await depoTarayici(() => t).liste("k");
    expect(s.ok && s.deger).toEqual([{ yol: "k/a", deger: 1 }]);
  });
});

describe("app database", () => {
  it("answers depo_yok outside Claude", async () => {
    expect(await depoClaude().oku("a/b")).toEqual({ ok: false, kod: "depo_yok" });
    expect(await depoUygulamaDb(() => null).liste("a")).toEqual({ ok: false, kod: "depo_yok" });
  });
});

describe("per-device namespace", () => {
  it("keeps two devices apart in one shared store", async () => {
    const ortak = depoSahte();
    const a = cihazDeposu(ortak, "mac-1");
    const b = cihazDeposu(ortak, "win-2");
    await a.yaz("bekleyen/p1", { x: 1 });
    await b.yaz("bekleyen/p1", { x: 2 });
    expect(await a.oku("bekleyen/p1")).toEqual({ ok: true, deger: { x: 1 } });
    expect(await b.oku("bekleyen/p1")).toEqual({ ok: true, deger: { x: 2 } });
    const l = await a.liste("bekleyen");
    expect(l.ok && l.deger).toEqual([{ yol: "bekleyen/p1", deger: { x: 1 } }]);
    await a.sil("bekleyen/p1");
    expect(await b.oku("bekleyen/p1")).toEqual({ ok: true, deger: { x: 2 } });
  });

  it("refuses a malformed path", async () => {
    const d = cihazDeposu(depoSahte(), "c");
    for (const y of ["", "a", "a/", "/b", "a/b/c"]) expect(await d.oku(y)).toEqual({ ok: false, kod: "depo_yok" });
    expect(yolGecerli("a/b")).toBe(true);
  });

  it("refuses a device id that could escape its namespace", async () => {
    for (const id of ["", "a~b", "a/b"]) expect(await cihazDeposu(depoSahte(), id).yaz("k/a", 1)).toEqual({ ok: false, kod: "depo_yok" });
  });

  it("does not let other devices' items use up the listing limit", async () => {
    const ortak = depoSahte();
    const baska = cihazDeposu(ortak, "x");
    for (let i = 0; i < 5; i++) await baska.yaz(`k/${i}`, i);
    const benim = cihazDeposu(ortak, "y");
    await benim.yaz("k/ben", 1);
    const l = await benim.liste("k", 2);
    expect(l.ok && l.deger).toEqual([{ yol: "k/ben", deger: 1 }]);
  });

  it("propagates a broken store", async () => {
    const ortak = depoSahte();
    ortak.bozul();
    expect(await cihazDeposu(ortak, "c").yaz("a/b", 1)).toEqual({ ok: false, kod: "depo_yok" });
  });
});

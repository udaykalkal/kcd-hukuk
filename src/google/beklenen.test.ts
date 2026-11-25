import { describe, expect, it } from "vitest";
import { beklenenBaslik, beklenenOzeti } from "./beklenen";
import type { Getir, GetirYanit } from "./oauth";
import { numaraAktarici } from "./aktarici";
import { sheetsRest } from "./sheets.rest";

const yanit = (status: number, govde: unknown): GetirYanit => ({ status, json: async () => govde });

describe("what the guard read travels with the write (PLAN 4a.3)", () => {
  it("the hash is the relay's: same value for the same cells, empty cells and trailing blanks do not count", () => {
    // the same value is asserted in hizmet/aktarici/yazmaKilidi.test.mjs
    expect(beklenenOzeti([[["Açık"]], [[2]]])).toBe("1pkppib3wtc");
    expect(beklenenOzeti([[["a", ""]], [[]]])).toBe(beklenenOzeti([[["a"]], []]));
    expect(beklenenOzeti([[["a"]]])).not.toBe(beklenenOzeti([[["b"]]]));
  });

  it("the header names the ranges and the hash; too long a header is left out", () => {
    const b = beklenenBaslik(["A!B2"], [[["x"]]]);
    expect(JSON.parse(decodeURIComponent(b ?? ""))).toEqual({ r: ["A!B2"], h: beklenenOzeti([[["x"]]]) });
    expect(beklenenBaslik([], [])).toBeNull();
    const uzun = Array.from({ length: 400 }, (_, i) => `'Bir sekme adı'!B${i + 2}`);
    expect(beklenenBaslik(uzun, uzun.map(() => [["x"]]))).toBeNull();
  });

  it("the Sheets plug sends the header with a batch write, and the relay's 409 cakisma comes back as cakisma", async () => {
    const gorulen: Record<string, string>[] = [];
    let kod = 200;
    const getir: Getir = async (_adres, init) => {
      gorulen.push(init.headers);
      return kod === 200 ? yanit(200, {}) : yanit(kod, { kod: "cakisma" });
    };
    const plug = sheetsRest(async () => ({ ok: true, deger: "t" }), getir, "/aktarici/sheets/v4/spreadsheets");
    const bek = { araliklar: ["A!B2"], deger: [[["x"]]] as const };
    expect((await plug.yazCok("d", [{ aralik: "A!B2", degerler: [["y"]] }], bek)).ok).toBe(true);
    expect(gorulen[0]?.["x-kcd-beklenen"]).toBe(beklenenBaslik(["A!B2"], [[["x"]]]));
    await plug.yazCok("d", [{ aralik: "A!B2", degerler: [["y"]] }]);
    expect(gorulen[1]).not.toHaveProperty("x-kcd-beklenen");
    kod = 409;
    expect(await plug.yazCok("d", [{ aralik: "A!B2", degerler: [["y"]] }], bek)).toEqual({ ok: false, kod: "cakisma" });
  });

  it("the number request: the last number on success, null on a refusal or a lost connection", async () => {
    let gonderilen = "";
    const iyi: Getir = async (_a, init) => ((gonderilen = init.body ?? ""), yanit(200, { son: 7 }));
    expect(await numaraAktarici(iyi)("bag", "G", "k1", 2, 4)).toBe(7);
    expect(JSON.parse(gonderilen)).toEqual({ dosya: "bag", onek: "G", etiket: "k1", adet: 2, en: 4 });
    expect(await numaraAktarici(async () => yanit(502, { kod: "baglanti_yok" }))("bag", "G", "k1", 1, 0)).toBeNull();
    expect(await numaraAktarici(async () => { throw new Error("ag"); })("bag", "G", "k1", 1, 0)).toBeNull();
    expect(await numaraAktarici(async () => yanit(200, { son: 0 }))("bag", "G", "k1", 1, 0)).toBeNull();
  });
});

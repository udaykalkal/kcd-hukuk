import { describe, expect, it } from "vitest";
import type { Getir, GetirYanit } from "./oauth";
import { sheetsDb } from "./sheetsDb";
import { beklenenOzeti } from "./beklenen";

interface Giden {
  yontem: string;
  adres: string;
  govde?: Record<string, unknown>;
}

/** A stand-in for the relay: answers by path from a table, records every request. */
function sahteAktarici(cevap: (yol: string, govde: Record<string, unknown> | undefined) => { status: number; govde: unknown }) {
  const giden: Giden[] = [];
  const getir: Getir = async (adres, init) => {
    const govde = init.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    giden.push({ yontem: init.method, adres, ...(govde ? { govde } : {}) });
    const c = cevap(adres.replace("/aktarici/db/tablo/", ""), govde);
    const y: GetirYanit = { status: c.status, json: async () => c.govde };
    return y;
  };
  return { getir, giden };
}

describe("sheetsDb: the seven calls against the relay", () => {
  it("reads one range and several; an empty list asks nothing", async () => {
    const r = sahteAktarici((yol, g) => (yol === "oku" ? { status: 200, govde: { surum: 4, degerler: (g?.araliklar as string[]).map((a) => [[a]]) } } : { status: 404, govde: {} }));
    const p = sheetsDb(r.getir);
    expect(await p.oku("d1", "'liste'!A1")).toEqual({ ok: true, deger: [["'liste'!A1"]] });
    expect(await p.okuCok("d1", ["'a'!A1", "'b'!B2"])).toEqual({ ok: true, deger: [[["'a'!A1"]], [["'b'!B2"]]] });
    expect(r.giden[0]).toEqual({ yontem: "post", adres: "/aktarici/db/tablo/oku", govde: { ortam: "deneme", dosya: "d1", araliklar: ["'liste'!A1"] } });
    const sayi = r.giden.length;
    expect(await p.okuCok("d1", [])).toEqual({ ok: true, deger: [] });
    expect(r.giden.length).toBe(sayi);
  });

  it("answers from its memory when the relay says nothing changed since the counter it holds; a write forgets it", async () => {
    let surum = 7;
    const r = sahteAktarici((yol, g) => {
      if (yol === "oku") return g?.surum === surum ? { status: 200, govde: { degismedi: true, surum } } : { status: 200, govde: { surum, degerler: [[["x" + surum]]] } };
      return { status: 200, govde: { surum: ++surum } };
    });
    const p = sheetsDb(r.getir);
    expect(await p.okuCok("d1", ["'a'!A1"])).toEqual({ ok: true, deger: [[["x7"]]] });
    const bir = await p.okuCok("d1", ["'a'!A1"]);
    expect(bir).toEqual({ ok: true, deger: [[["x7"]]] });
    expect(r.giden[1]?.govde?.surum).toBe(7);
    // what the caller does with an answer must not change the next one
    if (bir.ok) bir.deger[0]?.[0]?.push("kirlettim");
    expect(await p.okuCok("d1", ["'a'!A1"])).toEqual({ ok: true, deger: [[["x7"]]] });
    // somebody else wrote: the counter moved, the relay sends the new cells
    surum = 9;
    expect(await p.okuCok("d1", ["'a'!A1"])).toEqual({ ok: true, deger: [[["x9"]]] });
    // our own write: the next read does not even ask "unchanged?"
    await p.yaz("d1", "'a'!A1", [["y"]]);
    await p.okuCok("d1", ["'a'!A1"]);
    expect(r.giden.at(-1)?.govde?.surum).toBeUndefined();
  });

  it("writes: yaz and yazCok are one request each, duzenle another; every one names the environment and the file", async () => {
    const r = sahteAktarici(() => ({ status: 200, govde: { surum: 2 } }));
    const p = sheetsDb(r.getir, "deneme", "/kok");
    expect(await p.yaz("d1", "'a'!B2", [["x"]])).toEqual({ ok: true, deger: undefined });
    expect(await p.yazCok("d1", [{ aralik: "'a'!A1", degerler: [["1"]] }, { aralik: "'b'!A1", degerler: [["2"]] }])).toEqual({ ok: true, deger: undefined });
    expect(await p.yazCok("d1", [])).toEqual({ ok: true, deger: undefined });
    expect(await p.duzenle("d1", [{ addSheet: { properties: { title: "yeni" } } }])).toEqual({ ok: true, deger: undefined });
    expect(r.giden).toEqual([
      { yontem: "post", adres: "/kok/aktarici/db/tablo/yaz", govde: { ortam: "deneme", dosya: "d1", yazimlar: [{ aralik: "'a'!B2", degerler: [["x"]] }] } },
      { yontem: "post", adres: "/kok/aktarici/db/tablo/yaz", govde: { ortam: "deneme", dosya: "d1", yazimlar: [{ aralik: "'a'!A1", degerler: [["1"]] }, { aralik: "'b'!A1", degerler: [["2"]] }] } },
      { yontem: "post", adres: "/kok/aktarici/db/tablo/duzenle", govde: { ortam: "deneme", dosya: "d1", istekler: [{ addSheet: { properties: { title: "yeni" } } }] } },
    ]);
  });

  it("bilgi and yapi are GETs with the file named in the address", async () => {
    const r = sahteAktarici((yol) =>
      yol.startsWith("bilgi") ? { status: 200, govde: { bilgi: { ad: "Deneme", locale: "tr_TR", saatDilimi: "Europe/Istanbul", sekmeler: [{ sekmeId: 3, ad: "liste", satir: 1000, sutun: 26 }] } } } : { status: 200, govde: { yapi: { meta: {}, sekmeler: [] } } },
    );
    const p = sheetsDb(r.getir);
    const b = await p.bilgi("d 1");
    expect(b.ok && b.deger.sekmeler[0]?.sekmeId).toBe(3);
    expect(await p.yapi("d 1")).toEqual({ ok: true, deger: { meta: {}, sekmeler: [] } });
    expect(r.giden.map((g) => [g.yontem, g.adres])).toEqual([["get", "/aktarici/db/tablo/bilgi?ortam=deneme&dosya=d%201"], ["get", "/aktarici/db/tablo/yapi?ortam=deneme&dosya=d%201"]]);
  });

  it("the start-up read keeps the last answer and hands it out again when the relay says nothing changed", async () => {
    const r = sahteAktarici((_y, g) =>
      g?.surum === 5 ? { status: 200, govde: { degismedi: true, surum: 5 } } : { status: 200, govde: { surum: 5, dosyalar: { d1: { ad: "Deneme", locale: "tr_TR", saatDilimi: "Europe/Istanbul", sekmeler: [] } }, yok: ["d2"] } },
    );
    const p = sheetsDb(r.getir);
    const a = await p.ofis(["d1", "d2"]);
    expect(a.ok && [a.deger.surum, a.deger.yok, Object.keys(a.deger.dosyalar)]).toEqual([5, ["d2"], ["d1"]]);
    const b = await p.ofis(["d1", "d2"]);
    expect(b).toEqual(a);
    expect(r.giden[1]?.govde?.surum).toBe(5);
    // another list of files is another question
    await p.ofis(["d1"]);
    expect(r.giden[2]?.govde?.surum).toBeUndefined();
  });

  it("the copy-in returns the counts the relay saw", async () => {
    const tablolar = [{ ad: "liste", sekmeId: 3, satirSayisi: 1000, sutunSayisi: 26, doluSatir: 12, ozet: "ab" }];
    const r = sahteAktarici(() => ({ status: 200, govde: { ad: "Deneme", tablolar } }));
    expect(await sheetsDb(r.getir).kopyala("d1")).toEqual({ ok: true, deger: { ad: "Deneme", tablolar } });
    expect(r.giden[0]?.adres).toBe("/aktarici/db/tablo/kopyala");
  });

  it.each([
    [401, { kod: "giris_yok" }, { kod: "giris_yok" }],
    [403, { kod: "yonetici_degil" }, { kod: "db_yonetici_degil" }],
    [403, { kod: "tablo_izinli_degil" }, { kod: "yetki_yok" }],
    [403, { kod: "silme_yasak" }, { kod: "silme_yasak" }],
    [403, { kod: "kopya_okunamadi" }, { kod: "kopya_okunamadi" }],
    [404, { kod: "sekme_yok", sekme: "liste" }, { kod: "sekme_yok", p: { sekme: "liste" } }],
    [404, { kod: "dosya_yok" }, { kod: "db_tablo_yok" }],
    [400, { kod: "aralik_gecersiz", aralik: "'a'!Z99" }, { kod: "aralik_gecersiz", p: { aralik: "'a'!Z99" } }],
    [400, { kod: "canli_kapali" }, { kod: "db_canli_kapali" }],
    [400, { kod: "istek_gecersiz" }, { kod: "baglanti_yok" }],
    [409, { kod: "yeniden_dene" }, { kod: "yeniden_dene" }],
    [429, { kod: "gunluk_sinir", kalan: 4 }, { kod: "db_gunluk_sinir", p: { kalan: "4" } }],
    [429, { kod: "db_kota" }, { kod: "db_kota" }],
    [503, { kod: "db_yok" }, { kod: "db_yok" }],
    [502, { kod: "tablo_bozuk" }, { kod: "db_tablo_bozuk" }],
    [502, { kod: "baglanti_yok" }, { kod: "baglanti_yok" }],
    [500, null, { kod: "baglanti_yok" }],
  ])("a %i answer %j becomes %j for every call", async (status, govde, beklenen) => {
    const r = sahteAktarici(() => ({ status, govde }));
    const p = sheetsDb(r.getir);
    const hepsi = [await p.oku("d", "'a'!A1"), await p.okuCok("d", ["'a'!A1"]), await p.yaz("d", "'a'!A1", [["x"]]), await p.yazCok("d", [{ aralik: "'a'!A1", degerler: [["x"]] }]), await p.duzenle("d", [{}]), await p.bilgi("d"), await p.yapi("d")];
    for (const s of hepsi) expect(s).toEqual({ ok: false, ...beklenen });
    // never the per-minute "kota": there is no budget here
    expect(hepsi.some((s) => !s.ok && s.kod === "kota")).toBe(false);
  });

  it("a write carries the hash of what the guard read, and the relay's conflict comes back as cakisma", async () => {
    const giden: Record<string, unknown>[] = [];
    let durum = 200;
    const p = sheetsDb(async (_a, init) => {
      giden.push(JSON.parse(init.body ?? "{}") as Record<string, unknown>);
      return { status: durum, json: async () => (durum === 200 ? { surum: 2 } : { kod: "cakisma" }) };
    });
    const yazim = [{ aralik: "'a'!A1", degerler: [["x"]] }];
    const gorulen = { araliklar: ["'a'!A1:B1"], deger: [[["eski", ""]]] };
    expect((await p.yazCok("d1", yazim, gorulen)).ok).toBe(true);
    expect(giden[0]?.beklenen).toEqual({ r: gorulen.araliklar, h: beklenenOzeti(gorulen.deger) });
    durum = 409;
    expect(await p.yazCok("d1", yazim, gorulen)).toEqual({ ok: false, kod: "cakisma" });
  });

  it("takes new numbers from the database; null when none can be taken", async () => {
    const giden: string[] = [];
    let y: { status: number; json: () => Promise<unknown> } = { status: 200, json: async () => ({ son: 12 }) };
    const p = sheetsDb(async (a, init) => {
      giden.push(`${a} ${init.body}`);
      return y;
    });
    expect(await p.numaraAyir("bag", "G", "kk", 2, 9)).toBe(12);
    expect(giden[0]).toBe('/aktarici/db/tablo/numara {"ortam":"deneme","dosya":"bag","onek":"G","adet":2,"en":9}');
    y = { status: 502, json: async () => ({ kod: "numara_sekmesi_yok" }) };
    expect(await p.numaraAyir("bag", "G", "kk", 1, 0)).toBeNull();
  });

  it("a lost connection and a body that is not JSON are baglanti_yok, never a throw", async () => {
    const kopuk: Getir = async () => {
      throw new Error("ag");
    };
    const p = sheetsDb(kopuk);
    expect(await p.oku("d", "'a'!A1")).toEqual({ ok: false, kod: "baglanti_yok" });
    expect(await p.yaz("d", "'a'!A1", [["x"]])).toEqual({ ok: false, kod: "baglanti_yok" });
    const bozuk: Getir = async () => ({ status: 200, json: async () => { throw new Error("json"); } });
    expect(await sheetsDb(bozuk).bilgi("d")).toEqual({ ok: false, kod: "baglanti_yok" });
    const eksik = sahteAktarici(() => ({ status: 200, govde: { surum: 1, degerler: [] } }));
    expect(await sheetsDb(eksik.getir).okuCok("d", ["'a'!A1"])).toEqual({ ok: false, kod: "baglanti_yok" });
  });
});

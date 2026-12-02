import { afterEach, describe, expect, it } from "vitest";
import { bakimOku, bakimYaz } from "../cekirdek/bakim";
import type { Getir, GetirYanit } from "./oauth";
import { sheetsDb } from "./sheetsDb";
import { hataMetni } from "../cekirdek/hata";
import { yedekAktarici } from "./yedek";

function sahte(cevap: (yol: string, govde: Record<string, unknown>) => { status: number; govde?: unknown; bayt?: Uint8Array }) {
  const giden: { adres: string; govde: Record<string, unknown> }[] = [];
  const getir: Getir = async (adres, init) => {
    const govde = (init.body ? JSON.parse(init.body) : {}) as Record<string, unknown>;
    giden.push({ adres, govde });
    const c = cevap(adres.replace("/aktarici/db/tablo/", ""), govde);
    const y: GetirYanit = { status: c.status, json: async () => c.govde, ...(c.bayt ? { arrayBuffer: async () => (c.bayt as Uint8Array).slice().buffer } : {}) };
    return y;
  };
  return { getir, giden };
}
const BAKIM_KAPALI = { acik: false, neden: "", kim: "", zaman: "" };
const DURUM = { bugunAlindi: false, indirmeGerekli: false, sonYazma: "2026-11-23T07:00:00Z", tablolar: [], bakim: BAKIM_KAPALI };

afterEach(() => bakimYaz(false));

describe("the backup calls of the page", () => {
  it("every call names the environment; the daily one says it is automatic", async () => {
    const r = sahte((yol) => (yol === "yedek-durum" ? { status: 200, govde: DURUM } : yol === "yedek-liste" ? { status: 200, govde: { yedekler: [] } } : { status: 200, govde: { zaten: true } }));
    const k = yedekAktarici(r.getir);
    expect((await k.durum()).ok).toBe(true);
    expect(await k.al(true)).toEqual({ ok: true, deger: { zaten: true } });
    await k.al();
    expect(await k.liste()).toEqual({ ok: true, deger: [] });
    expect(r.giden.map((g) => g.govde)).toEqual([{ ortam: "canli" }, { ortam: "canli", otomatik: true }, { ortam: "canli" }, { ortam: "canli" }]);
  });

  it("a failed backup, a refused restore and a member are said by their own codes", async () => {
    const r = sahte((yol) => (yol === "yedek" ? { status: 502, govde: { kod: "yedek_dogrulanamadi" } } : yol === "geri-yukle" ? { status: 502, govde: { kod: "geri_yukleme_yarim", yarim: true, once: "KCD Yedek 2026-11-23 10.00.00 geri yükleme öncesi.zip" } } : { status: 403, govde: { kod: "yonetici_degil" } }));
    const k = yedekAktarici(r.getir);
    expect(await k.al()).toEqual({ ok: false, kod: "yedek_dogrulanamadi" });
    expect(await k.geriYukle("f1", "KCD Yedek 2026-11-22.zip")).toEqual({ ok: false, kod: "geri_yukleme_yarim", p: { yarim: "1", once: "KCD Yedek 2026-11-23 10.00.00 geri yükleme öncesi.zip" } });
    expect(r.giden.at(-1)?.govde).toEqual({ ortam: "canli", dosyaId: "f1", onay: "KCD Yedek 2026-11-22.zip" });
    expect(await k.liste()).toEqual({ ok: false, kod: "db_yonetici_degil" });
  });

  it("16-U-14b: a restore asked to go on without the safety copy sends onceYedeksiz; the reason (neden) comes back", async () => {
    const r = sahte((_yol, g) => (g.onceYedeksiz === true ? { status: 200, govde: { zaman: "z", kim: "k", ad: "a.zip", once: null, durum: "tamam" } } : { status: 502, govde: { kod: "yedek_once_alinamadi", neden: "yedek_cok_buyuk" } }));
    const k = yedekAktarici(r.getir);
    expect(await k.geriYukle("f1", "a.zip")).toEqual({ ok: false, kod: "yedek_once_alinamadi", p: { neden: "yedek_cok_buyuk" } });
    expect(r.giden.at(-1)?.govde).toEqual({ ortam: "canli", dosyaId: "f1", onay: "a.zip" });
    expect((await k.geriYukle("f1", "a.zip", { onceYedeksiz: true })).ok).toBe(true);
    expect(r.giden.at(-1)?.govde).toEqual({ ortam: "canli", dosyaId: "f1", onay: "a.zip", onceYedeksiz: true });
  });

  it("a download is the file's bytes; a refusal is not saved as a file", async () => {
    const r = sahte((_yol, g) => (g.dosyaId === "f1" ? { status: 200, bayt: new Uint8Array([80, 75, 3, 4]) } : { status: 422, govde: { kod: "yedek_bozuk" } }));
    const k = yedekAktarici(r.getir);
    const iyi = await k.indir("f1");
    expect(iyi.ok && iyi.deger.size).toBe(4);
    expect(await k.indir("f2")).toEqual({ ok: false, kod: "yedek_bozuk" });
  });

  it("a dead connection is 'baglanti_yok'", async () => {
    const k = yedekAktarici(async () => {
      throw new Error("ag");
    });
    expect(await k.durum()).toEqual({ ok: false, kod: "baglanti_yok" });
    expect(await k.indir("f1")).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("the maintenance state the relay answers is remembered by the page", async () => {
    const r = sahte((yol, g) => (yol === "bakim" ? { status: 200, govde: { bakim: { ...BAKIM_KAPALI, acik: g.acik === true } } } : { status: 200, govde: { ...DURUM, bakim: { ...BAKIM_KAPALI, acik: true } } }));
    const k = yedekAktarici(r.getir);
    await k.bakim(true);
    expect(bakimOku()).toBe(true);
    await k.bakim(false);
    expect(bakimOku()).toBe(false);
    await k.durum();
    expect(bakimOku()).toBe(true);
  });
});

describe("maintenance as the table plug learns it", () => {
  it("a read that carries the mark turns it on, one without turns it off; a refused write says 'bakimda'", async () => {
    let acik = true;
    const r = sahte((yol) => (yol === "oku" ? { status: 200, govde: { surum: 1, degerler: [[]], ...(acik ? { bakim: true } : {}) } } : yol === "ofis" ? { status: 200, govde: { degismedi: false, surum: 1, dosyalar: {}, yok: [], ...(acik ? { bakim: true } : {}) } } : acik ? { status: 423, govde: { kod: "bakimda" } } : { status: 200, govde: { surum: 2 } }));
    const p = sheetsDb(r.getir);
    await p.oku("d1", "'a'!A1");
    expect(bakimOku()).toBe(true);
    acik = false;
    await p.ofis(["d1"]);
    expect(bakimOku()).toBe(false);
    acik = true;
    expect(await p.yaz("d1", "'a'!A1", [["x"]])).toEqual({ ok: false, kod: "bakimda" });
    expect(bakimOku()).toBe(true);
    acik = false;
    await p.yaz("d1", "'a'!A1", [["x"]]);
    expect(bakimOku()).toBe(false);
  });
});

describe("2.19.2: a refused or unknown backup code is said as it is, and only a real failure to connect says so", () => {
  it("the door's refusal keeps its own code and names the step in words", async () => {
    const r = sahte(() => ({ status: 502, govde: { kod: "drive_yasak", adim: "bayt" } }));
    const s = await yedekAktarici(r.getir).al();
    expect(s).toEqual({ ok: false, kod: "drive_yasak", p: { adim: "Drive'a yazılırken" } });
    if (!s.ok) expect(hataMetni(s.kod, s.p)).toBe("Program bu Drive isteğine izin vermedi; yedek alınamadı. Destek ile paylaşın: Drive'a yazılırken.");
  });
  it("a code the page does not know shows itself (never 'no connection')", async () => {
    const r = sahte(() => ({ status: 502, govde: { kod: "yeni_bir_kod", adim: "anlik" } }));
    const s = await yedekAktarici(r.getir).al();
    expect(s).toEqual({ ok: false, kod: "yedek_kod_bilinmiyor", p: { kod: "yeni_bir_kod", adim: "Kayıtlar okunurken" } });
    if (!s.ok) expect(hataMetni(s.kod, s.p)).toBe("Yedek alınamadı. Destek ile paylaşın: yeni_bir_kod (Kayıtlar okunurken).");
  });
  it("only a call that did not get through says the connection is down", async () => {
    const giden: Getir = async () => { throw new Error("ag"); };
    expect(await yedekAktarici(giden).al()).toEqual({ ok: false, kod: "baglanti_yok" });
    const r = sahte(() => ({ status: 502, govde: { kod: "baglanti_yok" } }));
    expect(await yedekAktarici(r.getir).al()).toEqual({ ok: false, kod: "baglanti_yok" });
  });
});


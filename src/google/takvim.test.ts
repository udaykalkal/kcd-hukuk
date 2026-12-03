import { describe, expect, it } from "vitest";
import type { Getir, GetirYanit } from "./oauth";
import { olayKimligi, takvimRest, type TakvimGirdi, type TakvimPlug } from "./takvim";
import { takvimSahte } from "./takvim.sahte";

const TAKVIM = "kcd-durusma";
const GIRDI: TakvimGirdi = { takvim: TAKVIM, baslik: "Duruşma · D-0118", yer: "İst. 3. Asliye", baslangic: "2026-12-03T10:30:00", bitis: "2026-12-03T11:30:00", tumGun: false, aciklama: "KCD\nKCD-ID: E-0501-k2/m-durusma", katilimcilar: ["ay@kcd.test"] };
const TUM_GUN: TakvimGirdi = { ...GIRDI, baslangic: "2026-12-04", bitis: "2026-12-05", tumGun: true, aciklama: "KCD-ID: E-0502-k1/m-durusma", katilimcilar: [] };

/** The contract every Calendar plug keeps, run against the fake and against the REST adapter over a fake server. */
function sozlesme(ad: string, kur: () => { plug: TakvimPlug; elleSil(id: string): void }) {
  describe(`Calendar plug: ${ad}`, () => {
    it("creates, reads back, finds by marker, updates and deletes", async () => {
      const { plug } = kur();
      const id = await plug.olustur(TAKVIM, GIRDI);
      expect(id.ok).toBe(true);
      const eid = id.ok ? id.deger : "";
      const o = await plug.al(TAKVIM, eid);
      expect(o.ok && o.deger).toMatchObject({ baslik: "Duruşma · D-0118", yer: "İst. 3. Asliye", baslangic: "2026-12-03T10:30:00", bitis: "2026-12-03T11:30:00", tumGun: false, katilimcilar: ["ay@kcd.test"], tekrarli: false });
      const b = await plug.bul(TAKVIM, "KCD-ID: E-0501-k2/m-durusma");
      expect(b.ok && b.deger?.id).toBe(eid);
      expect((await plug.bul(TAKVIM, "KCD-ID: E-9999/m-durusma")).ok).toBe(true);
      expect(await plug.guncelle(TAKVIM, eid, { ...GIRDI, baslangic: "2026-12-03T14:00:00", bitis: "2026-12-03T15:00:00" })).toMatchObject({ ok: true });
      const g = await plug.al(TAKVIM, eid);
      expect(g.ok && g.deger?.baslangic).toBe("2026-12-03T14:00:00");
      expect(await plug.sil(TAKVIM, eid)).toMatchObject({ ok: true });
      const yok = await plug.al(TAKVIM, eid);
      expect(yok.ok && yok.deger).toBeNull();
      expect(await plug.sil(TAKVIM, eid)).toMatchObject({ ok: true });
    });
    it("an all-day event keeps its dates; a range lists what overlaps", async () => {
      const { plug } = kur();
      await plug.olustur(TAKVIM, GIRDI);
      await plug.olustur(TAKVIM, TUM_GUN);
      const l = await plug.listele(TAKVIM, "2026-12-04", "2026-12-05");
      expect(l.ok && l.deger.map((x) => [x.baslangic, x.tumGun])).toEqual([["2026-12-04", true]]);
      const hepsi = await plug.listele(TAKVIM, "2026-12-01", "2026-12-31");
      expect(hepsi.ok && hepsi.deger).toHaveLength(2);
    });
    it("an event that is not there answers null, not an error", async () => {
      const { plug } = kur();
      const r = await plug.al(TAKVIM, "yok");
      expect(r.ok && r.deger).toBeNull();
    });
  });
}

sozlesme("fake", () => {
  const f = takvimSahte();
  return { plug: f, elleSil: (id) => f.elleSil(TAKVIM, id) };
});

/** A server for the few endpoints the adapter calls, over the same in-memory events. */
function sahteSunucu() {
  const olaylar = new Map<string, Record<string, unknown>>();
  const istekler: { yontem: string; buyukMu: boolean; adres: string; govde?: Record<string, unknown> }[] = [];
  let hata: number | null = null;
  let sayac = 0;
  const yanit = (status: number, g: unknown): GetirYanit => ({ status, json: async () => g });
  const getir: Getir = async (adres, init) => {
    const govde = init.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    istekler.push({ yontem: init.method.toLowerCase(), buyukMu: init.method === init.method.toUpperCase(), adres, ...(govde ? { govde } : {}) });
    if (hata) {
      const k = hata;
      hata = null;
      return yanit(k, { error: { message: k === 429 ? "Rate limit exceeded" : "x" } });
    }
    const u = new URL(adres);
    const parca = u.pathname.split("/");
    const id = parca[6] ? decodeURIComponent(parca[6]) : "";
    if (init.method.toLowerCase() === "post") {
      const yeni = typeof govde?.id === "string" ? govde.id : `ev_${++sayac}`;
      if (olaylar.has(yeni)) return yanit(409, { error: { message: "The requested identifier already exists." } });
      olaylar.set(yeni, { ...govde, id: yeni });
      return yanit(200, { id: yeni });
    }
    if (init.method.toLowerCase() === "patch") {
      const var_ = olaylar.get(id);
      if (!var_) return yanit(404, {});
      olaylar.set(id, { ...var_, ...govde });
      return yanit(200, { id });
    }
    if (init.method.toLowerCase() === "delete") {
      if (!olaylar.has(id)) return yanit(410, {});
      olaylar.delete(id);
      return yanit(204, null);
    }
    if (id) return olaylar.has(id) ? yanit(200, olaylar.get(id)) : yanit(404, {});
    const q = u.searchParams.get("q");
    const bas = u.searchParams.get("timeMin")?.slice(0, 10);
    const bit = u.searchParams.get("timeMax")?.slice(0, 10);
    const items = [...olaylar.values()].filter((o) => {
      const s = (o.start as { dateTime?: string; date?: string }).dateTime ?? (o.start as { date?: string }).date ?? "";
      return (!q || String(o.description).includes(q)) && (!bas || !bit || (s.slice(0, 10) >= bas && s.slice(0, 10) < bit));
    });
    return yanit(200, { items });
  };
  return { getir, istekler, olaylar, hataVer: (k: number) => void (hata = k) };
}

sozlesme("REST over a fake server", () => {
  const s = sahteSunucu();
  return { plug: takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir), elleSil: (id) => void s.olaylar.delete(id) };
});

describe("Calendar REST adapter", () => {
  it("sends no invitations on create, update or delete, and writes the time zone", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const id = await p.olustur(TAKVIM, GIRDI);
    await p.guncelle(TAKVIM, id.ok ? id.deger : "", GIRDI);
    await p.sil(TAKVIM, id.ok ? id.deger : "");
    for (const i of s.istekler) expect(i.adres).toContain("sendUpdates=none");
    expect(s.istekler[0]?.govde).toMatchObject({ start: { dateTime: "2026-12-03T10:30:00", timeZone: "Europe/Istanbul" }, attendees: [{ email: "ay@kcd.test" }] });
  });
  it("R-27: an event made with a fixed id is made once; the second maker is answered with the first one's id", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const kimlik = await olayKimligi("KCD-ID: E-0501-k2/m-durusma");
    expect(kimlik).toMatch(/^[0-9a-f]{32}$/);
    expect(await olayKimligi("KCD-ID: E-0501-k2/m-durusma")).toBe(kimlik);
    const a = await p.olustur(TAKVIM, GIRDI, kimlik);
    const b = await p.olustur(TAKVIM, GIRDI, kimlik);
    expect(a).toMatchObject({ ok: true, deger: kimlik });
    expect(b).toMatchObject({ ok: true, deger: kimlik });
    expect(s.olaylar.size).toBe(1);
  });
  it("R-27: an event removed earlier (in Calendar's bin) comes back under its fixed id instead of failing", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const kimlik = await olayKimligi("KCD-ID: E-0501-k2/m-durusma");
    s.olaylar.set(kimlik, { ...GIRDI, id: kimlik, status: "cancelled" });
    const b = await p.olustur(TAKVIM, GIRDI, kimlik);
    expect(b).toMatchObject({ ok: true, deger: kimlik });
    expect(s.olaylar.get(kimlik)).toMatchObject({ status: "confirmed" });
  });
  it("every request names its method in capitals: a browser sends a lower-case patch as it is, and the server refuses it", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const id = await p.olustur(TAKVIM, GIRDI);
    await p.guncelle(TAKVIM, id.ok ? id.deger : "", GIRDI);
    await p.sil(TAKVIM, id.ok ? id.deger : "");
    expect(s.istekler.map((i) => i.yontem)).toEqual(["post", "patch", "delete"]);
    expect(s.istekler.every((i) => i.buyukMu)).toBe(true);
  });
  it("sends the kind's colour as colorId and reads it back; no colour sends none", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const renkli = await p.olustur(TAKVIM, { ...GIRDI, renk: "11" });
    const duz = await p.olustur(TAKVIM, GIRDI);
    expect(s.istekler[0]?.govde).toMatchObject({ colorId: "11" });
    expect(s.istekler[1]?.govde).not.toHaveProperty("colorId");
    const o = await p.al(TAKVIM, renkli.ok ? renkli.deger : "");
    expect(o.ok && o.deger?.renk).toBe("11");
    const d = await p.al(TAKVIM, duz.ok ? duz.deger : "");
    expect(d.ok && d.deger?.renk).toBeUndefined();
  });
  it("a quota answer and a network failure are codes", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    s.hataVer(429);
    expect(await p.al(TAKVIM, "x")).toMatchObject({ ok: false, kod: "kota" });
    const kopuk = takvimRest(async () => ({ ok: true, deger: "jeton" }), async () => {
      throw new Error("fetch failed");
    });
    expect(await kopuk.olustur(TAKVIM, GIRDI)).toMatchObject({ ok: false, kod: "baglanti_yok" });
  });
  it("without a sign-in nothing is asked of Google", async () => {
    const s = sahteSunucu();
    const p = takvimRest(async () => ({ ok: false, kod: "giris_yok" }), s.getir);
    expect(await p.olustur(TAKVIM, GIRDI)).toMatchObject({ ok: false, kod: "giris_yok" });
    expect(s.istekler).toEqual([]);
  });
  it("a recurring event and a cancelled one are told apart", async () => {
    const s = sahteSunucu();
    s.olaylar.set("r1", { id: "r1", summary: "Haftalık", description: "", start: { dateTime: "2026-12-03T10:00:00+03:00" }, end: { dateTime: "2026-12-03T11:00:00+03:00" }, recurringEventId: "r0" });
    s.olaylar.set("c1", { id: "c1", status: "cancelled", summary: "x", start: { dateTime: "2026-12-03T10:00:00+03:00" }, end: { dateTime: "2026-12-03T11:00:00+03:00" } });
    const p = takvimRest(async () => ({ ok: true, deger: "jeton" }), s.getir);
    const l = await p.listele(TAKVIM, "2026-12-01", "2026-12-31");
    expect(l.ok && l.deger.map((x) => [x.id, x.tekrarli, x.baslangic])).toEqual([["r1", true, "2026-12-03T10:00:00"]]);
    const c = await p.al(TAKVIM, "c1");
    expect(c.ok && c.deger).toBeNull();
  });
});

describe("Calendar plug: what a person sees", () => {
  it("asks Google for every occurrence in Istanbul time, follows the pages and keeps the calendar's name", async () => {
    const adresler: string[] = [];
    const getir: Getir = async (adres) => {
      adresler.push(adres);
      const ilk = !adres.includes("pageToken");
      const g = { summary: "Büro duruşma takvimi", items: [{ id: ilk ? "a" : "b", summary: "Duruşma", recurringEventId: "x", start: { dateTime: "2026-12-01T09:30:00+03:00" }, end: { dateTime: "2026-12-01T10:30:00+03:00" } }, { id: `c${ilk}`, status: "cancelled" }], ...(ilk ? { nextPageToken: "2" } : {}) };
      return { status: 200, json: async () => g } as GetirYanit;
    };
    const y = await takvimRest(async () => ({ ok: true, deger: "j" }), getir).gorunenler(TAKVIM, "2026-12-01", "2026-12-02");
    expect(y.ok && [y.deger.ad, y.deger.olaylar.map((o) => [o.id, o.baslangic, o.tekrarli])]).toEqual(["Büro duruşma takvimi", [["a", "2026-12-01T09:30:00", true], ["b", "2026-12-01T09:30:00", true]]]);
    const s = new URL(adresler[0] ?? "").searchParams;
    expect([s.get("singleEvents"), s.get("timeZone"), s.get("timeMin"), s.get("timeMax")]).toEqual(["true", "Europe/Istanbul", "2026-12-01T00:00:00+03:00", "2026-12-02T00:00:00+03:00"]);
    expect(adresler).toHaveLength(2);
  });
});

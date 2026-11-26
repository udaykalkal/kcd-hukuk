import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Taslak } from "../../../alan/belge/sorgular";
import { SAKLAMA_ENFAZLA, taslakAnahtar, taslakDepodanSil, taslakOku, taslakSakla, type TaslakKaydi } from "./taslakKalici";
import { taslakAc, taslakDeposu, taslakKisiKoy, taslakNotu, taslakSaklamayiSil, taslaklarOku, taslaklariTemizle, taslakYaz } from "./taslakDurum";

const GUN = 86_400_000;
const SIMDI = new Date("2026-11-26T10:00:00Z");
const KAGIT = { tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" } as const;

function depo(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage;
}
const kayit = (id: string, yas = 1, t: Partial<Taslak> = {}): TaslakKaydi => ({
  taslak: { id, dosyaNo: "D-0001", ad: `Cevap ${id}`, sablon: "Şablonsuz", talimat: "", paragraflar: [{ id: "a", rol: "baslik", metin: "Müvekkil metni" }], surumler: [{ no: 1, kim: "A", ne: "İlk", zaman: "" }], ...t },
  acildi: SIMDI.getTime() - yas * GUN,
});

describe("taslakKalici (pure)", () => {
  it("the key is per person, lowercased", () => {
    expect(taslakAnahtar(" Ayse@KCD.com ")).toBe("kcd2:taslaklar:ayse@kcd.com");
  });
  it("writes and reads back one person's drafts", () => {
    const d = depo();
    expect(taslakSakla(d, "a@k.com", [kayit("b1"), kayit("b2")], SIMDI)).toEqual({ ok: true, atilan: 0 });
    expect(taslakOku(d, "a@k.com", SIMDI).kayitlar.map((k) => k.taslak.id)).toEqual(["b1", "b2"]);
  });
  it("never shows another person's drafts", () => {
    const d = depo();
    taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    expect(taslakOku(d, "b@k.com", SIMDI).kayitlar).toEqual([]);
    expect(taslakOku(d, "", SIMDI).kayitlar).toEqual([]);
  });
  it("drops drafts older than 30 days on load", () => {
    const d = depo();
    taslakSakla(d, "a@k.com", [kayit("yeni", 3), kayit("eski", 31)], new Date(SIMDI.getTime() - 40 * GUN));
    const o = taslakOku(d, "a@k.com", SIMDI);
    expect(o.kayitlar.map((k) => k.taslak.id)).toEqual(["yeni"]);
  });
  it("keeps at most 25, the oldest dropped, and says how many", () => {
    const d = depo();
    const hepsi = Array.from({ length: 28 }, (_, i) => kayit(`b${i}`, i / 10));
    const s = taslakSakla(d, "a@k.com", hepsi, SIMDI);
    expect(s).toEqual({ ok: true, atilan: 3 });
    const ids = taslakOku(d, "a@k.com", SIMDI).kayitlar.map((k) => k.taslak.id);
    expect(ids).toHaveLength(SAKLAMA_ENFAZLA);
    expect(ids).not.toContain("b27");
    expect(ids).toContain("b0");
  });
  it("keeps only the last 5 versions", () => {
    const d = depo();
    const surumler = Array.from({ length: 9 }, (_, i) => ({ no: 9 - i, kim: "A", ne: "x", zaman: "" }));
    taslakSakla(d, "a@k.com", [kayit("b1", 1, { surumler })], SIMDI);
    expect(taslakOku(d, "a@k.com", SIMDI).kayitlar[0]?.taslak.surumler.map((s) => s.no)).toEqual([9, 8, 7, 6, 5]);
  });
  it("corrupted JSON gives an empty list, never throws", () => {
    const d = depo();
    d.setItem(taslakAnahtar("a@k.com"), "{bozuk");
    expect(taslakOku(d, "a@k.com", SIMDI).kayitlar).toEqual([]);
    d.setItem(taslakAnahtar("a@k.com"), JSON.stringify({ v: 1, kayitlar: [{ taslak: 5 }, { taslak: { id: "x" }, acildi: 1 }, null] }));
    expect(taslakOku(d, "a@k.com", SIMDI).kayitlar).toEqual([]);
  });
  it("a refusing store (quota, private mode) returns ok:false and does not throw", () => {
    const d = { ...depo(), setItem: () => { throw new Error("QuotaExceededError"); } } as Storage;
    expect(taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI).ok).toBe(false);
    const g = { ...depo(), getItem: () => { throw new Error("denied"); } } as Storage;
    expect(taslakOku(g, "a@k.com", SIMDI).kayitlar).toEqual([]);
  });
  it("an empty list removes the key", () => {
    const d = depo();
    taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    taslakSakla(d, "a@k.com", [], SIMDI);
    expect(d.getItem(taslakAnahtar("a@k.com"))).toBeNull();
  });
  it("deleting is only this person's key", () => {
    const d = depo();
    taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    taslakSakla(d, "b@k.com", [kayit("b9")], SIMDI);
    expect(taslakDepodanSil(d, "a@k.com")).toBe(true);
    expect(taslakOku(d, "a@k.com", SIMDI).kayitlar).toEqual([]);
    expect(taslakOku(d, "b@k.com", SIMDI).kayitlar).toHaveLength(1);
  });
});

describe("drafts follow the person (store + Çıkış)", () => {
  let d: Storage;
  beforeEach(() => {
    d = depo();
    taslaklariTemizle();
    taslakKisiKoy("", SIMDI, d);
  });
  afterEach(() => {
    taslaklariTemizle();
    taslakKisiKoy("", SIMDI, d);
  });

  it("A signs out, B signs in and sees none of A's, A signs back and sees them", () => {
    taslakKisiKoy("a@k.com", SIMDI, d);
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    expect(taslaklarOku()).toHaveLength(1);
    expect(taslakDeposu.temizle()).toBe(1); // Çıkış
    expect(taslaklarOku()).toEqual([]);
    taslakKisiKoy("b@k.com", SIMDI, d);
    expect(taslaklarOku()).toEqual([]);
    taslakAc(KAGIT, "Şablonsuz", "", "", "B");
    taslakDeposu.temizle(); // a change of person
    taslakKisiKoy("a@k.com", SIMDI, d);
    expect(taslaklarOku().map((t) => t.surumler[0]?.kim)).toEqual(["A"]);
    taslakDeposu.temizle();
    taslakKisiKoy("b@k.com", SIMDI, d);
    expect(taslaklarOku().map((t) => t.surumler[0]?.kim)).toEqual(["B"]);
  });

  it("a draft already saved to Drive and unchanged is not copied (Drive holds it); a changed one is", () => {
    taslakKisiKoy("a@k.com", SIMDI, d);
    const t1 = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    const t2 = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakYaz({ ...t1, drive: { no: 1, url: "u", ad: "x" } });
    taslakYaz({ ...t2, drive: { no: 1, url: "u", ad: "y" }, degisti: "10:00" });
    taslakDeposu.temizle();
    taslakKisiKoy("", SIMDI, d);
    taslakKisiKoy("a@k.com", SIMDI, d);
    const geri = taslaklarOku();
    expect(geri).toHaveLength(1);
    expect(geri[0]?.drive?.ad).toBe("y");
  });

  it("drafts older than 30 days are dropped when they come back", () => {
    taslakKisiKoy("a@k.com", SIMDI, d);
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakDeposu.temizle();
    taslakKisiKoy("", SIMDI, d);
    taslakKisiKoy("a@k.com", new Date(Date.now() + 31 * GUN), d);
    expect(taslaklarOku()).toEqual([]);
  });

  it("a refused store does not break Çıkış: it says so in one line and goes on", () => {
    const bozuk = { ...d, setItem: () => { throw new Error("Quota"); } } as Storage;
    taslakKisiKoy("a@k.com", SIMDI, bozuk);
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    expect(() => taslakDeposu.temizle()).not.toThrow();
    expect(taslaklarOku()).toEqual([]);
    expect(taslakNotu()).toBe("Taslaklar bu cihazda saklanamadı");
  });

  it("with nobody known, nothing is written", () => {
    taslakAc(KAGIT, "Şablonsuz", "", "", "?");
    taslakDeposu.temizle();
    expect(d.length).toBe(0);
  });

  it("'Taslaklarımı bu cihazdan sil' removes only this person's copies and the memory ones", () => {
    taslakKisiKoy("a@k.com", SIMDI, d);
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakDeposu.temizle();
    taslakKisiKoy("b@k.com", SIMDI, d);
    taslakAc(KAGIT, "Şablonsuz", "", "", "B");
    taslakDeposu.temizle();
    taslakKisiKoy("a@k.com", SIMDI, d);
    expect(taslaklarOku()).toHaveLength(1);
    taslakSaklamayiSil(d);
    expect(taslaklarOku()).toEqual([]);
    taslakKisiKoy("", SIMDI, d);
    taslakKisiKoy("a@k.com", SIMDI, d);
    expect(taslaklarOku()).toEqual([]);
    taslakKisiKoy("b@k.com", SIMDI, d);
    expect(taslaklarOku()).toHaveLength(1);
  });
});

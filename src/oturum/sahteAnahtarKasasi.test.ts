import { describe, expect, it } from "vitest";
import { anahtarKasasiSahte } from "./sahteAnahtarKasasi";
import { sahteKaynakHazir } from "./sahteKaynak";
import { yedekSahte } from "./sahteYedek";

describe("19-SB-02: the made-up key vault tells the health of its keys and renews one", () => {
  it("each office key carries a health (or null); a renewed key keeps its id and name and is tried once", async () => {
    const kasa = anahtarKasasiSahte({ yonetici: true, ofis: [{ ad: "A", anahtar: "x".repeat(24), saglik: { durum: "reddedildi", zaman: "2026-11-24T08:00:00Z" } }, { ad: "B", anahtar: "y".repeat(24) }] });
    const once = await kasa.durum();
    expect(once.ok && once.deger.ofisListe.map((k) => k.saglik)).toEqual([{ durum: "reddedildi", zaman: "2026-11-24T08:00:00Z" }, null]);
    const id = once.ok ? (once.deger.ofisListe[0]?.id ?? "") : "";
    const yeni = await kasa.yenile(id, "z".repeat(20) + "WXYZ", "ofis");
    expect(yeni).toMatchObject({ ok: true, deger: { id, ad: "A", son4: "WXYZ", saglik: { durum: "calisiyor" } } });
    expect(JSON.stringify(yeni)).not.toContain("zzzz");
    expect(await kasa.yenile("yok", "z".repeat(24), "ofis")).toEqual({ ok: false, kod: "anahtar_yok" });
    expect(await kasa.yenile(id, "kisa", "ofis")).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await anahtarKasasiSahte({ yonetici: false }).yenile("k1", "z".repeat(24), "ofis")).toEqual({ ok: false, kod: "yonetici_degil" });
  });

  it("the fake office (yonetici) has four keys: working, refused, two not tried yet; and a backup with a second-copy state", async () => {
    const k = await sahteKaynakHazir("?sahte=vitrin,yonetici");
    const d = await k.anahtarKasasi?.durum();
    expect(d?.ok && d.deger.ofisListe.map((x) => x.saglik?.durum ?? null)).toEqual(["calisiyor", "reddedildi", null, null]);
    const y = await k.yedek?.durum();
    expect(y?.ok && y.deger.son?.ikinciKopya?.durum).toBe("tamam");
    // a backup taken now carries it too (the card must not lose the line after the first backup of the day)
    const yeni = await k.yedek?.al();
    expect(yeni?.ok && yeni.deger.son?.ikinciKopya?.durum).toBe("tamam");
  });

  it("a made-up backup has no second copy unless asked for", async () => {
    const r = await yedekSahte().al();
    expect(r.ok && r.deger.son?.ikinciKopya).toBeUndefined();
  });
});

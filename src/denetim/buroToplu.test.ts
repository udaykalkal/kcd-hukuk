import { describe, expect, it } from "vitest";
import { kur } from "../oturum/sahteKur";
import type { Oturum } from "../oturum/oturum";
import { onizle, uygula } from "../servis/topluIceAktar";

const R = (o: Record<string, unknown>) => ({ gecerliBas: "2026-01-01", kaynak: "https://example.test/rg", okunma: "2026-11-20", guven: "yüksek", ...o });
const AAUT = R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "20.000,00" });

/** A session whose commands answer as a script says. Only what `uygula` touches. */
function sahteOturum(cevap: (ad: string, girdi: Record<string, unknown>) => string, kayit: { ad: string; girdi: Record<string, unknown> }[] = []): Oturum {
  let n = 0;
  return {
    komutNo: () => `k${++n}`,
    komut: async (ad: string, girdi: Record<string, unknown>) => {
      kayit.push({ ad, girdi });
      const d = cevap(ad, girdi);
      return { yanit: d === "reddedildi" ? { durum: "reddedildi", kod: "x" } : { durum: d, komutId: `k${n}` }, uyarilar: [], etkinlik: null, geriAlinabilir: false };
    },
  } as unknown as Oturum;
}

async function hazir() {
  const k = await kur();
  const m = k.o.al().magaza as never;
  const metin = JSON.stringify({ rakamlar: [AAUT], onaylar: [] });
  return { o: onizle(metin, m, new Date("2026-11-26T10:00:00Z")) };
}

describe("buro denetimi: toplu içe aktar", () => {
  it("R-5a: a figure whose write clashed (cakisma) must not be counted as written", async () => {
    const { o } = await hazir();
    expect(o.sayac.yeni).toBe(1);
    const s = await uygula(sahteOturum((ad) => (ad === "topluIceAktarildi" ? "yazildi" : "cakisma")), o, "AY", new Date("2026-11-26T10:00:00Z"));
    expect(s.rakam).toBe(0);
    expect(s.hata).toBeTruthy();
  });

  it("R-5b: the audit date is the Istanbul day (01:00 on 3 Dec is 3 Dec, not 2 Dec)", async () => {
    const k = await kur();
    const m = k.o.al().magaza as never;
    // one figure + one approval of a calculator that does not wait for another figure
    const { onayKalemleri } = await import("../alan/hesap/ofisOnay");
    const serbest = onayKalemleri().find((x) => x.rakam.length === 0);
    if (!serbest) throw new Error("no approval item without a figure");
    const metin = JSON.stringify({ rakamlar: [], onaylar: [{ id: serbest.id, not: "kontrol edildi" }] });
    const o = onizle(metin, m, new Date("2026-12-02T22:00:00Z"));
    const kayit: { ad: string; girdi: Record<string, unknown> }[] = [];
    await uygula(sahteOturum(() => "yazildi", kayit), o, "AY", new Date("2026-12-02T22:00:00Z"));
    const onay = kayit.find((x) => x.ad === "ayarYaz" && x.girdi.anahtar === "ofisOnay");
    expect(onay).toBeTruthy();
    expect(String(onay?.girdi.deger)).toContain("03.12.2026");
  });
});

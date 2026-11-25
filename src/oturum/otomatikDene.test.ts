import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function hazir() {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("a write that had to wait", () => {
  it("is made again by itself when its wait has passed; nobody presses 'Şimdi yaz'", async () => {
    const t = await hazir();
    // the write itself is refused because the minute's share of requests is used up: the save goes to the waiting list
    const asil = t.sheets.yazCok.bind(t.sheets);
    let dusuk = 2; // the save and its recording attempt are both refused
    t.sheets.yazCok = (async (...a: Parameters<typeof asil>) => {
      if (dusuk > 0) {
        dusuk -= 1;
        return { ok: false, kod: "kota" };
      }
      return asil(...a);
    }) as typeof t.sheets.yazCok;
    const y = await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Kendiliğinden yazılacak görev", dosya: "D-0001", son: "2026-11-25" });
    expect(y.yanit.durum).toBe("bekliyor");
    expect(t.oturum.al().bekleyen).toHaveLength(1);
    for (let d = 0; d < 6 && t.oturum.al().bekleyen.length > 0; d++) {
      t.ileri(61_000);
      await vi.advanceTimersByTimeAsync(61_000);
    }
    expect(t.oturum.al().bekleyen).toHaveLength(0);
  });

  it("one timer for the earliest due item; kapat() clears it, so a closing page retries nothing", async () => {
    const t = await hazir();
    const asil = t.sheets.yazCok.bind(t.sheets);
    t.sheets.yazCok = (async () => ({ ok: false, kod: "kota" })) as typeof t.sheets.yazCok;
    const y = await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Sayfa kapanırsa yazılmaz", dosya: "D-0001", son: "2026-11-25" });
    expect(y.yanit.durum).toBe("bekliyor");
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    t.sheets.yazCok = asil;
    t.oturum.kapat();
    expect(vi.getTimerCount()).toBe(0);
    t.ileri(300_000);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(t.oturum.al().bekleyen).toHaveLength(1);
  });

  it("with nothing waiting no timer does anything", async () => {
    const t = await hazir();
    expect(t.oturum.al().bekleyen).toHaveLength(0);
    t.ileri(120_000);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(t.oturum.al().bekleyen).toHaveLength(0);
  });
});

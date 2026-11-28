import { describe, expect, it } from "vitest";
import type { Oturum } from "./oturum";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

const UYG = SAHTE_DOSYA.uygulama as string;
const gorevler = (o: Oturum) => o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar ?? [];

describe("optimistic commands (5.13)", () => {
  it("a new görev is on the screen before the sheet holds it", async () => {
    const { o, sheets } = await kur();
    const gorulen: { ekranda: number; tabloda: number }[] = [];
    o.abone(() => gorulen.push({ ekranda: gorevler(o).length, tabloda: sheets.hucreler(UYG, "GÖREVLER").length - 1 }));
    const y = await o.komut("gorevEkle", { komutId: "g1", is: "Bilirkişi raporunu oku", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(gorulen.some((g) => g.ekranda === 1 && g.tabloda === 0)).toBe(true);
    expect(gorevler(o)).toHaveLength(1);
  });

  it("a ticked görev shows closed at once; a refused write puts it back as it was", async () => {
    const { o, sheets } = await kur();
    await o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    const no = gorevler(o)[0]?.kayitNo ?? "";
    const durum = () => String(gorevler(o)[0]?.alanlar.durum?.deger);
    expect(durum()).toBe("Açık");
    const gorulen: string[] = [];
    o.abone(() => gorulen.push(durum()));
    expect((await o.komut("gorevTamamla", { komutId: "g2", gorev: no })).yanit.durum).toBe("yazildi");
    expect(gorulen[0]).toBe("Tamamlandı");
    expect(sheets.hucreler(UYG, "GÖREVLER")).toHaveLength(2);

    // the row vanished from the sheet behind this session's back: the write is refused and the görev is open again
    await o.komut("gorevEkle", { komutId: "g3", is: "İkinci", dosya: "D-0118", son: "2026-11-28" });
    const iki = gorevler(o).find((k) => k.alanlar.gorev?.deger === "İkinci")?.kayitNo ?? "";
    const g = sheets.hucreler(UYG, "GÖREVLER") as string[][];
    const satir = g.findIndex((r) => r.includes(iki)) + 1;
    await sheets.yaz(UYG, `GÖREVLER!A${satir}:Z${satir}`, [Array.from({ length: 26 }, () => "")]);
    const y = await o.komut("gorevTamamla", { komutId: "g4", gorev: iki });
    expect(y.yanit.durum).toBe("reddedildi");
    expect(String(gorevler(o).find((k) => k.kayitNo === iki)?.alanlar.durum?.deger)).toBe("Açık");
  });
});

describe("shown at once while it waits (2.5)", () => {
  /** The fixed office with a switch that makes every write fail with "no network". */
  async function cevrimdisi() {
    const hava = { yazHatasi: false };
    const k = await kur({}, (f) => ({
      ...f,
      yaz: async (d, a, v) => (hava.yazHatasi ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v)),
      yazCok: async (d, l, b) => (hava.yazHatasi ? { ok: false, kod: "baglanti_yok" } : f.yazCok(d, l, b)),
    }));
    return { oturum: k.o, hava };
  }

  it("an offline görev shows once however often it is tried, and goes when it is given up", async () => {
    const t = await cevrimdisi();
    t.hava.yazHatasi = true;
    const y = await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit.durum).toBe("bekliyor");
    expect(gorevler(t.oturum)).toHaveLength(1);
    await t.oturum.bekleyenDene("g1");
    await t.oturum.bekleyenDene("g1");
    expect(gorevler(t.oturum)).toHaveLength(1);
    await t.oturum.bekleyenVazgec(["g1"], true);
    expect(gorevler(t.oturum)).toHaveLength(0);
  });

  it("a tick that waits stays on the screen when another save reads the records again, and is undone when given up", async () => {
    const t = await cevrimdisi();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    const no = gorevler(t.oturum)[0]?.kayitNo ?? "";
    const durum = () => String(gorevler(t.oturum).find((k) => k.kayitNo === no)?.alanlar.durum?.deger);
    t.hava.yazHatasi = true;
    await t.oturum.komut("gorevTamamla", { komutId: "g2", gorev: no });
    expect(durum()).toBe("Tamamlandı");
    t.hava.yazHatasi = false;
    expect((await t.oturum.komut("gorevEkle", { komutId: "g3", is: "İkinci", dosya: "D-0118", son: "2026-11-28" })).yanit.durum).toBe("yazildi");
    expect(durum()).toBe("Tamamlandı");
    expect(gorevler(t.oturum)).toHaveLength(2);
    await t.oturum.bekleyenVazgec(["g2"], true);
    expect(durum()).toBe("Açık");
  });
});

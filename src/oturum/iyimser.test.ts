import { describe, expect, it } from "vitest";
import type { Oturum } from "./oturum";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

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

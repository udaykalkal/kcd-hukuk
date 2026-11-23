import { describe, expect, it } from "vitest";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const satirlar = (g: string[][]) => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));

describe("görev, toplantı and not through the session", () => {
  it("a görev is written with its dosya's label, the next number, its person and its activity line", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("gorevEkle", { komutId: "g1", is: "Bilirkişi raporunu oku", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const g = satirlar(sheets.hucreler(UYG, "GÖREVLER") as string[][]);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ GÖREV: "Bilirkişi raporunu oku", "DOSYA NO": "D-0118", DURUM: "Açık", SORUMLU: "AY" });
    expect(String(g[0]?.["KCD NO"])).toMatch(/^G-0001-/);
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(2);
  });

  it("it can be changed, completed and deleted; a closed one cannot be completed twice", async () => {
    const { o, sheets } = await kur();
    await o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    const no = (o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar[0]?.kayitNo ?? "") as string;
    expect((await o.komut("gorevDuzenle", { komutId: "g2", gorev: no, alanlar: { son: "2026-11-30" } })).yanit.durum).toBe("yazildi");
    expect((await o.komut("gorevTamamla", { komutId: "g3", gorev: no })).yanit.durum).toBe("yazildi");
    expect((await o.komut("gorevTamamla", { komutId: "g4", gorev: no })).yanit).toMatchObject({ durum: "reddedildi", kod: "zaten_tamam" });
    expect(satirlar(sheets.hucreler(UYG, "GÖREVLER") as string[][])[0]).toMatchObject({ DURUM: "Tamamlandı" });
    expect((await o.komut("gorevSil", { komutId: "g5", gorev: no, neden: "Gerek kalmadı" })).yanit.durum).toBe("yazildi");
  });

  it("a not is written with the person and the record it belongs to", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("notEkle", { komutId: "n1", dosya: "D-0118", metin: "Müvekkil aradı; rapor bekliyor." });
    expect(y.yanit.durum).toBe("yazildi");
    // NOTLAR keeps its headings in row 2 (the first row is the KVKK warning)
    const g = sheets.hucreler(UYG, "NOTLAR") as string[][];
    const n = g.slice(2).map((r) => Object.fromEntries((g[1] ?? []).map((b, i) => [b, r[i]])));
    expect(n.at(-1)).toMatchObject({ KİM: "AY", KAYIT: "D-0118", NOT: "Müvekkil aradı; rapor bekliyor." });
  });

  it("a görev whose title is empty is refused in plain words and nothing is written", async () => {
    const { o, sheets } = await kur();
    expect((await o.komut("gorevEkle", { komutId: "g1", is: "", dosya: "D-0118" })).yanit).toMatchObject({ durum: "reddedildi", kod: "zorunlu_alan" });
    expect(sheets.hucreler(UYG, "GÖREVLER")).toHaveLength(1);
  });
});

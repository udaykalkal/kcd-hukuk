import { describe, expect, it } from "vitest";
import { denetimKaydi } from "./denetim";
import { kur } from "./sahteKur";

describe("denetimKaydi", () => {
  it("every written command is one line, newest first, filtered by kind and by person", async () => {
    const { o } = await kur();
    await o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    const no = o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar[0]?.kayitNo ?? "";
    await o.komut("gorevSil", { komutId: "g2", gorev: no, neden: "Gerek kalmadı" });
    const m = o.al().magaza;
    const hepsi = m ? denetimKaydi(m) : [];
    expect(hepsi.length).toBeGreaterThanOrEqual(2);
    expect(hepsi.every((s) => s.kim === "AY")).toBe(true);
    expect(m && denetimKaydi(m, { tur: "Silme" }).length).toBe(1);
    expect(m && denetimKaydi(m, { kim: "SK" })).toEqual([]);
    expect(JSON.stringify(hepsi)).not.toMatch(/\d\.\d{3},\d{2}/);
  });
  it("a tab that is not read gives no rows", () => {
    expect(denetimKaydi({ dosyalar: {} } as never)).toEqual([]);
  });
});

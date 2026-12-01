import { describe, expect, it } from "vitest";
import { dosyaSifati } from "../alan/dosya/sorguSifat";
import { ofisFotografi } from "./ortak";
import { fark, kur } from "./sahteKur";

/** Contract C-sifat through a whole session of the made-up office (17-K-07). */
describe("through a whole session (made-up office)", () => {
  it("a dava record with the field round-trips, and its picture carries it", async () => {
    const k = await kur();
    const ac = await k.o.komut("dosyaAc", { komutId: "a1", tur: "dava", m: "M-0007", mahkeme: "İstanbul 1. İş", sifat: "Davalı", catismaOnay: true, kuskuOnay: true });
    expect(ac.yanit.durum).toBe("yazildi");
    const no = /D-\d+/.exec(ac.etkinlik ?? "")?.[0] ?? "";
    expect(dosyaSifati(ofisFotografi(k.o.al().magaza), no)).toBe("Davalı");
  });

  it("opening an office whose files lack the column writes nothing and reads the side as empty", async () => {
    const k = await kur({ icra: ["sifat"] });
    const once = k.goruntu();
    expect(dosyaSifati(ofisFotografi(k.o.al().magaza), "D-0120")).toBe("");
    expect(fark(once, k.goruntu())).toEqual([]);
    expect(once[Object.keys(once).find((a) => a.endsWith("/İCRA")) ?? ""]?.[0]).not.toContain("MÜVEKKİLİN SIFATI");
  });

  it("17-K-08: saving a side into a file that lacks the column adds the heading as the last column and writes the cell; nothing else changes", async () => {
    const k = await kur({ icra: ["sifat"] });
    const once = k.goruntu();
    const r = await k.o.komut("dosyaAlanDuzenle", { komutId: "d1", dosya: "D-0120", alan: "sifat", deger: "Borçlu" });
    expect(r.yanit.durum).toBe("yazildi");
    expect(dosyaSifati(ofisFotografi(k.o.al().magaza), "D-0120")).toBe("Borçlu");
    const sonra = k.goruntu();
    const ad = Object.keys(once).find((a) => a.endsWith("/İCRA")) ?? "";
    expect(sonra[ad]?.[0]).toEqual([...(once[ad]?.[0] ?? []), "MÜVEKKİLİN SIFATI"]);
    expect(fark(once, sonra)).toEqual(['İCRA r1 MÜVEKKİLİN SIFATI: "" → "MÜVEKKİLİN SIFATI"', 'İCRA r2 MÜVEKKİLİN SIFATI: "" → "Borçlu"']);
  });

  it("17-K-08: an empty side written to a file that lacks the column adds nothing", async () => {
    const k = await kur({ icra: ["sifat"] });
    const once = k.goruntu();
    const r = await k.o.komut("dosyaAlanDuzenle", { komutId: "d2", dosya: "D-0120", alan: "sifat", deger: "" });
    expect(r.yanit.durum).not.toBe("yazildi");
    expect(fark(once, k.goruntu())).toEqual([]);
  });

  it("a file that has the column and one that lacks it both read; the side survives a new file opened with it", async () => {
    const k = await kur({ icra: ["sifat"] });
    const ac = await k.o.komut("dosyaAc", { komutId: "a2", tur: "icra", m: "M-0007", mahkeme: "İstanbul 4. İcra", sifat: "Alacaklı", catismaOnay: true, kuskuOnay: true });
    expect(ac.yanit.durum).toBe("yazildi");
    const no = /D-\d+/.exec(ac.etkinlik ?? "")?.[0] ?? "";
    expect(dosyaSifati(ofisFotografi(k.o.al().magaza), no)).toBe("Alacaklı");
    expect(dosyaSifati(ofisFotografi(k.o.al().magaza), "D-0120")).toBe("");
  });
});

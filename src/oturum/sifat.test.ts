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

  it("saving the side into a file that lacks the column is refused, not lost silently", async () => {
    const k = await kur({ icra: ["sifat"] });
    const r = await k.o.komut("dosyaAlanDuzenle", { komutId: "d1", dosya: "D-0120", alan: "sifat", deger: "Borçlu" });
    expect(r.yanit).toMatchObject({ durum: "reddedildi", kod: "sutun_yok" });
  });
});

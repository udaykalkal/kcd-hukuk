import { describe, expect, it } from "vitest";
import { kayitAnahtari } from "../cekirdek/kayit";
import { depoKur } from "./komutlar";
import { kaldirilanlar } from "./kaldirilan";
import { kur } from "./sahteKur";

/** Publish 1.23: a removed file comes back from "Kaldırılanlar", and can be removed again. */
describe("dosyaGeriYukle", () => {
  it("brings a removed file back under its number with the client's counts, and removing it again retires it again", async () => {
    const k = await kur();
    const depo = () => {
      const d = depoKur(k.o.al().magaza as NonNullable<ReturnType<typeof k.o.al>["magaza"]>);
      if (!d.ok) throw new Error("depo");
      return d.deger;
    };
    const ac = await k.o.komut("dosyaAc", { komutId: "a1", tur: "dava", m: "M-0007", mahkeme: "İstanbul 1. İş", catismaOnay: true, kuskuOnay: true });
    expect(ac.yanit.durum).toBe("yazildi");
    const no = /D-\d+/.exec(ac.etkinlik ?? "")?.[0] ?? "";
    const var_ = () => depo().dosyalar.dava.kayitlar.some((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(no));
    const toplam = () => String(depo().muvekkil.kayitlar.find((x) => x.kayitNo === "M-0007")?.alanlar.toplam?.ham ?? "");
    const once = toplam();
    const kaldir = (komutId: string) => k.o.komut("dosyaSil", { komutId, kayitNo: no, neden: "yanlış", onayKelimesi: "SİL" });
    expect((await kaldir("s1")).yanit.durum).toBe("yazildi");
    expect(var_()).toBe(false);
    expect(kaldirilanlar(k.o.al().magaza as never).map((x) => [x.no, x.neden])).toContainEqual([no, "yanlış"]);
    expect((await k.o.komut("kayitGeriYukle", { komutId: "y1", tur: "dosya", kayitNo: no })).yanit.durum).toBe("yazildi");
    expect(var_()).toBe(true);
    expect(toplam()).toBe(once);
    expect(kaldirilanlar(k.o.al().magaza as never).map((x) => x.no)).not.toContain(no);
    expect((await k.o.komut("kayitGeriYukle", { komutId: "y2", tur: "dosya", kayitNo: no })).yanit).toMatchObject({ durum: "reddedildi", kod: "pasif_degil" });
    // the same person, reason and day: it must still be logged
    expect((await kaldir("s2")).yanit.durum).toBe("yazildi");
    expect(var_()).toBe(false);
  });
});

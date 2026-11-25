import { describe, expect, it } from "vitest";
import type { Deger } from "../cekirdek/kayit";
import type { Adim } from "./plan";
import { A, DAVA, baglam, hucreAl, kur, no, plan, yaz } from "./yurutucu.yardim";
import { yurut } from "./yurutucu";

const gunluk = (id: string, g = true, degerler: Record<string, Deger> = {}): Adim => ({ tur: "ekle", gunluk: g, sekme: { dosya: A, sekmeId: DAVA }, kayitNo: no(id), degerler: { kayit: id, muvekkil: "Etkinlik", ...degerler } });

describe("an activity line never blocks the real change", () => {
  it("an id taken by another row: the cell is written, the line goes under the next free id, the other row is untouched", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), gunluk("D-0002")]), sheets: f, baglam });
    expect(y).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
    expect(f.hucreler(A, "DAVALAR")[2]?.slice(0, 3)).toEqual(["D-0002", "Ali", "Derdest"]);
    expect(f.hucreler(A, "DAVALAR")[4]?.slice(0, 2)).toEqual(["D-0004", "Etkinlik"]);
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(5);
  });

  it("keeps the device tag of the id", async () => {
    const f = kur();
    f.elleYaz(A, "DAVALAR", 5, 1, "D-0007-kk");
    f.elleYaz(A, "DAVALAR", 5, 2, "Başka");
    const y = await yurut({ plan: plan([gunluk("D-0007-kk")]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[5]?.[0]).toBe("D-0008-kk");
  });

  it("running the plan again adds no second line", async () => {
    const f = kur();
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), gunluk("D-0002")]);
    await yurut({ plan: p, sheets: f, baglam });
    expect((await yurut({ plan: p, sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(5);
  });

  it("a record that is not an activity line still clashes on a taken id", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([gunluk("D-0002", false)]), sheets: f, baglam });
    expect(y.durum).toBe("cakisma");
  });
});

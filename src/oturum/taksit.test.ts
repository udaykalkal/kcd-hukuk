import { describe, expect, it } from "vitest";
import { anlasmaListesi, iptalAnlasmalar } from "../alan/gelir/sorgular";
import { gelirVeriKur } from "./maliVeri";
import { kur } from "./sahteKur";

/** Publish 1.25: the instalments of an agreement are edited, and a cancelled agreement comes back. */
describe("instalments and a cancelled agreement", () => {
  it("keeps a removed instalment out, never reuses its number, and brings the agreement back with the others", async () => {
    const k = await kur();
    const T = (no: string | undefined, vade: string, tutar: number) => ({ ...(no ? { no } : {}), vade, tutar });
    const ac = await k.o.komut("anlasmaKaydet", { komutId: "a1", muvekkil: "M-0007", tutar: 300000, tur: "dosya", taksitler: [T(undefined, "2026-12-01", 100000), T(undefined, "2027-01-01", 100000), T(undefined, "2027-02-01", 100000)] });
    expect(ac.yanit.durum).toBe("yazildi");
    const veri = () => gelirVeriKur(k.o.al().magaza as never);
    const no = veri().anlasmalar.find((a) => a.muvekkilNo === "M-0007")?.kayitNo ?? "";
    const taksitler = () => anlasmaListesi(veri(), {}, "2026-11-29").find((a) => a.kayitNo === no)?.taksitler.map((t) => [t.no, t.tutar]);
    const degis = (komutId: string, l: ReturnType<typeof T>[]) => k.o.komut("taksitDegistir", { komutId, anlasma: no, taksitler: l });
    expect((await degis("t1", [T("1", "2026-12-01", 100000), T("2", "2027-01-01", 200000)])).yanit.durum).toBe("yazildi");
    expect(taksitler()).toEqual([["1", 100000], ["2", 200000]]);
    expect((await degis("t2", [T("1", "2026-12-01", 100000), T("2", "2027-01-01", 150000), T(undefined, "2027-03-01", 50000)])).yanit.durum).toBe("yazildi");
    expect(taksitler()).toEqual([["1", 100000], ["2", 150000], ["4", 50000]]);
    expect((await k.o.komut("anlasmaSil", { komutId: "s1", kayitNo: no, neden: "yanlış" })).yanit.durum).toBe("yazildi");
    expect(taksitler()).toBeUndefined();
    expect(iptalAnlasmalar(veri(), "M-0007").map((a) => a.kayitNo)).toEqual([no]);
    expect((await k.o.komut("anlasmaGeriGetir", { komutId: "g1", kayitNo: no })).yanit.durum).toBe("yazildi");
    expect(taksitler()).toEqual([["1", 100000], ["2", 150000], ["4", 50000]]);
    expect((await k.o.komut("anlasmaGeriGetir", { komutId: "g2", kayitNo: no })).yanit).toMatchObject({ durum: "reddedildi", kod: "pasif_degil" });
  });
});

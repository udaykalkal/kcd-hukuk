import { describe, expect, it } from "vitest";
import type { Plan } from "../veri/plan";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

const UYG = SAHTE_DOSYA.uygulama as string;
const DOSYA = SAHTE_DOSYA.dosya as string;
const ekleNo = (p: Plan, gunluk: boolean): string => p.adimlar.flatMap((a) => (a.tur === "ekle" && (a.gunluk === true) === gunluk ? [String(a.kayitNo)] : []))[0] ?? "";
const gunlukNo = (p: Plan): string => ekleNo(p, true);

/** While `dolu` is true every write is refused as "request budget used up"; the fake sheet stays as it was. */
function kotaKur(sheets: object) {
  const durum = { dolu: false };
  const s = sheets as { yazCok: (...a: unknown[]) => Promise<unknown> };
  const asil = s.yazCok.bind(s);
  s.yazCok = async (...a: unknown[]) => (durum.dolu ? { ok: false, kod: "kota" } : asil(...a));
  return durum;
}

describe("a queued command's numbers are never given to the next command", () => {
  it("the next görev and the next activity line skip the numbers a waiting plan holds", async () => {
    const { o, sheets } = await kur();
    const kota = kotaKur(sheets);
    kota.dolu = true;
    expect((await o.komut("gorevEkle", { komutId: "g1", is: "Birinci", dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("bekliyor");
    kota.dolu = false;
    const bekleyen = o.al().bekleyen[0]?.plan as Plan;
    const g1 = ekleNo(bekleyen, false);
    const h1 = gunlukNo(bekleyen);
    expect(g1).toMatch(/^G-0001-/);
    expect((await o.komut("gorevEkle", { komutId: "g2", is: "İkinci", dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("yazildi");
    const g = sheets.hucreler(UYG, "GÖREVLER") as string[][];
    const e = sheets.hucreler(UYG, "ETKİNLİK") as string[][];
    expect(g.slice(1).map((r) => r[0])).toEqual([g1.replace("0001", "0002")]);
    expect(e.slice(1).map((r) => r[0])).toEqual([h1.replace("0001", "0002")]);
  });
});

describe("a queued change whose activity id was taken meanwhile", () => {
  it("is written whole when it is replayed: no conflict, nothing lost, the list empties", async () => {
    const { o, sheets } = await kur();
    const kota = kotaKur(sheets);
    kota.dolu = true;
    const a = await o.komut("dosyaAlanDuzenle", { komutId: "a1", dosya: "D-0118", alan: "karsi", deger: "Karşı A" });
    expect(a.yanit.durum).toBe("bekliyor");
    kota.dolu = false;
    // another command takes the same activity id behind the queued plan's back
    const plan = o.al().bekleyen[0]?.plan as Plan;
    sheets.elleYaz(UYG, "ETKİNLİK", 2, 1, gunlukNo(plan));
    sheets.elleYaz(UYG, "ETKİNLİK", 2, 5, "Başka olay");
    await o.bekleyenDene("a1");
    expect(o.al().bekleyen).toHaveLength(0);
    const baslik = (sheets.hucreler(DOSYA, "DAVALAR")[0] ?? []).indexOf("KARŞI TARAF");
    expect(sheets.hucreler(DOSYA, "DAVALAR")[1]?.[baslik]).toBe("Karşı A");
    expect(sheets.hucreler(UYG, "ETKİNLİK")).toHaveLength(3);
  });
});

import { describe, expect, it } from "vitest";
import { SABIT, baglam } from "../dosya/sahteDepo";
import { durusmaListesi, durusmaZinciri, gunAraligi, sonucuBekleyenler, takvimAraligi } from "./sorgular";

const GECMIS = { kayit: "E-0490-k1", dosya: "D-0118", tarih: "16.11.2026", saat: "10:00", sonuc: "Ertelendi — Bilirkişi raporu bekleniyor", sonucTur: "Ertelendi" };
const ctx = (s: Parameters<typeof baglam>[0] = {}) => baglam({ biten: [GECMIS], ...s });
const an = (iso: string) => new Date(new Date(`${iso}:00Z`).getTime() - 3 * 3_600_000);

describe("takvimAraligi", () => {
  it("Q1 a week is Monday to Sunday, and the hearing shows its time, title, party and place", () => {
    const c = ctx();
    const g = takvimAraligi(c.depo, { gorunum: "hafta", tarih: "2026-12-03" }, c.simdi, c.bugun);
    expect(g.map((x) => x.tarih)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(g[3]?.girdiler).toEqual([{ tur: "durusma", kayitNo: "E-0501-k2", dosya: "D-0118", saat: "10:30", tumGun: false, baslik: "Duruşma · D-0118", alt: "Duruşma · Kurgu Ltd", yer: "İst. 3. Asliye Hukuk", sorumlu: "AY", durum: "normal" }]);
  });
  it("Q5 a kind filter without hearings shows none", () => {
    const c = ctx();
    expect(takvimAraligi(c.depo, { gorunum: "hafta", tarih: "2026-12-03", turler: ["sure"] }, c.simdi, c.bugun).flatMap((g) => g.girdiler)).toEqual([]);
  });
  it("a month is the 6×7 grid from the Monday on or before the 1st; the list keeps only days with entries", () => {
    expect(gunAraligi("ay", "2026-12-15")).toHaveLength(42);
    expect(gunAraligi("ay", "2026-12-15")[0]).toBe("2026-11-30");
    const c = ctx();
    expect(takvimAraligi(c.depo, { gorunum: "liste", tarih: "2026-11-23" }, c.simdi, c.bugun).map((g) => g.tarih)).toEqual(["2026-12-03"]);
  });
  it("past hearings from the BİTEN tab show too, a hearing without its result is marked, one with it is history", () => {
    const c = ctx({ durusma: [...SABIT.durusma, { kayit: "E-0500-k2", dosya: "D-0118", tarih: "17.11.2026", saat: "09:00" }] });
    const g = takvimAraligi(c.depo, { gorunum: "hafta", tarih: "2026-11-16" }, c.simdi, c.bugun);
    expect(g[0]?.girdiler.map((x) => [x.kayitNo, x.durum])).toEqual([["E-0490-k1", "gecmis"]]);
    expect(g[1]?.girdiler.map((x) => [x.kayitNo, x.durum])).toEqual([["E-0500-k2", "sonucBekliyor"]]);
  });
  it("Benim keeps the hearings the person attends or is in charge of; the büro filter follows the dosya", () => {
    const c = ctx();
    const al = (p: object) => takvimAraligi(c.depo, { gorunum: "hafta", tarih: "2026-12-03", ...p }, c.simdi, c.bugun).flatMap((g) => g.girdiler).length;
    expect(al({ kim: "AY" })).toBe(1);
    expect(al({ kim: "SK" })).toBe(0);
    expect(al({ buro: "AYH" })).toBe(0);
    expect(al({ buro: "KCD" })).toBe(1);
  });
  it("a hearing with no time is an all-day entry", () => {
    const c = ctx({ durusma: [{ ...(SABIT.durusma[0] ?? {}), saat: "" }] });
    const e = takvimAraligi(c.depo, { gorunum: "hafta", tarih: "2026-12-03" }, c.simdi, c.bugun)[3]?.girdiler[0];
    expect(e).toMatchObject({ tumGun: true, saat: null });
  });
});

describe("sonucuBekleyenler", () => {
  it("Q2 and Q3 the hour decides", () => {
    const c = ctx();
    expect(sonucuBekleyenler(c.depo, an("2026-12-03T11:45"))).toEqual(["E-0501-k2"]);
    expect(sonucuBekleyenler(c.depo, an("2026-12-03T10:00"))).toEqual([]);
  });
  it("a day with no hour waits until the day is over", () => {
    const c = ctx({ durusma: [{ ...(SABIT.durusma[0] ?? {}), saat: "" }] });
    expect(sonucuBekleyenler(c.depo, an("2026-12-03T20:00"))).toEqual([]);
    expect(sonucuBekleyenler(c.depo, an("2026-12-04T00:30"))).toEqual(["E-0501-k2"]);
  });
});

describe("durusmaListesi", () => {
  it("Q4 the past ones of a year, latest first, with the result", () => {
    const c = ctx();
    expect(durusmaListesi(c.depo, { gorunum: "biten", yil: 2026 }, c.bugun)).toEqual([
      { kayitNo: "E-0490-k1", tarih: "2026-11-16", gun: "Pazartesi", saat: "10:00", mahkeme: "", dosyaNo: "", taraflar: "", sonuc: "Ertelendi — Bilirkişi raporu bekleniyor", sonucTuru: "Ertelendi", sekme: "biten" },
    ]);
  });
  it("upcoming ones start today and run in date order; a past hearing not moved yet is listed as past", () => {
    const eski = { kayit: "E-0480-k2", dosya: "D-0118", tarih: "10.11.2026", saat: "10:00" };
    const c = ctx({ durusma: [...SABIT.durusma, eski] });
    expect(durusmaListesi(c.depo, { gorunum: "yaklasan" }, c.bugun).map((x) => x.kayitNo)).toEqual(["E-0501-k2"]);
    expect(durusmaListesi(c.depo, { gorunum: "biten" }, c.bugun).map((x) => [x.kayitNo, x.sekme])).toEqual([["E-0490-k1", "biten"], ["E-0480-k2", "durusmalar"]]);
  });
});

describe("durusmaZinciri", () => {
  it("runs oldest first, ends at a missing link and cuts a loop", () => {
    const zincir = [
      { kayit: "E-0601-k1", dosya: "D-0118", tarih: "01.12.2026", onceki: "E-0600-k1" },
      { kayit: "E-0600-k1", dosya: "D-0118", tarih: "01.11.2026", onceki: "E-0599-k1" },
    ];
    expect(durusmaZinciri(ctx({ durusma: zincir }).depo, "E-0601-k1")).toEqual({ zincir: ["E-0600-k1", "E-0601-k1"], dongu: false });
    const dongu = [{ ...(zincir[0] ?? {}), onceki: "E-0600-k1" }, { ...(zincir[1] ?? {}), onceki: "E-0601-k1" }];
    expect(durusmaZinciri(ctx({ durusma: dongu }).depo, "E-0601-k1").dongu).toBe(true);
  });
});

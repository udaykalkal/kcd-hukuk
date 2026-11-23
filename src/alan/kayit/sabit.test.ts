import { expect, it } from "vitest";
import { kayitNo } from "./kural";
import type { Adim, KayitDeposu, Plan, PlanSonuc } from "./tipler";

/** 23.11.2026 10:00 Europe/Istanbul, the example clock. */
export const SIMDI = new Date("2026-11-23T10:00:00+03:00");

/** D-0118's label: mahkeme + esas from the shared example world. */
export const ETIKET = "İst. 3. Asliye Hukuk 2026/41";

export function depo(ust: Partial<KayitDeposu> = {}): KayitDeposu {
  const temel: KayitDeposu = {
    kim: "AY",
    cihaz: "k7",
    ekip: [{ kisa: "AY", aktif: true }],
    dosyalar: [
      {
        kayitNo: kayitNo("D-0118"),
        tur: "dava",
        muvekkilNo: kayitNo("M-0007"),
        durum: "Derdest",
        mahkeme: "İst. 3. Asliye Hukuk",
        esas: "2026/41",
      },
      { kayitNo: kayitNo("D-0132"), tur: "arabuluculuk", muvekkilNo: kayitNo("M-0007"), durum: "Derdest" },
      { kayitNo: kayitNo("D-0120"), tur: "icra", muvekkilNo: kayitNo("M-0007"), durum: "Kapandı" },
    ],
    muvekkiller: [
      { kayitNo: kayitNo("M-0007"), ad: "Kurgu Ltd" },
      { kayitNo: kayitNo("M-0009"), ad: "Örnek Yapı" },
    ],
    gorevler: [
      {
        kayitNo: kayitNo("G-0040-k2"),
        is: "Bilirkişi raporunu oku",
        durum: "Açık",
        son: "2026-11-24",
        dosyaNo: "D-0118",
        dosyaEtiket: ETIKET,
        muvekkilNo: "M-0007",
        sorumlu: "AY",
      },
      {
        kayitNo: kayitNo("G-0041-k2"),
        is: "Tamamlandı",
        durum: "Tamamlandı",
        dosyaNo: "D-0118",
        sorumlu: "AY",
      },
    ],
    notlar: [],
    etkinlik: [],
    uygulamaId: "uygulama",
    dosyaId: "dosya",
    sekmeId: { gorev: 11, not: 12, etkinlik: 13, arabuluculuk: 21 },
    noBaslik: "KCD NO", // katman: baslik-degil
  };
  return { ...temel, ...ust };
}

/** The table's G-0013-k7: highest G already taken on k7 is G-0012-k7. G-0040-k2 is another device. */
export function gDepo(ust: Partial<KayitDeposu> = {}): KayitDeposu {
  return depo({ ayrilmis: ["G-0012-k7"], ...ust });
}

/** The table's N-0005-k7, so the highest N on k7 is N-0004-k7. */
export function nDepo(ust: Partial<KayitDeposu> = {}): KayitDeposu {
  return depo({ ayrilmis: ["N-0004-k7"], ...ust });
}

export function plan(s: PlanSonuc): Plan {
  expect(s.durum).toBe("plan");
  if (s.durum !== "plan") throw new Error(s.durum === "reddedildi" ? s.kod : "yok");
  return s.plan;
}

export function red(s: PlanSonuc, kod: string, alan?: string): void {
  expect(s.durum).toBe("reddedildi");
  if (s.durum !== "reddedildi") return;
  expect(s.kod).toBe(kod);
  if (alan) expect(s.alanlar).toEqual([alan]);
  else expect(s.alanlar).toBeUndefined();
}

export function adimEkle(p: Plan): Extract<Adim, { tur: "ekle" }> {
  const a = p.adimlar.find((x) => x.tur === "ekle");
  if (!a || a.tur !== "ekle") throw new Error("ekle yok");
  return a;
}

it("örnek kayıtları D-0118 üzerinden okunur", () => {
  expect(depo().dosyalar.map((d) => d.kayitNo)).toContain("D-0118");
});

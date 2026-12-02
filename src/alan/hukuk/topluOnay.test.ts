import { describe, expect, it } from "vitest";
import { baglam, type SahteSecenek } from "../dosya/sahteDepo";
import { ofisOnayTopluDenetle, ofisOnayTopluYaz } from "../hesap/ofisOnayToplu";
import type { KomutSonuc } from "../ortak";
import { BELGE_NOTLARI } from "./belgeNotlari";
import { KONTROL_KURALLARI } from "./kontrolKurallari";
import { avukatOnayiDenetle, avukatOnayiTopluYaz, onayUygula, onaylariOku } from "./onaylar";
import { resmiOneriTopluDenetle, resmiOneriTopluOnayla, type OneriIstegi } from "./tablolar";

const ayar = (satirlar: [string, unknown][]): SahteSecenek => ({ ayar: satirlar.map(([ad, j]) => ({ anahtar: ad, deger: JSON.stringify(j) })) });
const tablo = (ad: string, satirlar: { a: string; b: number }[]): [string, unknown] => [`resmiTablo.${ad}`, { v: 1, satirlar, elle: null, gecmis: [] }];
const planli = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${JSON.stringify(r)}`);
  return r;
};
const yazilanlar = (r: KomutSonuc): Record<string, { satirlar?: { a: string; b: unknown }[]; gecmis?: { ne: string }[] } & Record<string, unknown>> => {
  const cikti: Record<string, never> = {};
  for (const a of planli(r).plan.adimlar) {
    const anahtar = a.tur === "ekle" ? String(a.degerler.anahtar) : a.tur === "yaz" ? String(a.ref.kayitNo) : "";
    const ham = a.tur === "ekle" ? String(a.degerler.deger) : a.tur === "yaz" ? String(a.hucreler.find((h) => h.alan === "deger")?.sonra) : "";
    if (anahtar) (cikti as Record<string, unknown>)[anahtar] = JSON.parse(ham);
  }
  return cikti as never;
};

describe("20-K-13: 12 proposals in one command, each with its own history line", () => {
  const on: OneriIstegi[] = Array.from({ length: 12 }, (_, i) => ({ komut: "resmiTabloSatirEkle" as const, girdi: { tablo: i < 8 ? "yasal-faiz" : "ticari-avans", a: `${String(1 + i).padStart(2, "0")}.01.2025`.replace(/^(\d{2})\.01/, (_m, g) => `${g}.${String((i % 12) + 1).padStart(2, "0")}`), b: String(20 + i), kaynak: "TCMB" } }));

  it("writes both tables in one plan and leaves 12 history lines", () => {
    const r = resmiOneriTopluOnayla(baglam({}), { komutId: "k", oneriler: on });
    const y = yazilanlar(r);
    expect(Object.keys(y).sort()).toEqual(["resmiTablo.ticari-avans", "resmiTablo.yasal-faiz"]);
    const hepsi = Object.values(y).flatMap((t) => t.gecmis ?? []);
    expect(hepsi).toHaveLength(12);
    expect(hepsi.every((h) => h.ne.includes("kaynak TCMB"))).toBe(true);
    expect(planli(r).etkinlik).toContain("12 onaylandı");
  });

  it("one invalid proposal: nothing is written and the answer names it", () => {
    const kotu = [...on.slice(0, 3), { komut: "resmiTabloSatirEkle" as const, girdi: { tablo: "yasal-faiz", a: "31.02.2025", b: "5", kaynak: "TCMB" } }, ...on.slice(3, 5)];
    expect(resmiOneriTopluOnayla(baglam({}), { komutId: "k", oneriler: kotu })).toMatchObject({ durum: "reddedildi", kod: "gecersiz_tarih", p: { satir: "4", tablo: "yasal-faiz", bekleyen: "1" } });
  });

  it("with 'geçerlileri yaz' the other 11 are written and the answer says one waits", () => {
    const kotu = [...on.slice(0, 11), { komut: "resmiTabloSatirEkle" as const, girdi: { tablo: "yasal-faiz", a: "31.02.2025", b: "5", kaynak: "TCMB" } }];
    const r = resmiOneriTopluOnayla(baglam({}), { komutId: "k", oneriler: kotu, gecerlileriYaz: true });
    expect(Object.values(yazilanlar(r)).flatMap((t) => t.gecmis ?? [])).toHaveLength(11);
    expect(planli(r).etkinlik).toMatch(/11 onaylandı · 1 bekliyor/);
    expect(resmiOneriTopluDenetle(baglam({}), kotu).filter((x) => x.durum === "bekliyor")).toHaveLength(1);
  });

  it("a correction goes through the same checks as the single one (a stale figure is a conflict) and sees the rows written before it", () => {
    const var_ = ayar([tablo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }])]);
    const dz = (beklenen: string): OneriIstegi => ({ komut: "resmiTabloSatirDuzelt", girdi: { tablo: "yasal-faiz", a: "01.01.2026", eskiA: "2026-01-01", b: "30", kaynak: "TCMB", beklenenB: beklenen } });
    expect(resmiOneriTopluOnayla(baglam(var_), { komutId: "k", oneriler: [dz("24")] }).durum).toBe("plan");
    expect(resmiOneriTopluOnayla(baglam(var_), { komutId: "k", oneriler: [dz("25")] })).toMatchObject({ durum: "reddedildi", kod: "cakisma" });
    const iki: OneriIstegi[] = [{ komut: "resmiTabloSatirEkle", girdi: { tablo: "yasal-faiz", a: "01.04.2026", b: "30", kaynak: "TCMB" } }, { komut: "resmiTabloSatirEkle", girdi: { tablo: "yasal-faiz", a: "01.04.2026", b: "31", kaynak: "TCMB" } }];
    expect(resmiOneriTopluOnayla(baglam(var_), { komutId: "k", oneriler: iki })).toMatchObject({ durum: "reddedildi", kod: "satir_var", p: { satir: "2" } });
  });

  it("nothing at all is refused", () => {
    expect(resmiOneriTopluOnayla(baglam({}), { komutId: "k", oneriler: [] })).toMatchObject({ kod: "zorunlu_alan" });
  });
});

describe("20-K-13: office approvals in one command", () => {
  it("approves what can be approved, lists the rest with the reason, writes the map and the history together", () => {
    const g = baglam(ayar([tablo("harclar", [{ a: "Maktu karar ve ilam harcı", b: 73200 }])]));
    const liste = ofisOnayTopluDenetle(g.depo, ["harc", "gider", "kidem", "fazlamesai", "yok-boyle"]);
    expect(liste.map((x) => [x.id, x.durum])).toEqual([["harc", "onaylanabilir"], ["gider", "bekliyor"], ["kidem", "bekliyor"], ["fazlamesai", "onaylanabilir"], ["yok-boyle", "bekliyor"]]);
    expect(liste[1]?.neden).toContain("Gider avansı tarifesi");
    const r = ofisOnayTopluYaz({ ...g, kim: "AY" }, { komutId: "k", idler: ["harc", "gider", "kidem", "fazlamesai", "yok-boyle"] });
    const y = yazilanlar(r);
    expect(Object.keys(y["ofisOnay"] ?? {}).sort()).toEqual(["fazlamesai", "harc"]);
    expect((y["ofisOnayGecmis"] as unknown as { id: string; ne: string }[]).map((x) => x.id).sort()).toEqual(["fazlamesai", "harc"]);
    expect(planli(r).etkinlik).toMatch(/2 onaylandı · 3 bekliyor/);
  });

  it("an id already approved is left alone; nothing approvable writes nothing", () => {
    const g = baglam(ayar([["ofisOnay", { fazlamesai: { kim: "ZZ", zaman: "2026-11-01T10:00:00.000Z" } }]]));
    expect(ofisOnayTopluDenetle(g.depo, ["fazlamesai"])[0]?.durum).toBe("zaten");
    expect(ofisOnayTopluYaz(g, { komutId: "k", idler: ["fazlamesai"] })).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
    expect(ofisOnayTopluYaz(g, { komutId: "k", idler: ["kidem", "gider"] })).toMatchObject({ durum: "reddedildi", kod: "deger_gecersiz" });
  });
});

describe("20-K-13: the lawyer's confirmations, beside the frozen rows", () => {
  it("confirms legal rows and tariff-day rows together, with the date and the person; the frozen files are not touched", () => {
    const g = baglam({});
    const r = avukatOnayiTopluYaz({ ...g, kim: "AY" }, { komutId: "k", satirlar: [{ tur: "hukuki", id: "A1" }, { tur: "hukuki", id: "B3" }, { tur: "tarife", id: "harclar" }, { tur: "tarife", id: "aaut-maktu" }, { tur: "hukuki", id: "Z9" }] });
    const y = yazilanlar(r);
    expect(Object.keys(y["hukukiSatirOnayi"] ?? {}).sort()).toEqual(["A1", "B3"]);
    expect(Object.keys(y["tarifeGunuOnayi"] ?? {})).toEqual(["harclar"]);
    expect((y["hukukiSatirOnayi"] as unknown as Record<string, { kim: string }>)["A1"]?.kim).toBe("AY");
    expect(planli(r).etkinlik).toMatch(/3 satır onaylandı · 1 bekliyor/);
    expect(planli(r).etkinlik).toContain("1 zaten onaylıydı");
    expect(KONTROL_KURALLARI[0].avukatOnayi).toBeNull();
    expect(BELGE_NOTLARI[0]?.avukatOnayi).toBeNull();
  });

  it("the stored yes is put into the rows by onayUygula, and read back", () => {
    const g = baglam(ayar([["hukukiSatirOnayi", { A1: { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" } }]]));
    const harita = onaylariOku(g.depo, "hukuki");
    const satirlar = onayUygula([...KONTROL_KURALLARI], harita);
    expect(satirlar[0]?.avukatOnayi).toBe("evet, AY, 03.12.2026");
    expect(satirlar[1]?.avukatOnayi).toBeNull();
    expect(avukatOnayiDenetle(g.depo, [{ tur: "hukuki", id: "A1" }])[0]?.durum).toBe("zaten");
  });

  it("nothing to confirm writes nothing", () => {
    expect(avukatOnayiTopluYaz(baglam({}), { komutId: "k", satirlar: [] })).toMatchObject({ kod: "zorunlu_alan" });
    expect(avukatOnayiTopluYaz(baglam({}), { komutId: "k", satirlar: [{ tur: "hukuki", id: "Z9" }] })).toMatchObject({ durum: "reddedildi" });
  });
});

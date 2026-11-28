import { describe, expect, it } from "vitest";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

/** Daily work (plan D2, D15): a file's details and the responsible lawyer are changed where the lawyer sees them. */
const DOSYA = SAHTE_DOSYA.dosya as string;
const UYG = SAHTE_DOSYA.uygulama as string;
type K = Awaited<ReturnType<typeof kur>>;
const satir = (k: K, dosya: string, sekme: string, no: string): Record<string, string> => {
  const g = k.sheets.hucreler(dosya, sekme) as string[][];
  const r = g.find((x) => x[0] === no) ?? [];
  return Object.fromEntries((g[0] ?? []).map((b, i) => [b, String(r[i] ?? "")]));
};
const baskasi = (k: K): string => k.o.al().magaza?.baglanti?.ekip.find((e) => e.aktif && e.kisa !== "AY")?.kisa ?? "";

describe("dosyaBilgiDuzenle", () => {
  it("writes every changed detail in one command, mirrors the court onto the coming hearing, and undoes as one", async () => {
    const k = await kur();
    const y = await k.o.komut("dosyaBilgiDuzenle", { komutId: "b1", dosya: "D-0118", alanlar: { merci: "İst. 9. Asliye Hukuk", karsi: "Başka Ltd", esas: "2026/41" } });
    expect(y.yanit.durum).toBe("yazildi");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["KARŞI TARAF"]).toBe("Başka Ltd.");
    const dosyaSatiri = satir(k, DOSYA, "DAVALAR", "D-0118");
    const mahkeme = dosyaSatiri["MAHKEME"] ?? dosyaSatiri["MERCİ"] ?? "";
    expect(mahkeme).toContain("9");
    expect(JSON.stringify(k.sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR"))).toContain(mahkeme);
    await k.o.geriAl("b1");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["KARŞI TARAF"]).toBe("Deneme Ltd");
  });

  it("refuses a status, an unknown lawyer and a change of nothing", async () => {
    const k = await kur();
    const dene = async (alanlar: Record<string, string>) => (await k.o.komut("dosyaBilgiDuzenle", { komutId: "b2", dosya: "D-0118", alanlar })).yanit;
    expect(await dene({ durum: "Kapandı" })).toMatchObject({ durum: "reddedildi", kod: "durum_olaylarla" });
    expect(await dene({ sorumlu: "ZZ" })).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
    expect(await dene({ karsi: "Deneme Ltd" })).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

describe("sorumluDegistir", () => {
  async function hazirla() {
    const k = await kur();
    const yeni = baskasi(k);
    expect(yeni).not.toBe("");
    await k.o.komut("gorevEkle", { komutId: "g1", is: "Benim açık işim", dosya: "D-0118", son: "2026-12-01", sorumlu: "AY" });
    await k.o.komut("gorevEkle", { komutId: "g2", is: "Biten işim", dosya: "D-0118", son: "2026-12-01", sorumlu: "AY" });
    const g = k.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    await k.o.komut("gorevTamamla", { komutId: "g3", gorev: g[2]?.[0] ?? "" });
    return { k, yeni, gorevler: () => (k.sheets.hucreler(UYG, "GÖREVLER") as string[][]).slice(1) };
  }
  const sorumlular = (r: string[][], baslik: string[]) => r.map((x) => x[baslik.indexOf("SORUMLU")]);

  it("moves the file alone when nothing else is asked", async () => {
    const { k, yeni, gorevler } = await hazirla();
    expect((await k.o.komut("sorumluDegistir", { komutId: "s1", tur: "dosya", no: "D-0118", sorumlu: yeni })).yanit.durum).toBe("yazildi");
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])).toEqual(["AY", "AY"]);
  });

  it("with the open work: only the open tasks the previous lawyer held move; done ones stay", async () => {
    const { k, yeni, gorevler } = await hazirla();
    await k.o.komut("sorumluDegistir", { komutId: "s2", tur: "dosya", no: "D-0118", sorumlu: yeni, acikIsler: true });
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])).toEqual([yeni, "AY"]);
  });

  it("for a client: the client, and with the open work their open files and the tasks on them; closed files stay", async () => {
    const { k, yeni, gorevler } = await hazirla();
    await k.o.komut("sorumluDegistir", { komutId: "s3", tur: "muvekkil", no: "M-0007", sorumlu: yeni, acikIsler: true });
    expect(satir(k, SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER", "M-0007")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(satir(k, DOSYA, "DAVALAR", "D-0118")["SORUMLU AVUKAT"]).toBe(yeni);
    expect(satir(k, DOSYA, "İCRA", "D-0120")["SORUMLU AVUKAT"]).not.toBe(yeni);
    expect(sorumlular(gorevler(), k.sheets.hucreler(UYG, "GÖREVLER")[0] as string[])[0]).toBe(yeni);
  });
});

describe("who is responsible for a new record", () => {
  it("a new file takes the client's lawyer unless one is picked", async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("sorumluDegistir", { komutId: "s4", tur: "muvekkil", no: "M-0007", sorumlu: yeni });
    const y = await k.o.komut("dosyaAc", { komutId: "d1", tur: "dava", m: "M-0007", mahkeme: "Ankara 1. İş" });
    const no = /D-[\w-]+/.exec(y.etkinlik ?? "")?.[0] ?? "";
    expect(satir(k, DOSYA, "DAVALAR", no)["SORUMLU AVUKAT"]).toBe(yeni);
  });
});

describe("who is responsible for a deadline (D16, D17)", () => {
  it("goes to the file's lawyer unless picked, and can be handed on later", async () => {
    const k = await kur();
    const yeni = baskasi(k);
    await k.o.komut("sorumluDegistir", { komutId: "s5", tur: "dosya", no: "D-0118", sorumlu: yeni });
    await k.o.komut("sureBelirle", { komutId: "e1", kaynak: "elle", dosya: "D-0118", baslik: "Deneme süresi", sonGun: "2026-12-10", neden: "deneme" });
    const sureler = () => (k.sheets.hucreler(UYG, "SÜRELER") as string[][]);
    const kim = () => sureler()[1]?.[(sureler()[0] ?? []).indexOf("SORUMLU")];
    expect(kim()).toBe(yeni);
    await k.o.komut("sureBelirle", { komutId: "e2", kayitNo: sureler()[1]?.[0] ?? "", kaynak: "elle", sonGun: "2026-12-10", neden: "devir", sorumlu: "AY" });
    expect(kim()).toBe("AY");
  });
});

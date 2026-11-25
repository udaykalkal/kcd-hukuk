import { describe, expect, it } from "vitest";
import type { Satir } from "../alan/dosya/sahteDepo";
import { kur } from "../oturum/sahteKur";
import { SAHTE_DOSYA } from "../oturum/sahteOfis";
import { yazimOnizle, yazimTaramasi } from "./yazim";
import { yazimKos, type YazimKosuOturumu } from "./yazimKos";

const DAVA: Satir[] = [
  { kayit: "D-0201", buro: "KCD", durum: "DERDEST", sorumlu: "ay", acilis: "02.03.2026", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "KAÇMAZ GRUP", konu: "ALACAK (İŞÇİ İLE İŞVEREN İLİŞKİSİNDEN KAYNAKLANAN)" },
  { kayit: "D-0202", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "05.04.2026", merci: "İstanbul 9. Asliye Hukuk Mahkemesi", esas: "2026/88", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "1- ALİ VELİ 2- AYŞE VELİ" },
  { kayit: "D-0203", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "05.04.2026", merci: "ANKARA 5. İCRA DAİRESİ", esas: "2026/9", muvekkil: "Kurgu Ltd.", muvekkilNo: "M-0007", karsi: "Başka A.Ş." },
];

const DAVALAR = "DAVALAR"; // katman: baslik-degil
const dava = (g: string[][]): Record<string, string>[] => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i] ?? ""])));

function adaptor(o: Awaited<ReturnType<typeof kur>>["o"]): YazimKosuOturumu {
  return { komut: (ad, girdi) => o.komut(ad, girdi), komutNo: () => o.komutNo(), bekleyenSayisi: () => o.al().bekleyen.length, bekleyenDene: () => o.bekleyenDene() };
}

describe("Yazım düzeltme: scan", () => {
  it("lists the rows in mixed shapes as old → new and asks about what it cannot decide, writing nothing", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: DAVA });
    const once = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR));
    const s = yazimTaramasi(o.al().magaza);
    const d = (no: string, alan: string) => s.duzeltmeler.find((x) => x.tur === "dosya" && x.kayitNo === no && x.alan === alan);
    expect(d("D-0201", "merci")).toMatchObject({ eski: "ISTANBUL 23 IS MAH.", yeni: "İstanbul 23. İş Mahkemesi" });
    expect(d("D-0201", "esas")?.yeni).toBe("2025/385");
    expect(d("D-0201", "durum")?.yeni).toBe("Derdest");
    expect(d("D-0201", "sorumlu")?.yeni).toBe("AY");
    expect(d("D-0201", "karsi")?.yeni).toBe("Kaçmaz Grup");
    expect(d("D-0201", "konu")?.yeni).toBe("Alacak (işçi ile işveren ilişkisinden kaynaklanan)");
    expect(d("D-0202", "merci")).toBeUndefined();
    expect(d("D-0203", "merci")?.yeni).toBe("Ankara 5. İcra Dairesi");
    expect(s.sorular).toEqual([]);
    expect(d("D-0202", "karsi")).toMatchObject({ eski: "1- ALİ VELİ 2- AYŞE VELİ", yeni: "Ali Veli; Ayşe Veli" });
    expect(s.turSayisi.dosya).toBe(s.duzeltmeler.filter((x) => x.tur === "dosya").length);
    expect(s.satirSayisi.dosya).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR))).toBe(once);
  });

  it("a sorumlu written as the full name of a team member becomes his short name", async () => {
    const dava: Satir[] = [{ kayit: "D-0501", buro: "KCD", durum: "Derdest", sorumlu: "Ayşe Örnek", merci: "İstanbul 1. İş Mahkemesi", muvekkil: "Örnek Yapı A.Ş.", muvekkilNo: "M-0009" }, { kayit: "D-0502", buro: "KCD", durum: "Derdest", sorumlu: "SELİM KAYA", merci: "İstanbul 1. İş Mahkemesi", muvekkil: "Örnek Yapı A.Ş.", muvekkilNo: "M-0009" }];
    const { o } = await kur({}, undefined, { dava });
    const s = yazimTaramasi(o.al().magaza);
    expect(s.duzeltmeler.find((x) => x.kayitNo === "D-0501" && x.alan === "sorumlu")).toMatchObject({ eski: "Ayşe Örnek", yeni: "AY" });
    expect(s.duzeltmeler.find((x) => x.kayitNo === "D-0502" && x.alan === "sorumlu")?.yeni).toBe("SK");
    expect(s.sorular.some((x) => x.alan === "sorumlu")).toBe(false);
  });

  it("an unconnected session gives an empty count", () => {
    expect(yazimTaramasi(null).duzeltmeler).toEqual([]);
  });

  it("previews how a typed value will be stored", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    expect(yazimOnizle(m, "dosya", "merci", "istanbul 23 iş mah.")?.deger).toBe("İstanbul 23. İş Mahkemesi");
    expect(yazimOnizle(m, "dosya", "esas", "2025/385")?.degisti).toBe(false);
    expect(yazimOnizle(m, "dosya", "drive", "x")).toBeNull();
    expect(yazimOnizle(m, "dosya", "merci", "  ")).toBeNull();
  });
});

describe("Yazım düzeltme: apply", () => {
  it("writes the ticked corrections, leaves an unticked one alone, reports a refused write and goes on", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: DAVA });
    const s = yazimTaramasi(o.al().magaza);
    const sec = (no: string, alan: string) => s.duzeltmeler.find((x) => x.kayitNo === no && x.alan === alan && x.tur === "dosya");
    const merci = sec("D-0201", "merci");
    const esas = sec("D-0201", "esas");
    const karsi = sec("D-0201", "karsi");
    const ucuncu = sec("D-0203", "merci");
    expect(merci && esas && karsi && ucuncu).toBeTruthy();
    // a record that is not there: refused, and the run goes on with the next one
    const yok = { tur: "dosya" as const, kayitNo: "D-9999", alan: "merci", eski: "x", yeni: "y" };
    const ilerleme: string[] = [];
    const r = await yazimKos({
      oturum: adaptor(o),
      secilen: [merci!, esas!, yok, ucuncu!],
      durdur: () => false,
      ilerleme: (a, b) => ilerleme.push(`${a}/${b}`),
      bekle: async () => undefined,
    });
    expect(r).toMatchObject({ toplam: 4, yazilan: 3, durduruldu: false, beklemede: false });
    expect(r.hatalar).toEqual([{ tur: "dosya", kayitNo: "D-9999", kod: "kayit_yok" }]);
    expect(ilerleme.at(0)).toBe("0/4");
    expect(ilerleme.at(-1)).toBe("4/4");
    const satirlar = dava(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR) as string[][]);
    const a = satirlar.find((x) => x["KCD NO"] === "D-0201");
    expect(a).toMatchObject({ MAHKEME: "İstanbul 23. İş Mahkemesi", "ESAS NO": "2025/385", "KARŞI TARAF": "KAÇMAZ GRUP", DURUM: "DERDEST" });
    expect(satirlar.find((x) => x["KCD NO"] === "D-0203")).toMatchObject({ MAHKEME: "Ankara 5. İcra Dairesi" });
  });

  it("a second run over the same ticks writes nothing: already right", async () => {
    const { o } = await kur({}, undefined, { dava: DAVA });
    const sec = yazimTaramasi(o.al().magaza).duzeltmeler.filter((x) => x.kayitNo === "D-0201");
    const girdi = { oturum: adaptor(o), secilen: sec, durdur: () => false, ilerleme: () => undefined, bekle: async () => undefined };
    expect((await yazimKos(girdi)).yazilan).toBe(sec.length);
    const yine = await yazimKos(girdi);
    expect(yine).toMatchObject({ yazilan: 0, atlanan: sec.length, hatalar: [] });
    expect(yazimTaramasi(o.al().magaza).duzeltmeler.some((x) => x.kayitNo === "D-0201")).toBe(false);
  });

  it("stops after the record in hand when told to", async () => {
    const { o } = await kur({}, undefined, { dava: DAVA });
    const s = yazimTaramasi(o.al().magaza).duzeltmeler.filter((x) => x.tur === "dosya");
    let n = 0;
    const r = await yazimKos({ oturum: adaptor(o), secilen: s, durdur: () => n++ >= 1, ilerleme: () => undefined, bekle: async () => undefined });
    expect(r.durduruldu).toBe(true);
    expect(r.yazilan).toBeGreaterThan(0);
    expect(r.yazilan).toBeLessThan(s.length);
  });

  it("is an ordinary write: Geri al puts the old text back and the activity line says Yazım düzeltildi", async () => {
    const { o, sheets } = await kur({}, undefined, { dava: DAVA });
    const y = await o.komut("yazimDuzelt", { komutId: "y1", tur: "dosya", kayitNo: "D-0201", alanlar: ["merci", "esas"] });
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.etkinlik).toBe("Yazım düzeltildi · D-0201");
    expect(y.geriAlinabilir).toBe(true);
    const oku = () => dava(sheets.hucreler(SAHTE_DOSYA.dosya as string, DAVALAR) as string[][]).find((x) => x["KCD NO"] === "D-0201");
    expect(oku()).toMatchObject({ MAHKEME: "İstanbul 23. İş Mahkemesi", "ESAS NO": "2025/385" });
    expect((await o.geriAl("y1")).durum).toBe("yazildi");
    expect(oku()).toMatchObject({ MAHKEME: "ISTANBUL 23 IS MAH.", "ESAS NO": "2025 / 385 E." });
  });

  it("refuses a field with no rule and a kind it does not know, writing nothing", async () => {
    const { o } = await kur({}, undefined, { dava: DAVA });
    expect((await o.komut("yazimDuzelt", { komutId: "y2", tur: "dosya", kayitNo: "D-0201", alanlar: ["drive"] })).yanit).toMatchObject({ durum: "reddedildi", kod: "alan_salt_okunur" });
    expect((await o.komut("yazimDuzelt", { komutId: "y3", tur: "dosya", kayitNo: "D-0202", alanlar: ["merci"] })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

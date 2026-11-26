import { describe, expect, it } from "vitest";
import { baglantiDurumu, raporMetni } from "./durum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";

const SIL = ["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"];

async function bagla(duzenle?: (f: ReturnType<typeof sahteOturum>["sheets"]) => void, secenek: { kaynakYok?: boolean } = {}) {
  const t = sahteOturum(secenek);
  duzenle?.(t.sheets);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  return t.oturum.al();
}

describe("baglantiDurumu", () => {
  it("is empty and 'not connected' before any connection", () => {
    const r = baglantiDurumu(null);
    expect(r).toMatchObject({ bagli: false, dosyalar: [], tablolar: [], toplam: { dosya: 0, tablo: 0, satir: 0, sorun: 0 } });
    expect(r.isiklar.tablolar).toBe("degil");
    expect(raporMetni(r)).toBe("Kayıtlara bağlı değil.");
  });

  it("says Google could not be reached after a failed connect", () => {
    expect(baglantiDurumu(null, "ulasilamadi").isiklar.tablolar).toBe("ulasilamiyor");
  });

  it("counts files, tabs and rows of the clean fake office with no findings", async () => {
    const d = await bagla();
    const r = baglantiDurumu(d.magaza, d.asama);
    expect(r.bagli).toBe(true);
    expect(r.isiklar.tablolar).toBe("bagli");
    expect(r.dosyalar.map((x) => x.rol)).toEqual(["muvekkil", "dosya", "durusma", "uygulama", "gelir", "masraf:2026"]);
    expect(r.toplam).toMatchObject({ dosya: 6, sorun: 0 });
    expect(r.dosyalar.find((x) => x.rol === "dosya")).toMatchObject({ durum: "okundu", satir: 3 });
    expect(r.sorunTurleri).toEqual([]);
  });

  it("counts the kinds of problem, never the values", async () => {
    const d = await bagla((f) => {
      f.dosyaKur(SAHTE_DOSYA.dosya ?? "", "Dosya", { DAVALAR: [["KCD NO", "DAVA DEĞERİ", "KAPANIŞ TARİHİ"], ["D-0001", "çok para", "31.02.2026"], ["D-0001", "", ""], ["", "dolu ama numarasız", ""]], İCRA: [["KCD NO"]], SORUŞTURMA: [["KCD NO"]], ARABULUCULUK: [["KCD NO"]], SİLİNENLER: [SIL] }, { sekmeIdleri: { DAVALAR: 191406802, İCRA: 890321948, SORUŞTURMA: 1513030918, ARABULUCULUK: 1265865855, SİLİNENLER: 54239064 } });
    });
    const r = baglantiDurumu(d.magaza, d.asama);
    expect(Object.fromEntries(r.sorunTurleri.map((x) => [x.tur, x.sayi]))).toEqual({ deger_okunamadi: 2, kayit_no_yinelenen: 1, numarasiz_satir: 1 });
    const davalar = r.tablolar.find((t) => t.ad === "DAVALAR");
    expect(davalar?.sorunlar).toEqual({ deger_okunamadi: 2, kayit_no_yinelenen: 1, numarasiz_satir: 1 });
    expect(davalar?.eksikAlanlar).toContain("durum");
    const json = JSON.stringify(r) + raporMetni(r);
    for (const deger of ["çok para", "31.02.2026", "dolu ama numarasız"]) expect(json).not.toContain(deger);
  });

  it("sorts the kinds by how often they happen", async () => {
    const d = await bagla((f) => {
      f.dosyaKur(SAHTE_DOSYA.dosya ?? "", "Dosya", { DAVALAR: [["KCD NO", "DAVA DEĞERİ"], ["D-0001", "x"], ["D-0002", "y"], ["D-0003", "z"], ["", "numarasız"]], İCRA: [["KCD NO"]], SORUŞTURMA: [["KCD NO"]], ARABULUCULUK: [["KCD NO"]], SİLİNENLER: [SIL] }, { sekmeIdleri: { DAVALAR: 191406802, İCRA: 890321948, SORUŞTURMA: 1513030918, ARABULUCULUK: 1265865855, SİLİNENLER: 54239064 } });
    });
    const r = baglantiDurumu(d.magaza, d.asama);
    expect(r.sorunTurleri[0]).toEqual({ tur: "deger_okunamadi", sayi: 3 });
  });

  it("flags a read-only tab, a blank file and a wrong-locale file", async () => {
    const t = sahteOturum({ haric: [SAHTE_DOSYA.gelir ?? ""] });
    t.sheets.dosyaKur(SAHTE_DOSYA.dosya ?? "", "Dosya", { DAVALAR: [["KCD NO", "DURUM", "DURUM"], ["D-0001", "a", "b"]], İCRA: [["KCD NO"]], SORUŞTURMA: [["KCD NO"]], ARABULUCULUK: [["KCD NO"]], SİLİNENLER: [SIL] }, { sekmeIdleri: { DAVALAR: 191406802, İCRA: 890321948, SORUŞTURMA: 1513030918, ARABULUCULUK: 1265865855, SİLİNENLER: 54239064 } });
    t.sheets.dosyaKur(SAHTE_DOSYA.durusma ?? "", "R", { DURUŞMALAR: [["KCD NO"]] }, { locale: "en_US", sekmeIdleri: { DURUŞMALAR: 44467582 } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    const r = baglantiDurumu(t.oturum.al().magaza, "bagli");
    expect(r.tablolar.find((x) => x.ad === "DAVALAR")?.saltOkunur).toBe(true);
    expect(r.sorunTurleri.some((x) => x.tur === "baslik_yinelenen")).toBe(true);
    expect(r.dosyalar.find((x) => x.rol === "gelir")).toMatchObject({ durum: "bos", hata: "baglanti_yok" });
    expect(r.dosyalar.find((x) => x.rol === "durusma")).toMatchObject({ durum: "dil_yanlis" });
    const metin = raporMetni(r);
    expect(metin).toContain("yalnız okunur");
    expect(metin).toContain("dil/saat dilimi yanlış");
    expect(metin).toContain("okunamadı (baglanti_yok)");
  });

  it("lists unknown setting keys by name and reports the Masraf ledger by counts only", async () => {
    const d = await bagla((f) => {
      const b = JSON.parse(JSON.stringify(f.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR"))) as string[][];
      b.push(["garipAyar", "gizli değer"]);
      f.dosyaKur(SAHTE_BAGLANTI_DOSYASI, "Bağlantı", { ...tumBaglanti(f), AYARLAR: b });
      f.dosyaKur(SAHTE_DOSYA.masraf ?? "", "X", { "MASRAF DEFTERİ": [["KCD NO", "GELİR"], ["X-0001-k7z", "500,00"], ["X-0002-k7z", "10,00"], ["", "9,00"]], "MÜVEKKİL BAKİYELERİ": [["MÜVEKKİL NO"]], "MÜVEKKİL EKSTRESİ": [[""], [""], [""], ["SATIR"]], MUTABAKAT: [["SEKME"]], SİLİNENLER: [SIL, ["01.01.2026", "AY", "x", "ESKİ", "2", "X-0002-k7z", "x"]] }, { sekmeIdleri: { "MASRAF DEFTERİ": 1611741388, "MÜVEKKİL BAKİYELERİ": 1693392103, "MÜVEKKİL EKSTRESİ": 1583055213, MUTABAKAT: 374768784, SİLİNENLER: 1424420001 } });
    });
    const r = baglantiDurumu(d.magaza, d.asama);
    expect(r.taninmayan).toEqual(["garipAyar"]);
    expect(r.masrafRaporu).toEqual({ okunan: 2, emekli: 1, numarasiz: 1 });
    expect(JSON.stringify(r) + raporMetni(r)).not.toMatch(/gizli değer|500,00|10,00/);
    expect(raporMetni(r)).toContain("Masraf defteri: 2 satır, 1 emekli, 1 numarasız.");
  });
});

function tumBaglanti(f: ReturnType<typeof sahteOturum>["sheets"]): Record<string, string[][]> {
  const s: Record<string, string[][]> = {};
  for (const ad of ["SÜRÜM", "BÜROLAR", "KLASÖRLER", "TABLOLAR", "SEKMELER", "TAKVİMLER", "NUMARALAR", "AYARLAR", "EKİP", "ETKİN", "E-POSTA"]) s[ad] = f.hucreler(SAHTE_BAGLANTI_DOSYASI, ad) as string[][];
  return s;
}

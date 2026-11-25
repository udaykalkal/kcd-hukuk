import { describe, expect, it } from "vitest";
import type { Satir } from "../alan/dosya/sahteDepo";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const satirlar = (g: unknown[][]): Record<string, string>[] => g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [String(b), String(r[i] ?? "")])));
const DOSYA = SAHTE_DOSYA.dosya as string;
const MUV = SAHTE_DOSYA.muvekkil as string;
const DUR = SAHTE_DOSYA.durusma as string;
const UYG = SAHTE_DOSYA.uygulama as string;
const sekme = (ad: string) => ad; // katman: baslik-degil

describe("the commands store only the corrected form", () => {
  it("müvekkil: a name, phone and e-mail typed in capitals", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("muvekkilEkle", { komutId: "m1", ad: "MARBEL MERMER LİMİTED ŞİRKETİ", tur: "tüzel kişi", tel: "0532 123 45 67", eposta: "INFO@Marbel.COM" });
    expect(y.yanit.durum).toBe("yazildi");
    const m = satirlar(sheets.hucreler(MUV, sekme("MÜVEKKİLLER")) as unknown[][]).at(-1);
    expect(m).toMatchObject({ "AD / UNVAN": "Marbel Mermer Ltd. Şti.", TÜR: "Tüzel kişi", TELEFON: "+90 532 123 45 67", "E-POSTA": "info@marbel.com" });
  });

  it("müvekkil: one field edited in place is written corrected; the other cells stay as they are", async () => {
    const { o, sheets } = await kur();
    const once = satirlar(sheets.hucreler(MUV, sekme("MÜVEKKİLLER")) as unknown[][]).find((x) => x["KCD NO"] === "M-0009");
    await o.komut("muvekkilAlanDuzenle", { komutId: "m2", m: "M-0009", alan: "yetkili", deger: "AYŞE YILMAZ" });
    const sonra = satirlar(sheets.hucreler(MUV, sekme("MÜVEKKİLLER")) as unknown[][]).find((x) => x["KCD NO"] === "M-0009");
    expect(sonra?.["YETKİLİ"]).toBe("Ayşe Yılmaz");
    expect(sonra?.["AD / UNVAN"]).toBe(once?.["AD / UNVAN"]);
  });

  it("dosya: court, esas, the other side and the subject typed in capitals", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("dosyaAc", { komutId: "d1", tur: "dava", m: "M-0007", mahkeme: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", karsi: "KAÇMAZ GRUP", konu: "ALACAK (İŞÇİ İLE İŞVEREN İLİŞKİSİNDEN KAYNAKLANAN)", sorumlu: "ay" });
    expect(y.yanit.durum).toBe("yazildi");
    const d = satirlar(sheets.hucreler(DOSYA, sekme("DAVALAR")) as unknown[][]).at(-1);
    expect(d).toMatchObject({ MAHKEME: "İstanbul 23. İş Mahkemesi", "ESAS NO": "2025/385", "KARŞI TARAF": "Kaçmaz Grup", "SORUMLU AVUKAT": "AY" });
    expect(Object.values(d ?? {})).toContain("Alacak (işçi ile işveren ilişkisinden kaynaklanan)");
  });

  it("dosya: a duplicate is still found when the stored row is not yet in the written form", async () => {
    const dava: Satir[] = [{ kayit: "D-0301", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }];
    const { o } = await kur({}, undefined, { dava });
    const y = await o.komut("dosyaAc", { komutId: "d2", tur: "dava", m: "M-0007", mahkeme: "istanbul 23. iş mahkemesi", esas: "2025/385" });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "mukerrer_onay_gerekli" });
  });

  it("dosya: editing one field does not rewrite a stored value the person did not touch", async () => {
    const dava: Satir[] = [{ kayit: "D-0301", buro: "KCD", durum: "Derdest", sorumlu: "AY", merci: "ISTANBUL 23 IS MAH.", esas: "2025 / 385 E.", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }];
    const { o, sheets } = await kur({}, undefined, { dava });
    await o.komut("dosyaAlanDuzenle", { komutId: "d3", dosya: "D-0301", alan: "karsi", deger: "KAÇMAZ GRUP" });
    const d = satirlar(sheets.hucreler(DOSYA, sekme("DAVALAR")) as unknown[][]).find((x) => x["KCD NO"] === "D-0301");
    expect(d).toMatchObject({ "KARŞI TARAF": "Kaçmaz Grup", MAHKEME: "ISTANBUL 23 IS MAH.", "ESAS NO": "2025 / 385 E." });
  });

  it("duruşma: parties and subject typed in capitals", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("durusmaEkle", { komutId: "e1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30", davali: "KAÇMAZ GRUP", konu: "TAPU İPTAL VE TESCİL" });
    expect(y.yanit.durum).toBe("yazildi");
    const e = satirlar(sheets.hucreler(DUR, sekme("DURUŞMALAR")) as unknown[][]).at(-1);
    expect(Object.values(e ?? {})).toEqual(expect.arrayContaining(["Kaçmaz Grup", "Tapu iptal ve tescil"]));
  });

  it("görev, toplantı and not: text in lower case or capitals is written with a capital and single spaces, the person as the short name", async () => {
    const { o, sheets } = await kur();
    expect((await o.komut("gorevEkle", { komutId: "g1", is: "cevap  dilekçesi hazırla", dosya: "D-0118", son: "2026-11-27", sorumlu: "ay", not: "17/11/2026 09:25 den önce" })).yanit.durum).toBe("yazildi");
    const g = satirlar(sheets.hucreler(UYG, "GÖREVLER") as unknown[][]).at(-1);
    expect(g).toMatchObject({ GÖREV: "Cevap dilekçesi hazırla", SORUMLU: "AY", NOT: "17.11.2026 09:25 den önce" });
    expect((await o.komut("toplantiEkle", { komutId: "t1", baslik: "müvekkil toplantısı", tarih: "2026-12-01", saat: "14:00" })).yanit.durum).toBe("yazildi");
    expect(satirlar(sheets.hucreler(UYG, "GÖREVLER") as unknown[][]).at(-1)).toMatchObject({ GÖREV: "Müvekkil toplantısı" });
    expect((await o.komut("notEkle", { komutId: "n1", dosya: "D-0118", metin: "  görüşme  yapıldı.\n rapor bekleniyor" })).yanit.durum).toBe("yazildi");
    const n = sheets.hucreler(UYG, "NOTLAR") as unknown[][];
    expect(satirlar(n.slice(1)).at(-1)).toMatchObject({ NOT: "Görüşme yapıldı.\nrapor bekleniyor" });
  });

  it("görev: editing the date leaves the other stored cells as they are", async () => {
    const { o, sheets } = await kur();
    await o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    const no = String(o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar[0]?.kayitNo);
    expect((await o.komut("gorevDuzenle", { komutId: "g2", gorev: no, alanlar: { son: "2026-11-30" } })).yanit.durum).toBe("yazildi");
    expect(satirlar(sheets.hucreler(UYG, "GÖREVLER") as unknown[][]).at(-1)).toMatchObject({ GÖREV: "Dilekçe" });
  });

  it("a value the rules refuse is still refused with the reason (a sorumlu outside the team)", async () => {
    const { o } = await kur();
    expect((await o.komut("gorevEkle", { komutId: "g3", is: "Dilekçe", sorumlu: "Zeynep Kaya" })).yanit).toMatchObject({ durum: "reddedildi", kod: "gecersiz_secim" });
  });
});

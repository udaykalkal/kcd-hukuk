import { describe, expect, it } from "vitest";
import { red, tamam } from "../cekirdek/yanit";
import { topluRaporPdf, topluRaporSayfalari, type TopluRapor } from "./muvekkilRaporu";
import { ALT_BILGI, RAPOR_NOTU } from "./raporAnteti";
import { raporuDriveKaydet } from "./muvekkilRaporuKaydet";

const DOSYA = (kayit: string, ek = "") => ({
  kayit, baslik: `Örnek Mahkemesi · 2026/${ek || "1"} · Alacak`, merci: "Örnek Mahkemesi", dosyaNo: `2026/${ek || "1"}`, konu: "Alacak", karsi: "Karşı AŞ",
  kunye: [["Mahkeme", "Örnek Mahkemesi"], ["Karşı taraf", "Karşı AŞ"], ["Referansımız", kayit]] as [string, string][],
  bolumler: [
    { id: "durum", baslik: "Dosyanın Güncel Durumu", metin: "Dosyanın durumu: Derdest." },
    { id: "yapilan", baslik: "Bugüne Kadar Yapılan İşlemler", metin: "Birinci işlem.\nİkinci işlem." },
    { id: "siradaki", baslik: "Önümüzdeki Aşamalar ve Tarihler", metin: "Duruşma: 25.11.2026 saat 10:30." },
    { id: "degerlendirme", baslik: "Hukuki Değerlendirmemiz", metin: "" },
  ],
});
const R: TopluRapor = { muvekkil: "Kurgu Ltd.", hitap: "Sayın Yetkili,", bugunMetni: "23.11.2026", dosyalar: [DOSYA("D-0001"), DOSYA("D-0004", "4")], beklenen: "Vekâletname örneği", para: "", imza: "Av. Deneme" };

describe("2.27: the report of all a client's files", () => {
  const yazi = (r: TopluRapor) => topluRaporPdf(r).map((x) => x.parcalar.map((p) => p.metin).join(""));

  it("writes each file under its own number, numbers its parts, and leaves out empty parts and empty money", () => {
    const metin = yazi(R);
    expect(metin).toContain("1. Örnek Mahkemesi · 2026/1 · Alacak");
    expect(metin).toContain("2. Örnek Mahkemesi · 2026/4 · Alacak");
    expect(metin).toContain("Karşı taraf: Karşı AŞ");
    expect(metin).toContain("1.1 DOSYANIN GÜNCEL DURUMU");
    expect(metin).toContain("2.2 BUGÜNE KADAR YAPILAN İŞLEMLER");
    expect(metin).toContain("İkinci işlem.");
    expect(metin.join("\n")).not.toContain("HUKUKİ DEĞERLENDİRMEMİZ");
    expect(metin).not.toContain("MASRAF DURUMU");
    expect(metin).toContain("SİZDEN BEKLENENLER");
    expect(metin.indexOf("Saygılarımızla,")).toBeLessThan(metin.indexOf("Av. Deneme"));
    expect(yazi({ ...R, beklenen: " ", para: "Açık: 100 TL." })).toContain("MASRAF DURUMU");
  });

  it("uses the case report's paper: letterhead, the next date in its own box and not said twice, the note and the address at the foot", () => {
    const s = topluRaporPdf(R);
    const metin = yazi(R);
    expect(metin.slice(0, 2)).toEqual(["KOLAN COŞKUNER DOĞAN", "HUKUK  |  LAW"]);
    expect(s[1]!.cizgi).toBe(true);
    expect(metin).toContain("GİZLİ · AVUKAT–MÜVEKKİL GİZLİLİĞİNE TABİDİR");
    expect(metin).toContain("DOSYA DURUM RAPORU");
    expect(s.filter((x) => x.zemin).map((x) => x.parcalar.map((p) => p.metin).join(""))).toEqual(["SIRADAKİ ÖNEMLİ TARİH", "25.11.2026 saat 10:30  ·  Duruşma", "SIRADAKİ ÖNEMLİ TARİH", "25.11.2026 saat 10:30  ·  Duruşma"]);
    expect(metin.join("\n")).not.toContain("Duruşma: 25.11.2026");
    expect(metin.indexOf(RAPOR_NOTU)).toBeGreaterThan(metin.indexOf("Saygılarımızla,"));
    expect(metin.slice(-ALT_BILGI.length)).toEqual(ALT_BILGI);
  });

  it("leaves a part the lawyer switched off out of the PDF and the Excel", () => {
    const kapali: TopluRapor = { ...R, dosyalar: [{ ...DOSYA("D-0001"), bolumler: DOSYA("D-0001").bolumler.map((b) => (b.id === "yapilan" ? { ...b, acik: false } : b)) }] };
    expect(yazi(kapali)).not.toContain("İkinci işlem.");
    expect(topluRaporSayfalari(kapali)[0]!.satirlar[1]!.map((h) => (h && h.t === "m" ? h.v : ""))[6]).toBe("");
  });

  it("is one row per file in Excel, with the office's own columns nowhere", () => {
    const [dosyalar, genel] = topluRaporSayfalari(R);
    expect(dosyalar!.satirlar).toHaveLength(3);
    const satir = dosyalar!.satirlar[1]!.map((h) => (h && h.t === "m" ? h.v : ""));
    expect(satir).toEqual(["D-0001", "Örnek Mahkemesi", "2026/1", "Alacak", "Karşı AŞ", "Dosyanın durumu: Derdest.", "Birinci işlem.\nİkinci işlem.", "Duruşma: 25.11.2026 saat 10:30.", ""]);
    expect(genel!.satirlar.map((r) => (r[0]?.t === "m" ? r[0].v : ""))).toEqual(["Müvekkil", "Rapor tarihi", "Sizden beklenenler", "İmza", "Not"]);
  });

  const oturum = (iz: string[], pdf = true, yukleme = true) => ({
    belgePdf: async () => (iz.push("pdf"), pdf ? tamam(new Uint8Array([1])) : red("pdf_yapilamadi")),
    drive: async () => ({
      yukle: async (g: { ad: string; ust: string }) => (iz.push(`yukle ${g.ust} ${g.ad}`), yukleme ? tamam({ id: "f", ad: g.ad, mime: "", url: "" }) : red("baglanti_yok")),
      oku: async () => red("baglanti_yok"), listele: async () => red("baglanti_yok"), kopyala: async () => red("baglanti_yok"), copeAt: async () => red("silme_yasak"),
    }),
    belgeKlasorAc: async (g: { ust: string; ad: string }) => (iz.push(`klasor ${g.ust} ${g.ad}`), tamam({ id: "raporlar-klasoru", ad: g.ad, yeni: true, adres: "https://drive.example/r", alt: [] })),
    komutNo: () => "k1",
    komut: async (ad: string, g: { tur?: string; metin?: string }) => (iz.push(`${ad} ${g.tur} ${g.metin}`), { yanit: { durum: "yazildi" } }),
  }) as unknown as Parameters<typeof raporuDriveKaydet>[0]["oturum"];
  const g = { rapor: R, muvekkilNo: "M-0001", ust: "musteri-klasoru", gun: "2026-11-23", surum: 2 };

  it("saves the PDF and the Excel into Raporlar in the client's folder, then notes it on the client", async () => {
    const iz: string[] = [];
    const y = await raporuDriveKaydet({ ...g, oturum: oturum(iz) });
    expect(y.ok && y.deger.adlar).toEqual([expect.stringMatching(/^2026-11-23 Kurgu Ltd\. Durum raporu v2\.pdf$/), expect.stringMatching(/v2\.xlsx$/)]);
    expect(iz.map((x) => x.split(" ")[0])).toEqual(["pdf", "klasor", "yukle", "yukle", "notEkle"]);
    expect(iz[1]).toBe("klasor musteri-klasoru Raporlar");
    expect(iz[2]).toContain("yukle raporlar-klasoru ");
    expect(iz[4]).toBe("notEkle rapor Müvekkil durum raporu Drive’a kaydedildi (Raporlar): D-0001, D-0004.");
  });

  it("writes nothing when the PDF cannot be made, and no note when a file did not arrive", async () => {
    const bir: string[] = [];
    expect(await raporuDriveKaydet({ ...g, oturum: oturum(bir, false) })).toMatchObject({ ok: false, kod: "pdf_yapilamadi" });
    expect(bir).toEqual(["pdf"]);
    const iki: string[] = [];
    expect(await raporuDriveKaydet({ ...g, oturum: oturum(iki, true, false) })).toMatchObject({ ok: false });
    expect(iki.some((x) => x.startsWith("notEkle"))).toBe(false);
  });
});

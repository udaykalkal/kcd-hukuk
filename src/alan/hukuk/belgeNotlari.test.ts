import { describe, expect, it } from "vitest";
import { BELGE_NOTLARI, belgeNotlariSatirlari, belgeNotlariSec, type BelgeNotu } from "./belgeNotlari";

/** The ids of the rows a request calls: `kimlikler(soru, tur, baglam?)`. */
const kimlikler = (...a: Parameters<typeof belgeNotlariSatirlari>) => belgeNotlariSatirlari(...a).map((n) => n.id);

describe("belgeNotlari: the notes given to the model only for the paper they concern (D5)", () => {
  it("holds exactly the rows B1 to B22, each once, with the words that call it, a source and no approval yet", () => {
    expect(BELGE_NOTLARI.map((n) => n.id)).toEqual(Array.from({ length: 22 }, (_, i) => `B${i + 1}`));
    for (const n of BELGE_NOTLARI) {
      expect(n.tur.length, n.id).toBeGreaterThan(2);
      expect(n.not.length, n.id).toBeGreaterThan(20);
      expect(n.kaynak.length, n.id).toBeGreaterThan(3);
      expect(n.avukatOnayi, n.id).toBeNull();
      expect(n.anahtarSozler.length + (n.turler?.length ?? 0) + (n.baglamda ? 1 : 0), n.id).toBeGreaterThan(0);
    }
  });

  it("a kefalet request gets B1 and not B2", () => {
    const k = kimlikler("Kira sözleşmesine müteselsil kefalet metni yaz", "sozlesme");
    expect(k).toContain("B1");
    expect(k).not.toContain("B2");
    expect(belgeNotlariSec("Kira sözleşmesine müteselsil kefalet metni yaz", "sozlesme").join(" ")).toContain("el yazısı");
  });

  it("an unapproved row is returned marked as waiting for a lawyer", () => {
    for (const s of belgeNotlariSec("kefalet metni yaz", "sozlesme")) expect(s).toContain("(doğrulanacak)");
  });

  it("an approved row is returned without the mark", () => {
    const onayli: BelgeNotu[] = BELGE_NOTLARI.map((n) => (n.id === "B1" ? { ...n, avukatOnayi: "evet, 02.12.2026" } : n));
    const m = belgeNotlariSec("kefalet metni yaz", "sozlesme", undefined, onayli);
    expect(m).toHaveLength(1);
    expect(m[0]).not.toContain("doğrulanacak");
  });

  it("an employee release (ibraname) gets B2 and B3 (special power of attorney), not B1", () => {
    const k = kimlikler("İşçi için ibraname taslağı hazırla", "sozlesme");
    expect(k).toEqual(expect.arrayContaining(["B2", "B3"]));
    expect(k).not.toContain("B1");
  });

  it("a settlement offer to the other side gets B4 and B3", () => {
    const k = kimlikler("Karşı taraf vekiline 600.000 TL peşin ödemeyle sulh teklifi mektubu hazırla", "yazisma");
    expect(k).toEqual(expect.arrayContaining(["B4", "B3"]));
  });

  it("minutes of settlement, jurisdiction clause, real-estate promise, each get their own note", () => {
    expect(kimlikler("35/A uzlaşma tutanağı hazırla", "yazisma")).toContain("B5");
    expect(kimlikler("sözleşmeye yetki sözleşmesi maddesi ekle", "sozlesme")).toContain("B6");
    expect(kimlikler("taşınmaz satış vaadi sözleşmesi yaz", "sozlesme")).toContain("B7");
    expect(kimlikler("kat karşılığı inşaat sözleşmesi", "sozlesme")).toContain("B7");
  });

  it("B8: a petition in a labour, commercial, consumer or rent dispute; not a contract, not a petition in another dispute", () => {
    expect(kimlikler("işe iade davası dilekçesi yaz", "dava-dilekcesi")).toContain("B8");
    expect(kimlikler("kira alacağı ve tahliye için dava dilekçesi", "dava-dilekcesi")).toContain("B8");
    expect(kimlikler("tüketici davası dilekçesi", "dava-dilekcesi")).toContain("B8");
    expect(kimlikler("ticari alacak için dava dilekçesi", "dava-dilekcesi")).toContain("B8");
    expect(kimlikler("işçi alacağı için sözleşme", "sozlesme")).not.toContain("B8");
    expect(kimlikler("miras paylaşımı için dava dilekçesi", "dava-dilekcesi")).not.toContain("B8");
  });

  it("B9: counsel is müdafii in a criminal file when the client is a suspect or accused; B9 only then", () => {
    expect(kimlikler("savunma yaz", "sorusturma-dilekcesi", { dosyaTuru: "sorusturma", sifat: "Şüpheli" })).toContain("B9");
    expect(kimlikler("savunma yaz", "sorusturma-dilekcesi", { dosyaTuru: "sorusturma", sifat: "Sanık" })).toContain("B9");
    expect(kimlikler("dilekçe yaz", "sorusturma-dilekcesi", { dosyaTuru: "sorusturma", sifat: "Müşteki" })).not.toContain("B9");
    expect(kimlikler("dilekçe yaz", "dava-dilekcesi", { dosyaTuru: "dava", sifat: "Davalı" })).not.toContain("B9");
    expect(kimlikler("dilekçe yaz", "dava-dilekcesi")).not.toContain("B9");
  });

  it("B10: every petition with an evidence section", () => {
    for (const tur of ["dava-dilekcesi", "cevap-dilekcesi", "beyan-dilekcesi", "itiraz-dilekcesi"]) expect(kimlikler("dilekçe yaz", tur), tur).toContain("B10");
    expect(kimlikler("deliller bölümünü yaz", "bos-sayfa")).toContain("B10");
    expect(kimlikler("müvekkile e-posta yaz", "yazisma")).not.toContain("B10");
  });

  it("nothing fits an ordinary question: no notes", () => {
    expect(belgeNotlariSec("Zamanaşımı süresi kaç yıldır?", "")).toEqual([]);
    expect(belgeNotlariSec("", "")).toEqual([]);
  });

  it("Turkish letters in the request are optional", () => {
    expect(kimlikler("ISCI IBRANAMESI hazirla", "")).toContain("B2");
    expect(kimlikler("müteselsil KEFALET", "")).toContain("B1");
  });

  it("2.26: each of the further petition kinds calls its own note, marked as waiting for a lawyer", () => {
    for (const [soru, no] of [
      ["Yarınki duruşma için mazeret dilekçesi yaz", "B11"],
      ["Bedel artırımı için ıslah dilekçesi yaz", "B12"],
      ["cevaba cevap dilekçesi hazırla", "B13"],
      ["İkinci cevap dilekçemizi yaz", "B13"],
      ["ihtiyati tedbir talebi yaz", "B14"],
      ["borçlu için ihtiyati haciz talebi hazırla", "B15"],
      ["davadan feragat dilekçesi", "B16"],
      ["davayı kabul dilekçesi yaz", "B16"],
      ["sulh protokolü hazırla", "B16"],
      ["icra dosyasında haciz talebi yaz", "B17"],
      ["taşınır için satış talebi yaz", "B18"],
      ["kıymet takdirine itiraz dilekçesi", "B19"],
      ["arabuluculuk başvurusu hazırla", "B20"],
      ["arabuluculuk anlaşma belgesi yaz", "B21"],
      ["meslektaşım için yetki belgesi hazırla", "B22"],
    ] as const) {
      expect(kimlikler(soru, ""), soru).toContain(no);
      expect(belgeNotlariSec(soru, "").every((s) => s.endsWith("(doğrulanacak)")), soru).toBe(true);
    }
  });

  it("2.26: an interim attachment request is not given the note of a plain attachment request, unless both are asked for", () => {
    expect(kimlikler("ihtiyati haciz talebi yaz", "")).not.toContain("B17");
    expect(kimlikler("ihtiyati haciz kararı var; şimdi kesin haciz talebi yaz", "")).toEqual(expect.arrayContaining(["B15", "B17"]));
  });

  it("2.26: an ordinary petition gets none of the further notes", () => {
    const k = kimlikler("alacak için dava dilekçesi yaz", "dava-dilekcesi");
    for (let i = 11; i <= 22; i++) expect(k).not.toContain(`B${i}`);
    expect(kimlikler("yetki sözleşmesi maddesi ekle", "sozlesme")).not.toContain("B22");
  });

  it("2.35 Y2: resolves paper kind from request words and template names with extensions", () => {
    const isci = belgeNotlariSec("işçilik alacağı için kıdem tazminatı dava dilekçesi yaz", "");
    expect(isci.join(" ")).toContain("arabuluculuk son tutanağına yer ver");
    const cevap = kimlikler("cevap dilekçesi yaz", "");
    expect(cevap).toContain("B10");
    expect(cevap).not.toContain("B8");
    const karsiCevap = kimlikler("dava dilekçesine karşı kira cevap dilekçesi yaz", "");
    expect(karsiCevap).toContain("B10");
    expect(karsiCevap).not.toContain("B8");
    expect(kimlikler("işçilik dava dilekçesine cevap yaz", "")).not.toContain("B8");
    const ihtar = kimlikler("kira ihtarnamesi yaz", "");
    expect(ihtar).not.toContain("B8");
    expect(ihtar).not.toContain("B10");
    expect(kimlikler("işçilik alacağı kıdem tazminatı için yaz", "Dava Dilekçesi.docx")).toContain("B8");
  });
});

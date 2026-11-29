import { afterEach, describe, expect, it } from "vitest";
import type { Taslak } from "../../../alan/belge/sorgular";
import {
  adDegistir,
  belgeAdiOner,
  bosluklarYeri,
  istekGibiMi,
  kararAlintisiEkle,
  metniDegistir,
  paragrafEkle,
  paragrafSil,
  paragrafTasi,
  rolDegistir,
  surumEkle,
  driveKaydiTamamla,
  taslakMetinden,
  taslaklariTemizle,
  turkceDisiHarf,
} from "./taslakDurum";

describe("metniDegistir ve işaretler", () => {
  it("replacing the text of a paragraph drops its marks and no other paragraph's", () => {
    const k = { metin: "İkinci", k: true as const };
    const t: Taslak = { ...T, paragraflar: [{ id: "a", rol: "baslik", metin: "Başlık", parcalar: [{ metin: "Başlık", i: true }] }, { id: "b", rol: "govde", metin: "İkinci", parcalar: [k] }] };
    const y = metniDegistir(t, "b", "Yeni");
    expect(y.paragraflar[1]).toEqual({ id: "b", rol: "govde", metin: "Yeni" });
    expect(y.paragraflar[0]).toBe(t.paragraflar[0]);
    expect(rolDegistir(t, "b", "imza").paragraflar[1]).toMatchObject({ rol: "imza", rolSecildi: true, parcalar: [k] });
  });
});

const T: Taslak = {
  id: "b1",
  dosyaNo: "D-0001",
  ad: "Cevap",
  sablon: "Şablonsuz",
  talimat: "",
  paragraflar: [
    { id: "a", rol: "baslik", metin: "Başlık" },
    { id: "b", rol: "govde", metin: "İkinci" },
    { id: "c", rol: "govde", metin: "Üçüncü" },
  ],
  surumler: [{ no: 1, kim: "oturum", ne: "İlk", zaman: "2026-11-22" }],
};
const metinler = (t: Taslak) => t.paragraflar.map((p) => p.metin);

afterEach(taslaklariTemizle);

describe("paragraph functions", () => {
  it("changes text and role, adds no version, leaves the input alone", () => {
    const t = metniDegistir(T, "b", "Yeni");
    expect(metinler(t)).toEqual(["Başlık", "Yeni", "Üçüncü"]);
    expect(t.surumler).toBe(T.surumler);
    expect(metinler(T)[1]).toBe("İkinci");
    expect(metniDegistir(T, "b", "İkinci")).toBe(T);
    expect(rolDegistir(T, "b", "imza").paragraflar[1]?.rol).toBe("imza");
    expect(rolDegistir(T, "zz", "imza")).toBe(T);
  });

  it("a text change drops the pending proposal of that paragraph only", () => {
    const o = { ...T, oneri: { paragrafId: "b", eski: "İkinci", yeni: "X", talimat: "t", model: "m" } };
    expect(metniDegistir(o, "b", "Y").oneri).toBeUndefined();
    expect(metniDegistir(o, "c", "Y").oneri).toBeDefined();
  });

  it("adds an empty paragraph after the given one with a fresh id", () => {
    const { taslak, id } = paragrafEkle(T, "a");
    expect(taslak.paragraflar.map((p) => p.id)).toEqual(["a", id, "b", "c"]);
    expect(taslak.paragraflar[1]).toMatchObject({ rol: "govde", metin: "" });
    expect(T.paragraflar.some((p) => p.id === id)).toBe(false);
  });

  it("removes a paragraph but never the last one", () => {
    expect(metinler(paragrafSil(T, "b"))).toEqual(["Başlık", "Üçüncü"]);
    const tek = { ...T, paragraflar: [{ id: "a", rol: "govde" as const, metin: "x" }] };
    expect(paragrafSil(tek, "a")).toBe(tek);
  });

  it("moves a paragraph up and down, and stays put at the ends", () => {
    expect(metinler(paragrafTasi(T, "c", -1))).toEqual(["Başlık", "Üçüncü", "İkinci"]);
    expect(metinler(paragrafTasi(T, "a", 1))).toEqual(["İkinci", "Başlık", "Üçüncü"]);
    expect(paragrafTasi(T, "a", -1)).toBe(T);
    expect(paragrafTasi(T, "c", 1)).toBe(T);
  });

  it("renames, never to an empty name, and adds a version at the front", () => {
    expect(adDegistir(T, "  Yeni ad ").ad).toBe("Yeni ad");
    expect(adDegistir(T, "   ")).toBe(T);
    const s = surumEkle(T, "ayşe", "Elle", "2026-11-23");
    expect(s.surumler.map((x) => x.no)).toEqual([2, 1]);
    expect(s.surumler[0]?.ne).toBe("Elle");
  });
});

describe("checks", () => {
  it("lists the gaps with their paragraph", () => {
    const t = { ...T, paragraflar: [{ id: "a", rol: "govde" as const, metin: "Dosya [DOLDURULACAK: esas no] ve [DOLDURULACAK: tarih]" }] };
    expect(bosluklarYeri(t)).toEqual([{ etiket: "esas no", paragrafId: "a" }, { etiket: "tarih", paragrafId: "a" }]);
  });

  it("finds letters outside Latin: Hangul, Han, Cyrillic, Arabic, Thai, Devanagari; Turkish letters pass", () => {
    const t = { ...T, paragraflar: [
      { id: "a", rol: "govde" as const, metin: "Şüphe çğıöü İĞ normal." },
      { id: "b", rol: "govde" as const, metin: "Davalı (한국어), borcu." },
      { id: "c", rol: "govde" as const, metin: "Bu 中文 yanlış" },
      { id: "d", rol: "govde" as const, metin: "söz привет." },
      { id: "e", rol: "govde" as const, metin: "ไทย ve مرحبا ve हिन्दी" },
    ] };
    expect(turkceDisiHarf(t)).toEqual([
      { paragrafId: "b", kelime: "한국어" },
      { paragrafId: "c", kelime: "中文" },
      { paragrafId: "d", kelime: "привет" },
      { paragrafId: "e", kelime: "ไทย" },
    ]);
  });
});

describe("belgeAdiOner", () => {
  it("takes the title line of the paper, in Turkish title case", () => {
    expect(belgeAdiOner("ANKARA 3. ASLİYE HUKUK MAHKEMESİ'NE\nDOSYA NO: 2026/1\nCEVAP DİLEKÇESİ\nAçıklamalar")).toBe("Cevap Dilekçesi");
    expect(belgeAdiOner("# İtiraz Dilekçesi\nmetin")).toBe("İtiraz Dilekçesi");
    expect(belgeAdiOner("Beyan\nmetin")).toBe("Beyan");
  });

  it("does not take a body sentence or the KONU line as a title", () => {
    expect(belgeAdiOner("KONU: Cevap dilekçemizdir\nBu nedenle talep ederiz.")).toBe("Cevap Dilekçemizdir");
  });

  it("falls back to the subject (60 characters at most), then to a plain name", () => {
    expect(belgeAdiOner("MAHKEMESİNE\nKONU: kira alacağının tahsili hakkındadır")).toBe("Kira Alacağının Tahsili Hakkındadır");
    const uzun = belgeAdiOner(`KONU: ${"uzun ".repeat(30)}`);
    expect(uzun.length).toBeLessThanOrEqual(60);
    expect(belgeAdiOner("Sadece bir metin")).toBe("Dilekçe taslağı");
    expect(belgeAdiOner("")).toBe("Dilekçe taslağı");
  });

  it("keeps the Turkish dotted and dotless I", () => {
    expect(belgeAdiOner("İTİRAZ DİLEKÇESİ")).toBe("İtiraz Dilekçesi");
    expect(belgeAdiOner("IŞIK BEYAN")).toBe("Işık Beyan");
  });
});

describe("a draft made from an Agent answer", () => {
  it("looks at the title: a request is replaced by the paper's name, a real name is kept", () => {
    expect(istekGibiMi("Bu dosya için dilekçe yaz: ")).toBe(true);
    expect(istekGibiMi("Cevap dilekçesi yaz.")).toBe(true);
    expect(istekGibiMi("x".repeat(61))).toBe(true);
    expect(istekGibiMi("Cevap dilekçesi")).toBe(false);
    const a = taslakMetinden("Bu dosya için dilekçe yaz: kira", "MAHKEMESİ'NE\n\nCEVAP DİLEKÇESİ\n\nmetin", "2026-11-23T10:00:00Z", "ben", "D-1");
    expect(a.ad).toBe("Cevap Dilekçesi");
    const b = taslakMetinden("Elle yazılan ad", "metin", "2026-11-23T10:00:00Z", "ben");
    expect(b.ad).toBe("Elle yazılan ad");
  });
});

describe("kararAlintisiEkle", () => {
  const KUNYE = "Yargıtay 3. Hukuk Dairesi · 2025/10 E., 2026/5 K. · 12.01.2026";
  it("adds one paragraph: künye first, then the selected words in quotes, white space collapsed and nothing else changed", () => {
    const { taslak, id } = kararAlintisiEkle(T, KUNYE, "  Kira bedelinin \n tespiti  davasında\tkiracının itirazı yerindedir.  ");
    expect(taslak.paragraflar).toHaveLength(4);
    expect(metinler(taslak).slice(0, 3)).toEqual(metinler(T));
    const son = taslak.paragraflar[3];
    expect(son).toMatchObject({ id, rol: "govde" });
    expect(son?.metin).toBe(`${KUNYE}: \u201cKira bedelinin tespiti davasında kiracının itirazı yerindedir.\u201d`);
  });
  it("goes after the given paragraph, or at the end when it is unknown; an empty selection adds nothing", () => {
    expect(metinler(kararAlintisiEkle(T, "K", "x", "a").taslak)).toEqual(["Başlık", "K: \u201cx\u201d", "İkinci", "Üçüncü"]);
    expect(metinler(kararAlintisiEkle(T, "K", "x", "yok").taslak).at(-1)).toBe("K: \u201cx\u201d");
    expect(kararAlintisiEkle(T, "K", " \n ")).toEqual({ taslak: T, id: null });
  });
});

describe("Drive kayıt onayı", () => {
  it("ties the saved snapshot to the uploaded revision and keeps later edits dirty", () => {
    const a = { ...T, degisti: "10:00" };
    const b = { ...metniDegistir(a, a.paragraflar[0]!.id, "Sonradan değişti"), degisti: "10:01" };
    const file = { no: 12, url: "https://example.test/f", ad: "v12.docx" };
    const result = driveKaydiTamamla(a, b, file, "Ayşe", "bugün");
    expect(result.degisti).toBe("10:01");
    expect(result.surumler[0]?.icerik?.paragraflar).toEqual(a.paragraflar);
    expect(result.paragraflar).toEqual(b.paragraflar);
    expect(driveKaydiTamamla(a, a, file, "Ayşe", "bugün").degisti).toBeUndefined();
  });
});

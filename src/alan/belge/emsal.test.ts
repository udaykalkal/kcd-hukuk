import { describe, expect, it } from "vitest";
import {
  adayBirlestir,
  alintiliAtif,
  aramaSozuTemizle,
  dosyaEmsalMetni,
  DOSYA_SORU_ISTEMI,
  SORU_ISTEMI,
  atifKontrolu,
  atifiKaydet,
  aynenAl,
  birebirBul,
  gorunurAdaylar,
  ilgiliBolumler,
  ozetiOku,
  ozetIstemi,
  ozetliAtif,
  puanDenetle,
  puanIstemi,
  puanlariOku,
  sorulariOku,
  type Atif,
  type OkunanKarar,
  type Puan,
} from "./emsal";
import type { Paragraf } from "./kagit";

const K = { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12" };
const KUNYE = "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5";
const METIN = "Kira bedelinin tespiti davasında\nkiracının itirazı   yerindedir. İkinci cümle burada.";

describe("the rubric check", () => {
  it("keeps every part within its bound and makes the total the sum of the parts", () => {
    const p = puanDenetle({ soru: 55, olay: 20.4, mahkeme: -3, guncel: "8", gerekce: 10, toplam: 99, neden: "Aynı soru. İkinci cümle.", yon: "Aleyhe" });
    expect(p?.parcalar).toEqual({ soru: 40, olay: 20, mahkeme: 0, guncel: 8, gerekce: 10 });
    expect(p?.toplam).toBe(78);
    expect(p?.neden).toBe("Aynı soru.");
    expect(p?.yon).toBe("aleyhe");
  });

  it("refuses a score with a missing or non-numeric part, and an unknown side is nötr", () => {
    expect(puanDenetle({ soru: 10, olay: 10, mahkeme: 10, guncel: 10 })).toBeNull();
    expect(puanDenetle({ soru: 10, olay: "çok", mahkeme: 10, guncel: 10, gerekce: 1 })).toBeNull();
    expect(puanDenetle({ soru: 1, olay: 1, mahkeme: 1, guncel: 1, gerekce: 1, yon: "belki" })?.yon).toBe("notr");
  });

  it("reads one batched answer by the labels given, and drops unknown or repeated labels", () => {
    const yanit = '```json\n{"puanlar":[{"id":"A1","soru":40,"olay":25,"mahkeme":15,"guncel":10,"gerekce":10,"neden":"x","yon":"lehe"},{"id":"A9","soru":1,"olay":1,"mahkeme":1,"guncel":1,"gerekce":1},{"id":"A1","soru":0,"olay":0,"mahkeme":0,"guncel":0,"gerekce":0}]}\n```';
    const m = puanlariOku(yanit, ["A1", "A2"]);
    expect([...m.keys()]).toEqual(["A1"]);
    expect(m.get("A1")?.toplam).toBe(100);
    expect(puanlariOku("anlamadım", ["A1"]).size).toBe(0);
  });

  it("the scoring request names the rubric and every candidate by its label", () => {
    const r = puanIstemi({ soru: "Kira tespiti", sozler: "kira tespit" }, [{ etiket: "A1", kunye: KUNYE, parca: "metin" }]);
    expect(r.soru).toContain("en çok 40");
    expect(r.metin).toBe(`A1 | ${KUNYE}\nmetin`);
  });
});

describe("the legal questions", () => {
  it("reads two to four questions, none empty, none twice", () => {
    const s = sorulariOku('{"sorular":[{"soru":"Kira tespiti","sozler":"kira tespit TBK 344"},{"soru":"kira tespiti","sozler":"x"},{"soru":"","sozler":"y"},{"soru":"a","sozler":"b"},{"soru":"c","sozler":"d"},{"soru":"e","sozler":"f"},{"soru":"g","sozler":"h"}]}');
    expect(s.map((x) => x.soru)).toEqual(["Kira tespiti", "a", "c", "e"]);
  });

  it("the search words lose identity numbers and the parties' names", () => {
    expect(aramaSozuTemizle("kira tespiti Ayşe Yılmaz 12345678901 TBK 344 1234567890", ["Ayşe YILMAZ", "Mavi Gıda A.Ş."])).toBe("kira tespiti TBK 344");
    expect(aramaSozuTemizle("Mavi'nin temerrüdü mavi", ["Mavi Gıda"])).toBe("Mavi'nin temerrüdü");
  });
});

describe("word-for-word matching", () => {
  it("ignores Turkish case and runs of white space, nothing else", () => {
    const y = birebirBul(METIN, "KİRACININ itirazı yerindedir");
    expect(y).not.toBeNull();
    expect(aynenAl(METIN, y ?? { bas: 0, son: 0 })).toBe("kiracının itirazı yerindedir");
    expect(birebirBul(METIN, "kiracinin itirazi")).toBeNull();
    expect(birebirBul(METIN, "Kira bedelinin tespiti davasında kiracının")).not.toBeNull();
    expect(birebirBul(METIN, "   ")).toBeNull();
  });

  it("the relevant passages: the model's passage when it stands in the text, and the sentences with the search words", () => {
    const b = ilgiliBolumler(METIN, ["kiracının itirazı yerindedir", "uydurulmuş bir cümle"], "kira bedeli");
    expect(b.map((x) => METIN.slice(x.bas, x.son))).toEqual(["Kira bedelinin tespiti davasında\nkiracının itirazı   yerindedir."]);
    expect(ilgiliBolumler(METIN, ["İkinci cümle"], "")).toEqual([{ bas: METIN.indexOf("İkinci"), son: METIN.indexOf("İkinci") + 12 }]);
  });
});

describe("the citation forms", () => {
  it("Dilekçeye ekle: the künye, then the passage in quotation marks, unchanged", () => {
    expect(alintiliAtif(K, "kiracının itirazı\n yerindedir")).toBe(`${KUNYE}: “kiracının itirazı yerindedir”`);
  });

  it("a summary is never in quotation marks", () => {
    expect(ozetliAtif(K, "“Kiracının itirazı haklı bulunmuştur.”")).toBe(`Kiracının itirazı haklı bulunmuştur (${KUNYE}).`);
    expect(ozetiOku('{"ozet":"Kiracı \\"haklı\\" bulundu."}')).toBe("Kiracı haklı bulundu.");
  });

  it("the draft keeps one entry per decision and kind", () => {
    const a: Atif = { ...K, soru: "Kira" };
    expect(atifiKaydet(atifiKaydet(undefined, a), { ...a, soru: "başka" })).toHaveLength(1);
    expect(atifiKaydet([a], { ...a, ozet: true })).toHaveLength(2);
  });
});

describe("the Atıf kontrolü", () => {
  const karar: OkunanKarar = { mahkeme: K.mahkeme, esas: K.esas, karar: K.karar, tarih: K.tarih, metin: METIN };
  const par = (metin: string, id = "p1"): Paragraf => ({ id, rol: "govde", metin });

  it("passes a citation whose decision exists, künye is the same and quote stands word for word", () => {
    const s = atifKontrolu([K], [par(alintiliAtif(K, "kiracının itirazı yerindedir"))], new Map([[K.kimlik, karar]]));
    expect(s).toEqual([{ atif: K, paragrafId: "p1", tamam: true }]);
  });

  it("fails a quote the lawyer changed, a missing decision, a different künye and a server error", () => {
    const degisti = atifKontrolu([K], [par(alintiliAtif(K, "kiracının itirazı yerinde değildir"))], new Map([[K.kimlik, karar]]));
    expect(degisti[0]?.neden).toBe("Alıntı kararda yok");
    expect(atifKontrolu([K], [par(KUNYE)], new Map([[K.kimlik, "yok" as const]]))[0]?.neden).toBe("Karar bulunamadı");
    expect(atifKontrolu([K], [par(KUNYE)], new Map([[K.kimlik, { ...karar, karar: "2026/6" }]]))[0]?.neden).toBe("Künye tutmuyor");
    expect(atifKontrolu([K], [par(KUNYE)], new Map([[K.kimlik, "hata" as const]]))[0]?.neden).toBe("Karar okunamadı");
  });

  it("reads the quoted paragraph just before the citation, and skips a citation no longer in the draft", () => {
    const s = atifKontrolu([K], [par("“uydurma söz”", "p0"), par(`(${KUNYE})`)], new Map([[K.kimlik, karar]]));
    expect(s[0]).toMatchObject({ paragrafId: "p1", tamam: false, neden: "Alıntı kararda yok" });
    expect(atifKontrolu([K], [par("başka bir şey")], new Map([[K.kimlik, karar]]))).toEqual([]);
  });

  it("checks every place the decision is cited, and marks the one that fails", () => {
    const s = atifKontrolu([K], [par(`(${KUNYE})`, "p1"), par(alintiliAtif(K, "uydurma söz"), "p2")], new Map([[K.kimlik, karar]]));
    expect(s[0]).toMatchObject({ paragrafId: "p2", tamam: false });
  });

  it("requires a lawyer to verify the meaning of a summary", () => {
    const s = atifKontrolu([{ ...K, ozet: true }], [par(ozetliAtif(K, "Özet"))], new Map([[K.kimlik, karar]]));
    expect(s[0]).toMatchObject({tamam:false,neden:"Özetin hukuki anlamı incelenmeli"});
  });
});

describe("the candidates", () => {
  const a = (kimlik: string, kaynak: string) => ({ kimlik, kaynak });
  it("Yargıtay first (at most twenty), then Emsal, Danıştay, AYM; one decision once", () => {
    const y = Array.from({ length: 25 }, (_, i) => a(`y${i}`, "yargitay"));
    const h = [a("y0", "yargitay"), a("aym1", "aym_norm"), a("d1", "danistay"), a("e1", "emsal")];
    const s = adayBirlestir(y, h, 30);
    expect(s).toHaveLength(28);
    expect(s.slice(0, 25).every((x) => x.kaynak === "yargitay")).toBe(true);
    expect(s.slice(25).map((x) => x.kimlik)).toEqual(["e1", "d1", "aym1"]);
    expect(adayBirlestir(y, h, 22).filter((x) => x.kaynak !== "yargitay").map((x) => x.kimlik)).toEqual(["e1", "d1"]);
  });

  it("shows the best by score and always the best contrary one", () => {
    const p = (toplam: number, yon: Puan["yon"]): Puan => ({ parcalar: { soru: 0, olay: 0, mahkeme: 0, guncel: 0, gerekce: 0 }, toplam, neden: "", yon, alinti: "" });
    const l = [{ id: 1, puan: p(50, "lehe") }, { id: 2 }, { id: 3, puan: p(90, "lehe") }, { id: 4, puan: p(10, "aleyhe") }];
    expect(gorunurAdaylar(l, 2).map((x) => x.id)).toEqual([3, 1, 4]);
    expect(gorunurAdaylar(l, 10).map((x) => x.id)).toEqual([3, 1, 4, 2]);
  });
});

describe("dosyaEmsalMetni", () => {
  it("lists the filled fields, then the Dava özeti, then at most the latest five notes", () => {
    const metin = dosyaEmsalMetni({ alanlar: [["Konu", "Kira tespiti"], ["Mahkeme", " "]], ozet: "Kiracı itiraz ediyor.", notlar: ["1", "2", "3", "4", "5", "6"] });
    expect(metin).toBe("Konu: Kira tespiti\n\nDava özeti:\nKiracı itiraz ediyor.\n\nSon notlar:\n- 2\n- 3\n- 4\n- 5\n- 6");
    expect(dosyaEmsalMetni({ alanlar: [["Konu", "X"]], ozet: "", notlar: [] })).toBe("Konu: X");
  });

  it("asks about the dosya, not about a draft", () => {
    expect(DOSYA_SORU_ISTEMI).toContain("Dosyanın dayandığı hukuki soruları belirle");
    expect(DOSYA_SORU_ISTEMI).not.toContain("taslağını");
    expect(DOSYA_SORU_ISTEMI).toContain("@@SORU");
  });
});

describe("the readers speak the one format (16-K1-10)", () => {
  const JSON_SORU = '{"sorular":[{"soru":"Kira tespiti","sozler":"kira tespit TBK 344"},{"soru":"Zamanaşımı","sozler":"zamanaşımı TBK 146"}]}';
  const BEKLENEN = [{ soru: "Kira tespiti", sozler: "kira tespit TBK 344" }, { soru: "Zamanaşımı", sozler: "zamanaşımı TBK 146" }];

  it("sorulariOku: bare JSON, fenced JSON, the @@ form, and prose around JSON", () => {
    expect(sorulariOku(JSON_SORU)).toEqual(BEKLENEN);
    expect(sorulariOku("```json\n" + JSON_SORU + "\n```")).toEqual(BEKLENEN);
    expect(sorulariOku("@@KAYIT\n@@SORU: Kira tespiti\n@@SOZLER: kira tespit TBK 344\n@@KAYIT\n@@SORU: Zamanaşımı\n@@SOZLER: zamanaşımı TBK 146")).toEqual(BEKLENEN);
    expect(sorulariOku("İşte sorular: " + JSON_SORU + " Umarım yardımcı olur {x}.")).toEqual(BEKLENEN);
    expect(sorulariOku("anlamadım")).toEqual([]);
  });

  it("puanlariOku: the @@ form with Turkish tag names, JSON, and a repeated or unknown label", () => {
    const at = "@@KAYIT\n@@ID: A1\n@@SORU: 40\n@@OLAY: 25\n@@MAHKEME: 15\n@@GÜNCEL: 10\n@@GEREKÇE: 10\n@@NEDEN: Aynı soru.\n@@YON: aleyhe\n@@ALINTI: bir cümle\n@@KAYIT\n@@ID: A9\n@@SORU: 1\n@@OLAY: 1\n@@MAHKEME: 1\n@@GUNCEL: 1\n@@GEREKCE: 1";
    const m = puanlariOku(at, ["A1", "A2"]);
    expect([...m.keys()]).toEqual(["A1"]);
    expect(m.get("A1")?.toplam).toBe(100);
    expect(m.get("A1")?.yon).toBe("aleyhe");
    expect(m.get("A1")?.alinti).toBe("bir cümle");
    const json = '{"puanlar":[{"id":"A1","soru":40,"olay":25,"mahkeme":15,"guncel":10,"gerekce":10}]}';
    expect(puanlariOku(json, ["A1"]).get("A1")?.toplam).toBe(100);
    expect(puanlariOku("```json\n" + json + "\n```", ["A1"]).size).toBe(1);
  });

  it("puanlariOku: records without @@KAYIT lines between them are still told apart by their first key", () => {
    const at = "@@ID: A1\n@@SORU: 40\n@@OLAY: 25\n@@MAHKEME: 15\n@@GUNCEL: 10\n@@GEREKCE: 10\n@@ID: A2\n@@SORU: 1\n@@OLAY: 1\n@@MAHKEME: 1\n@@GUNCEL: 1\n@@GEREKCE: 1";
    expect([...puanlariOku(at, ["A1", "A2"]).keys()]).toEqual(["A1", "A2"]);
  });

  it("ozetiOku: the @@ line, bare JSON, fenced JSON", () => {
    expect(ozetiOku("@@OZET: Kiracı \"haklı\" bulundu.")).toBe("Kiracı haklı bulundu.");
    expect(ozetiOku('{"ozet":"Kiracı haklı bulundu."}')).toBe("Kiracı haklı bulundu.");
    expect(ozetiOku('```json\n{"ozet":"Kiracı haklı bulundu."}\n```')).toBe("Kiracı haklı bulundu.");
    expect(ozetiOku("düz yazı")).toBe("");
  });

  it("the requests ask for the @@ lines, not for JSON", () => {
    expect(SORU_ISTEMI).toContain("@@SORU");
    expect(SORU_ISTEMI).not.toContain('{"sorular"');
    expect(puanIstemi({ soru: "Kira", sozler: "k" }, [{ etiket: "A1", kunye: "K", parca: "p" }]).soru).toContain("@@ID: A1");
    expect(ozetIstemi("Kira")).toContain("@@OZET");
  });
});

describe("a text stored with separate accent marks (NFD)", () => {
  it("still holds the same words: a quote is found and cut with its marks", () => {
    const tam = "Usul özeti. İşverenin haklı feshi ispatlanamamıştır. Sonuç.".normalize("NFD");
    const yer = birebirBul(tam, "İşverenin haklı feshi ispatlanamamıştır.");
    expect(yer).not.toBeNull();
    expect(tam.slice(yer!.bas, yer!.son).normalize("NFC")).toBe("İşverenin haklı feshi ispatlanamamıştır.");
    expect(birebirBul(tam, "ispatlanamamış")).not.toBeNull();
    const son = birebirBul(tam, "Usul öz")!;
    expect(tam.slice(son.bas, son.son).normalize("NFC")).toBe("Usul öz");
  });
});

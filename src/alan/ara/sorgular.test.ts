import { describe, expect, it } from "vitest";
import type { OfisIzgara } from "../dosya/sorgular";
import { ara, aramaMetni, eslesenKomutlar, sonaEkle, sonuclariCoz, toplam, type AraBelge, type AraGirdi } from "./sorgular";

const DAVA = ["KCD NO", "MÜVEKKİL", "KARŞI TARAF", "MAHKEME", "ESAS NO", "DURUM", "DAVA KONUSU"];
const ICRA = ["KCD NO", "MÜVEKKİL", "KARŞI TARAF (BORÇLU)", "İCRA DAİRESİ", "ESAS NO", "DURUM", "TAKİP TÜRÜ"];
const MUV = ["KCD NO", "AD / UNVAN", "TÜR", "TELEFON"];
const DUR = ["TARİH", "SAAT", "DAVACI", "DAVALI", "MAHKEME", "DOSYA NO", "KCD NO", "DOSYA KCD NO"];

const izgara: OfisIzgara = {
  davalar: [
    DAVA,
    ["D-0276", "Ahmet Kocabaş", "Zeynep Yıldız", "İSTANBUL 23. İŞ MAHKEMESİ", "2025/385", "Derdest", "İşe iade"],
    ["D-0100", "Ayşe Demir", "Kocabaş İnşaat", "ANKARA 3. ASLİYE HUKUK MAHKEMESİ", "2024/12 Esas", "Derdest", "Alacak"],
    ["D-0300", "Ahmet Kocabaş", "Veli Kaya", "İSTANBUL 5. ASLİYE TİCARET MAHKEMESİ", "2026/7", "Derdest", "Tazminat"],
  ],
  icra: [ICRA, ["İ-0050", "Ayşe Demir", "Borçlu A.Ş.", "İSTANBUL 2. İCRA DAİRESİ", "2026/1001", "Derdest", "İlamsız takip"]],
  sorusturma: [],
  arabuluculuk: [],
  muvekkiller: [MUV, ["M-0001", "Ahmet Kocabaş", "Gerçek kişi", "0532 000 00 00"], ["M-0002", "Ayşe Demir", "Gerçek kişi", ""]],
  durusmalar: [
    DUR,
    ["30.11.2026", "10:00", "Ahmet Kocabaş", "Zeynep Yıldız", "İSTANBUL 23. İŞ MAHKEMESİ", "2025/385", "E-0001", "D-0276"],
    ["10.12.2026", "11:00", "Ayşe Demir", "Kocabaş İnşaat", "ANKARA 3. ASLİYE HUKUK MAHKEMESİ", "2024/12", "E-0002", "D-0100"],
    ["20.01.2027", "11:00", "Ahmet Kocabaş", "Veli Kaya", "İSTANBUL 5. ASLİYE TİCARET MAHKEMESİ", "2026/7", "E-0003", "D-0300"],
    ["10.11.2026", "11:00", "Eski", "Eski", "ESKİ MAHKEME", "2020/1", "E-0004", "D-0300"],
  ],
};
const belgeler: AraBelge[] = [
  { kayitNo: "B-0002", taslakId: null, ad: "Cevap dilekçesi v2.docx", tur: "Dilekçe", dosya: "D-0276", dosyaEtiketi: "İSTANBUL 23. İŞ MAHKEMESİ 2025/385", muvekkil: "Ahmet Kocabaş", neZaman: "25.11.2026 10:00" },
  { kayitNo: null, taslakId: "b3", ad: "Vekaletname taslağı", tur: "", dosya: null, dosyaEtiketi: "Dosyasız", muvekkil: "", neZaman: "" },
];
const girdi: AraGirdi = { izgara, belgeler, bugun: "2026-11-25" };
const idler = (q: string) => ara(girdi, q).flatMap((g) => g.sonuclar.map((s) => s.id));
const grup = (q: string, ad: string) => ara(girdi, q).find((g) => g.ad === ad)?.sonuclar ?? [];

describe("folding", () => {
  it("folds Turkish letters, punctuation and the word Esas", () => {
    expect(aramaMetni("İstanbul 23. İş")).toBe("ISTANBUL 23 IS");
    expect(aramaMetni("2025/385 Esas")).toBe(aramaMetni("2025-385"));
    expect(aramaMetni("KOCABAŞ")).toBe(aramaMetni("kocabas"));
    expect(aramaMetni("ışık")).toBe(aramaMetni("ISIK"));
  });
});

describe("search", () => {
  it("finds a client typed without the Turkish letters", () => {
    expect(idler("kocab")).toContain("dosya:D-0276");
    expect(idler("kocab")).toContain("muvekkil:M-0001");
  });
  it("finds a court by words typed in any case", () => {
    expect(idler("istanbul 23 is")).toEqual(expect.arrayContaining(["dosya:D-0276", "durusma:E-0001"]));
    expect(idler("istanbul 23 is")).not.toContain("dosya:D-0100");
  });
  it("finds the esas with a slash or a dash", () => {
    expect(idler("2025/385")[0]).toBe("dosya:D-0276");
    expect(idler("2025-385")).toContain("dosya:D-0276");
    expect(idler("2025/385 esas")).toContain("dosya:D-0276");
  });
  it("finds a kayıt no and ranks the exact one first", () => {
    expect(idler("d-0276")[0]).toBe("dosya:D-0276");
    expect(idler("i-0050")[0]).toBe("dosya:İ-0050");
  });
  it("ranks exact, then word-prefix, then contains", () => {
    expect(grup("kaya", "Dosyalar").map((s) => s.id)).toEqual(["dosya:D-0300"]);
    // "abas" is only inside a word of Kocabaş: still found, after word-prefix matches
    const g = grup("abas", "Dosyalar");
    expect(g.length).toBeGreaterThan(0);
    const karisik = ara({ ...girdi, izgara: { ...izgara, davalar: [DAVA, ["D-0001", "Xabas", "A", "M", "1", "Derdest", "k"], ["D-0002", "Abas Yılmaz", "A", "M", "2", "Derdest", "k"]] } }, "abas");
    expect(karisik[0]?.sonuclar.map((s) => s.id)).toEqual(["dosya:D-0002", "dosya:D-0001"]);
  });
  it("within equal scores the newest dosya comes first", () => {
    expect(grup("ahmet", "Dosyalar").map((s) => s.id)).toEqual(["dosya:D-0300", "dosya:D-0276"]);
  });
  it("shows the title as client – other side · subject, and the kind chip", () => {
    const s = grup("d-0276", "Dosyalar")[0];
    expect(s?.baslik).toBe("Ahmet Kocabaş – Zeynep Yıldız · İşe iade");
    expect(s?.chip).toBe("Dava");
    expect(s?.sag).toBe("D-0276");
    expect(s?.adres).toBe("#dosyalar?k=D-0276");
    expect(grup("i-0050", "Dosyalar")[0]?.chip).toBe("İcra");
  });
  it("shows names, courts and esas the way the lists do (U3), not the sheet's capitals", () => {
    const s = grup("d-0276", "Dosyalar")[0];
    expect(s?.alt).toBe("İstanbul 23. İş · 2025/385 E.");
    const d = grup("zeynep", "Duruşmalar")[0];
    expect(d?.baslik).toBe("İstanbul 23. İş Mahkemesi · Ahmet Kocabaş / Zeynep Yıldız");
    expect(d?.alt).toBe("2025/385 E. · 10:00");
  });

  it("lists hearings only from 7 days back to 30 days ahead", () => {
    const d = idler("istanbul");
    expect(d).toContain("durusma:E-0001");
    expect(d).not.toContain("durusma:E-0003");
    expect(idler("eski")).not.toContain("durusma:E-0004");
    const s = grup("ankara", "Duruşmalar")[0];
    expect(s?.adres).toBe("#dosyalar?k=D-0100");
    expect(s?.sag).toBe("10.12.2026");
  });
  it("opens a müvekkil and a belge at their addresses", () => {
    expect(grup("m-0002", "Müvekkiller")[0]?.adres).toBe("#dosyalar?m=M-0002");
    expect(grup("m-0002", "Müvekkiller")[0]?.bas).toBe("AD");
    expect(grup("vekaletname", "Belgeler")[0]?.adres).toBe("#belgeler?b=b3");
    expect(grup("cevap", "Belgeler")[0]?.adres).toBe("#belgeler?ara=Cevap%20dilek%C3%A7esi%20v2.docx");
  });
  it("finds a belge by the dosya it belongs to", () => {
    expect(idler("istanbul 23")).toContain("belge:B-0002");
  });
  it("keeps at most five per group and nothing for an empty query", () => {
    const cok: AraGirdi = { ...girdi, izgara: { ...izgara, davalar: [DAVA, ...Array.from({ length: 9 }, (_, i) => [`D-${1000 + i}`, "Mehmet", "X", "M", `2026/${i}`, "Derdest", "k"])] } };
    expect(ara(cok, "mehmet")[0]?.sonuclar).toHaveLength(5);
    expect(ara(girdi, "  ")).toEqual([]);
    expect(ara(girdi, "zzzz")).toEqual([]);
  });
  it("works with nothing read", () => {
    expect(ara({ izgara: null, belgeler: [], bugun: "2026-11-25" }, "ahmet")).toEqual([]);
    expect(toplam([])).toBe(0);
  });
  it("leaves out retired records", () => {
    const g: AraGirdi = { ...girdi, izgara: { ...izgara, emekli: ["D-0276"] } };
    expect(ara(g, "d-0276").flatMap((x) => x.sonuclar.map((s) => s.id))).not.toContain("dosya:D-0276");
  });
});

describe("commands and recents", () => {
  const komutlar = [{ ad: "Yeni dosya" }, { ad: "Yeni müvekkil" }, { ad: "Takvim" }];
  it("filters commands by words", () => {
    expect(eslesenKomutlar(komutlar, "")).toHaveLength(3);
    expect(eslesenKomutlar(komutlar, "yeni muv")).toEqual([{ ad: "Yeni müvekkil" }]);
  });
  it("keeps the last eight opened, newest first, without repeats", () => {
    let l: string[] = [];
    for (let i = 0; i < 10; i++) l = sonaEkle(l, `dosya:D-${i}`);
    expect(l).toHaveLength(8);
    expect(l[0]).toBe("dosya:D-9");
    expect(sonaEkle(l, "dosya:D-5")[0]).toBe("dosya:D-5");
    expect(sonaEkle(l, "dosya:D-5")).toHaveLength(8);
  });
  it("turns recents back into results and drops missing ones", () => {
    const r = sonuclariCoz(girdi, ["dosya:D-0276", "dosya:D-9999", "muvekkil:M-0002", "belge:b3", "durusma:E-0001"]);
    expect(r.map((x) => x.id)).toEqual(["dosya:D-0276", "muvekkil:M-0002", "belge:b3", "durusma:E-0001"]);
  });
});

import { describe, expect, it } from "vitest";
import { gundemIlgili } from "../alan/hukuk/sorgular";
import { gazeteAyikla, gazeteAyiklaKesikli, gazeteGetir, gazeteMetni, maddeBaglantisi, resmiBaglanti, type GazeteMadde } from "./gazete";

const SAYFA = `
<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2>
<a href="20261121-4.htm">Konut kiralarında
arabuluculuk yönetmeliği</a>
<h2>YARGI BÖLÜMÜ</h2>
<a href="20261121-9.htm">Anayasa Mahkemesinin vergi cezasına ilişkin kararı</a>
<h2>İLÂN BÖLÜMÜ</h2>
<a href="20261121-20.htm">Belediye ihale ilanı ve satılık arsa</a>
`;

describe("gazeteAyikla", () => {
  it("keeps yürütme and yargı titles and drops ilan", () => {
    const maddeler = gazeteAyikla(SAYFA, "2026-11-21");
    expect(maddeler.map((m) => m.bolum)).toEqual(["Yürütme ve idare", "Yargı"]);
    expect(maddeler[0]?.baslik).toBe("Konut kiralarında arabuluculuk yönetmeliği");
    expect(maddeler[0]?.konular).toContain("kiralarında");
    expect(maddeler[1]?.tur).toBe("AYM kararı");
    expect(maddeler.some((m) => m.baslik.includes("ihale"))).toBe(false);
  });

  it("matches a title word to an open file on this computer", () => {
    const madde = gazeteAyikla(`<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2><a href="a.htm">Kira alacağının tahsili hakkında tebliğ</a>`, "2026-11-21")[0];
    expect(madde).toBeTruthy();
    const ilgili = gundemIlgili(
      { konular: madde?.konular ?? [] },
      [{ kayitNo: "D-0118", konu: "Kira alacağı", tur: "dava", durum: "Derdest" }],
    );
    expect(ilgili).toEqual(["D-0118"]);
  });

  it("reads a windows-1254 issue page before matching section names", () => {
    const harf: Record<string, number> = { Ü: 0xdc, İ: 0xdd, Ş: 0xde, Ğ: 0xd0, Ö: 0xd6, Ç: 0xc7, ü: 0xfc, ı: 0xfd, ş: 0xfe, ğ: 0xf0, ö: 0xf6, ç: 0xe7, Â: 0xc2, "–": 0x96 };
    const bayt: number[] = [];
    const sayfa = `<meta charset="windows-1254"><p>YÜRÜTME VE İDARE BÖLÜMÜ</p><p>YÖNETMELİKLER</p><a href="b.htm">–– Belediye çalışma yönetmeliği</a><p>ATAMA KARARLARI</p><a href="a.htm">Atama kararı</a><p>KURUL KARARLARI</p><a href="d.htm">Kurul kararı örneği</a><p>İLÂN BÖLÜMÜ</p><a href="c.htm">İhale ilanı</a>`;
    for (const ch of sayfa) bayt.push(harf[ch] ?? ch.charCodeAt(0));
    const maddeler = gazeteAyikla(gazeteMetni(Uint8Array.from(bayt)), "2026-11-22");
    expect(maddeler.map((m) => m.baslik)).toEqual(["Belediye çalışma yönetmeliği", "Kurul kararı örneği"]);
  });

  it("names a regulation when the title uses the inflected form", () => {
    const madde = gazeteAyikla(
      `<p>YÜRÜTME VE İDARE BÖLÜMÜ</p><a href="b.htm">Hatay Mustafa Kemal Üniversitesi Ön Lisans ve Lisans Eğitim-Öğretim ve Sınav Yönetmeliği</a>`,
      "2026-11-22",
    )[0];
    expect(madde?.tur).toBe("Yönetmelik");
  });

  it("a published page asks the office relay for the issue page and picks the titles out itself", async () => {
    const adresler: string[] = [];
    const sayfa = btoa("<html><body><p>yok</p></body></html>");
    const getir: typeof fetch = (adres) => {
      adresler.push(String(adres));
      return Promise.resolve(new Response(JSON.stringify({ tarih: "2026-11-20", govde: sayfa })));
    };
    const sonuc = await gazeteGetir("2026-11-22", false, getir);
    expect(adresler).toEqual(["/aktarici/gazete?gun=2026-11-22"]);
    expect(sonuc).toEqual({ ok: true, tarih: "2026-11-20", maddeler: [] });
  });

  it("a page with no relay behind it says the gazette cannot be read there", async () => {
    const yok: typeof fetch = () => Promise.resolve(new Response("{}", { status: 404 }));
    expect(await gazeteGetir("2026-11-22", false, yok)).toEqual({ ok: false, metin: "Resmî Gazete bu sayfada okunamıyor." });
  });
});

describe("gazette item links", () => {
  it("resolves the page's own relative link against that day's issue page", () => {
    const [a, b] = gazeteAyikla(SAYFA, "2026-11-21");
    expect(a?.url).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121-4.htm");
    expect(b?.url).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121-9.htm");
  });
  it("keeps an absolute official link and a root-relative one", () => {
    const m = gazeteAyikla(`<h2>YARGI BÖLÜMÜ</h2><a href="https://www.anayasa.gov.tr/tr/kararlar/x">Anayasa Mahkemesinin birinci kararı</a><a href="/eskiler/2026/11/20261121-7.htm">Anayasa Mahkemesinin ikinci kararı</a>`, "2026-11-21");
    expect(m[0]?.url).toBe("https://www.anayasa.gov.tr/tr/kararlar/x");
    expect(m[1]?.url).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121-7.htm");
  });
  it("a link to some other host is never kept: the item falls back to the day's issue", () => {
    const m = gazeteAyikla(`<h2>YARGI BÖLÜMÜ</h2><a href="https://kotu.example.com/x.htm">Anayasa Mahkemesinin üçüncü kararı</a>`, "2026-11-21");
    expect(m[0]?.url).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121.htm");
  });
  it("resmiBaglanti accepts https on the official hosts only", () => {
    for (const ok of ["https://www.resmigazete.gov.tr/eskiler/2026/11/20261121.htm", "https://resmigazete.gov.tr/x", "https://mevzuat.gov.tr/a", "https://kararlarbilgibankasi.anayasa.gov.tr/BB/2020/1", "https://www.yargitay.gov.tr/k", "https://karararama.danistay.gov.tr/x"]) {
      expect(resmiBaglanti(ok), ok).toBe(ok);
    }
    for (const kotu of ["http://www.resmigazete.gov.tr/x", "javascript:alert(1)", "data:text/html,x", "ftp://www.resmigazete.gov.tr/x", "https://resmigazete.gov.tr.evil.com/x", "https://evilresmigazete.gov.tr/x", "https://user:pw@www.resmigazete.gov.tr/x", "https://www.google.com", "//www.resmigazete.gov.tr/x", "", "bozuk url"]) {
      expect(resmiBaglanti(kotu), kotu).toBeNull();
    }
  });
  it("maddeBaglantisi uses the item's own link, else the day's issue built from its date, else nothing", () => {
    const temel: GazeteMadde = { id: "1", tarih: "2026-11-21", baslik: "x", bolum: "Yargı", tur: "Karar", konular: [] };
    expect(maddeBaglantisi({ ...temel, url: "https://www.anayasa.gov.tr/a" })).toBe("https://www.anayasa.gov.tr/a");
    expect(maddeBaglantisi({ ...temel, url: "https://kotu.example.com/a" })).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121.htm");
    expect(maddeBaglantisi(temel)).toBe("https://www.resmigazete.gov.tr/eskiler/2026/11/20261121.htm");
    expect(maddeBaglantisi({ ...temel, tarih: "bozuk" })).toBeNull();
    expect(maddeBaglantisi({ ...temel, tarih: "2026-13-45" })).toBeNull();
  });
});

describe("2.20 a cut list says how many titles it cut", () => {
  const cok = `<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2>${Array.from({ length: 15 }, (_, i) => `<a href="a${i}.htm">Kira ile ilgili yönetmelik değişikliği numara ${i}</a>`).join("")}`;
  it("counts what is left out of 12 yürütme and 8 yargı titles", () => {
    const a = gazeteAyiklaKesikli(cok, "2026-11-21");
    expect(a.maddeler).toHaveLength(12);
    expect(a.kesilen).toBe(3);
    expect(gazeteAyiklaKesikli(SAYFA, "2026-11-21").kesilen).toBe(0);
  });
  it("the relay path hands the number on", async () => {
    const getir: typeof fetch = () => Promise.resolve(new Response(JSON.stringify({ tarih: "2026-11-21", govde: Buffer.from(cok).toString("base64") })));
    const sonuc = await gazeteGetir("2026-11-21", false, getir);
    expect(sonuc).toMatchObject({ ok: true, kesilen: 3 });
  });
});

describe("19-K-02 Gündem stops crying wolf (titles of 01.12.2026)", () => {
  const SAYFA_1_12 = `<h2>YARGI BÖLÜMÜ</h2>
<a href="a1.htm">Anayasa Mahkemesinin 2025/118 Esas ve 2026/77 Karar Sayılı Kararı</a>
<a href="a2.htm">Anayasa Mahkemesinin Bireysel Başvuruya İlişkin Hak İhlali Kararı</a>
<h2>YÜRÜTME VE İDARE BÖLÜMÜ</h2>
<a href="b1.htm">Kira Sözleşmelerinde Uygulanacak Hukuk Usulü Tebliğde Değişiklik Yapılmasına Dair Tebliğ</a>`;
  const DOSYALAR = [
    { kayitNo: "D-0001", konu: "Hukuk davası", tur: "dava", durum: "Derdest" },
    { kayitNo: "D-0002", konu: "Mahkeme kararının icrası", tur: "dava", durum: "Derdest" },
    { kayitNo: "D-0003", konu: "Anayasa şikayeti", tur: "dava", durum: "Derdest" },
    { kayitNo: "D-0004", konu: "Kira alacağı", tur: "dava", durum: "Derdest" },
  ];
  it("no Constitutional Court line matches a file on a general word", () => {
    const m = gazeteAyikla(SAYFA_1_12, "2026-12-01").filter((x) => x.tur === "AYM kararı");
    expect(m).toHaveLength(2);
    for (const x of m) expect(gundemIlgili({ konular: x.konular }, DOSYALAR)).toEqual([]);
  });
  it("general words are not kept as subject words, a specific one is", () => {
    const k = gazeteAyikla(SAYFA_1_12, "2026-12-01").flatMap((x) => x.konular);
    for (const g of ["mahkemesinin", "anayasa", "kararı", "hukuk", "esas", "değişiklik"]) expect(k, g).not.toContain(g);
    expect(k).toContain("kira");
  });
  it("a rows already stored with general words does not match either (the matcher has the same stop list)", () => {
    expect(gundemIlgili({ konular: ["mahkemesinin", "anayasa", "hukuk", "dava"] }, DOSYALAR)).toEqual([]);
  });
  it("at most three files are named", () => {
    const cok = ["a", "b", "c", "d", "e"].map((_x, i) => ({ kayitNo: `D-10${i}`, konu: "Kira alacağı", tur: "dava", durum: "Derdest" }));
    expect(gundemIlgili({ konular: ["kira"] }, cok)).toHaveLength(3);
  });
});

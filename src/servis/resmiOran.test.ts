import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../alan/hukuk/sorgular";
import type { Getir } from "../google/oauth";
import { metindenAdaylar, mevcutSatirlar, oranOzetiOku, oneriAnahtari, oneriSatirlari, oneriTopluDogrula, type OranOnerisi } from "./resmiOran";
import type { TabloGorunumu } from "./resmiGirdi";

const tablo = (ad: string, satirlar: TabloGorunumu["satirlar"]): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!, durum: "Kayıtlı", satirlar, elle: null, gecmis: [], bozuk: false });
const o = (tablo_: string, a: string, b: number): OranOnerisi => ({ tablo: tablo_, a, b, kaynak: "TCMB EVDS · TP.X" });

describe("resmî oran önerileri", () => {
  const g = [tablo("ticari-avans", [{ a: "2026-06-03", goster: "03.06.2026", b: "48,25" }]), tablo("tufe", [{ a: "2026-09-01", goster: "01.09.2026", b: "3100,00" }]), tablo("yi-ufe", [])];
  it("shows only a newer day or another value for a day the table has", () => {
    const s = oneriSatirlari([o("ticari-avans", "2026-06-03", 48.25), o("ticari-avans", "2027-01-01", 46.5), o("tufe", "2026-09-01", 3100.5), o("tufe", "2026-10-01", 3150.1), o("yi-ufe", "2026-10-01", 4000)], g, new Set());
    expect(s.map((x) => [x.baslik, x.alt, x.komut])).toEqual([
      ["Ticari avans faizi · %46,5", "Yürürlük 01.01.2027 · Kaynak TCMB EVDS", "resmiTabloSatirEkle"],
      ["TÜFE (2003=100) · 3100,50", "Dönem 09.2026 · Kaynak TCMB EVDS", "resmiTabloSatirDuzelt"],
      ["TÜFE (2003=100) · 3150,10", "Dönem 10.2026 · Kaynak TCMB EVDS", "resmiTabloSatirEkle"],
      ["Yİ-ÜFE (2003=100) · 4000,00", "Dönem 10.2026 · Kaynak TCMB EVDS", "resmiTabloSatirEkle"],
    ]);
    expect(s[0]?.girdi).toEqual({ tablo: "ticari-avans", a: "01.01.2027", b: "46,5", kaynak: "TCMB EVDS · TP.X" });
    expect(s[1]?.girdi.eskiA).toBe("2026-09-01");
  });
  it("a set-aside proposal stays hidden until a newer value comes", () => {
    const eski = o("tufe", "2026-10-01", 3150.1);
    const gizli = new Set([oneriAnahtari(eski)]);
    expect(oneriSatirlari([eski], g, gizli)).toEqual([]);
    expect(oneriSatirlari([o("tufe", "2026-11-01", 3200)], g, gizli)).toHaveLength(1);
  });
  it("sends the relay only the tables the service feeds", () => {
    expect(mevcutSatirlar([...g, tablo("aaut", [])])).toEqual({ "ticari-avans": [{ a: "2026-06-03", b: 48.25 }], tufe: [{ a: "2026-09-01", b: 3100 }], "yi-ufe": [] });
  });
});

it("shows the GİB bracket's tax year and removes only the matching approved row", () => {
  const candidate = {tablo:"gelir-vergisi",alan:"1. dilim üst sınırı",a:"2026-01-01",b:190000,kaynak:"GİB · 2026"};
  const previous = {a:"2025 · 1. dilim üst sınırı",goster:"2025",b:"158.000,00"};
  const suggestions = (rows:TabloGorunumu["satirlar"]) => oneriSatirlari([candidate], [tablo(candidate.tablo,rows)],new Set());
  const row = suggestions([previous])[0]!;
  expect(row.girdi.a).toBe("2026 · 1. dilim üst sınırı");
  expect(suggestions([previous,{a:row.girdi.a,b:row.girdi.b,goster:"2026"}])).toHaveLength(0);
});

describe("oranOzetiOku · the read-only summary every member may see (C-3.6)", () => {
  const yanit = (status: number, govde: unknown) => (async () => ({ status, json: async () => govde }) as unknown as Response);
  const istekler: string[] = [];
  const getirYap = (status: number, govde: unknown): Getir => {
    const y = yanit(status, govde);
    return (async (url: string, init?: RequestInit) => {
      istekler.push(`${init?.method ?? "GET"} ${url}`);
      return y();
    }) as unknown as Getir;
  };

  it("reads GET /aktarici/oran/durum and gives the tables with pending counts and the last check", async () => {
    istekler.length = 0;
    const r = await oranOzetiOku(getirYap(200, { ozet: { tablolar: [{ ad: "tufe", bekleyen: 2 }, { ad: "yasal-faiz", bekleyen: 0 }], sonKontrol: "2026-12-01T08:00:00Z" } }));
    expect(r).toEqual({ tablolar: [{ ad: "tufe", bekleyen: 2 }, { ad: "yasal-faiz", bekleyen: 0 }], sonKontrol: "2026-12-01T08:00:00Z" });
    expect(istekler).toEqual(["GET /aktarici/oran/durum"]);
  });

  it("gives null when the relay does not answer, answers without a summary, or fails", async () => {
    expect(await oranOzetiOku(getirYap(403, { ozet: { tablolar: [], sonKontrol: "" } }))).toBeNull();
    expect(await oranOzetiOku(getirYap(200, { acik: true }))).toBeNull();
    expect(await oranOzetiOku((async () => { throw new Error("ağ"); }) as unknown as Getir)).toBeNull();
  });

  it("keeps only well-formed table entries and an empty last check as empty text", async () => {
    const r = await oranOzetiOku(getirYap(200, { ozet: { tablolar: [{ ad: "tufe", bekleyen: 1 }, { ad: 5, bekleyen: 1 }, { ad: "x", bekleyen: "çok" }, null], sonKontrol: null } }));
    expect(r).toEqual({ tablolar: [{ ad: "tufe", bekleyen: 1 }], sonKontrol: "" });
  });

  it("carries no key or control: only table names, counts and the last check", async () => {
    const r = await oranOzetiOku(getirYap(200, { ozet: { tablolar: [], sonKontrol: "x", son4: "abcd", anahtar: "gizli" }, son4: "abcd" }));
    expect(Object.keys(r ?? {}).sort()).toEqual(["sonKontrol", "tablolar"]);
  });
});

describe("metindenAdaylar (19-K-05, moved here from the screen)", () => {
  const yanit = (status: number, govde: unknown): Getir => (async () => ({ status, json: async () => govde }) as unknown as Response) as Getir;
  it("returns only well-formed candidates and posts the table name", async () => {
    let gelen: { url: string; govde: string } | null = null;
    const veri = [{ tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 53919.68 }, kaynakMetni: "tavan 53.919,68", kaynakAdresi: "https://x" }, { tablo: "x", satir: { a: 1, b: "?" } }];
    const g = (async (url: string, init?: RequestInit) => {
      gelen = { url, govde: String(init?.body) };
      return { status: 200, json: async () => veri } as unknown as Response;
    }) as unknown as Getir;
    const s = await metindenAdaylar(g, "kidem-tavani");
    expect(s).toEqual([{ tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 53919.68 }, kaynakMetni: "tavan 53.919,68", kaynakAdresi: "https://x" }]);
    expect(gelen).toEqual({ url: "/aktarici/oran/metinden-adaylar", govde: JSON.stringify({ tablo: "kidem-tavani" }) });
  });
  it("null when the relay does not answer well; empty list is kept as empty", async () => {
    expect(await metindenAdaylar(yanit(403, {}), "t")).toBeNull();
    expect(await metindenAdaylar(yanit(200, { x: 1 }), "t")).toBeNull();
    expect(await metindenAdaylar(yanit(200, []), "t")).toEqual([]);
    expect(await metindenAdaylar((async () => { throw new Error("ağ"); }) as unknown as Getir, "t")).toBeNull();
  });
});

describe("20-K-13: many proposals checked against one reading of the relay", () => {
  const gorunum = [tablo("ticari-avans", [{ a: "2026-06-03", goster: "03.06.2026", b: "48,25" }])];
  const onerilerSunucu = [o("ticari-avans", "2027-01-01", 46.5), o("ticari-avans", "2027-04-01", 45)];
  const getir = (() => {
    getirSayisi.n += 1;
    return Promise.resolve(new Response(JSON.stringify({ acik: true, oneriler: onerilerSunucu, hata: null }), { status: 200 }));
  }) as unknown as Getir;
  const getirSayisi = { n: 0 };

  it("one read of the relay; the ones that still stand are valid, the others wait with the reason", async () => {
    const satirlar = oneriSatirlari([...onerilerSunucu, o("ticari-avans", "2027-07-01", 44)], gorunum, new Set());
    const r = await oneriTopluDogrula(getir, satirlar);
    expect(getirSayisi.n).toBe(1);
    expect(r.gecerli.map((x) => x.girdi.a)).toEqual(["01.01.2027", "01.04.2027"]);
    expect(r.bekleyen).toHaveLength(1);
    expect(r.bekleyen[0]?.neden).toContain("Öneri değişti");
  });

  it("no answer from the relay: nothing is valid, each waits and says why", async () => {
    const yok = (() => Promise.resolve(new Response("", { status: 503 }))) as unknown as Getir;
    const r = await oneriTopluDogrula(yok, oneriSatirlari(onerilerSunucu, gorunum, new Set()));
    expect(r.gecerli).toEqual([]);
    expect(r.bekleyen).toHaveLength(2);
  });
});

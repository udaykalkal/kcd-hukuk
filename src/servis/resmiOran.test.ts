import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../alan/hukuk/sorgular";
import { mevcutSatirlar, oneriAnahtari, oneriSatirlari, type OranOnerisi } from "./resmiOran";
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

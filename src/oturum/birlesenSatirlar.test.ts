import { describe, expect, it } from "vitest";
import { muvekkileGore, satirlar as maliSatirlari } from "../alan/mali/sorgular";
import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import { eslesmemisListesi } from "./eslesmemisVeri";
import { gelirVeriKur, masrafVeriKur, muvekkilMalisi } from "./maliVeri";
import { maliGirdisi } from "./maliPano";
import veri from "./sahteOfis.json";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

/** Rows that still carry the number or name of a merged müvekkil (the live ledger is never written) are read under the record it went into. */
type Izgara = Record<string, Deger[][]>;
const dosyalar = veri as unknown as Record<string, { ad: string; sekmeler: Izgara; idler: Record<string, number> }>;

const MUV = [
  { "KCD NO": "M-0081", "AD / UNVAN": "Aylin Kaya", DURUM: "Birleştirildi", NOTLAR: "→ M-0249 ile birleştirildi (25.11.2026, AY)" },
  { "KCD NO": "M-0249", "AD / UNVAN": "Aylin Kaya Ltd.", DURUM: "Aktif", "DİĞER ADLAR": "Aylin Kaya" },
  { "KCD NO": "M-0300", "AD / UNVAN": "Zincir Son", DURUM: "Aktif" },
  { "KCD NO": "M-0301", "AD / UNVAN": "Zincir Orta", DURUM: "Birleştirildi", NOTLAR: "→ M-0300 ile birleştirildi (25.11.2026, AY)" },
  { "KCD NO": "M-0302", "AD / UNVAN": "Zincir Ilk", DURUM: "Birleştirildi", NOTLAR: "→ M-0301 ile birleştirildi (25.11.2026, AY)" },
];
const T = (no: string, mno: string, net: string) => ({ "KCD NO": no, "TARİH": "05.03.2026", "MÜVEKKİL": "x", "MÜVEKKİL NO": mno, "NET (TL)": net, DURUM: "Geçerli" });
const TAHSILAT = [T("T-0001", "M-0081", "1.000,00"), T("T-0002", "M-0249", "200,00"), T("T-0003", "M-0302", "50,00")];
const MASRAF = [{ "KCD NO": "X-0001", "TARİH": "01.03.2026", "MÜVEKKİL NO": "M-0081", GİDER: "70,00", "TAHSİL EDİLECEK": "Müvekkil", DURUM: "Geçerli" }];

function tohumla(s: SahteSheets): SahteSheets {
  const koy = (id: string, sekme: string, satirlar: Record<string, string>[]) => {
    const d = dosyalar[id];
    const bas = d?.sekmeler[sekme]?.[0];
    if (!d || !bas) throw new Error(sekme);
    s.dosyaKur(id, d.ad, { ...d.sekmeler, [sekme]: [bas, ...satirlar.map((r) => bas.map((b) => r[String(b)] ?? ""))] }, { sekmeIdleri: d.idler });
  };
  const d = dosyalar[SAHTE_DOSYA.muvekkil as string];
  const bas = [...(d?.sekmeler["MÜVEKKİLLER"]?.[0] ?? []), "NOTLAR", "DİĞER ADLAR"];
  const eski = (d?.sekmeler["MÜVEKKİLLER"]?.slice(1) ?? []).map((r) => [...r, "", ""]);
  if (d) s.dosyaKur(SAHTE_DOSYA.muvekkil as string, d.ad, { ...d.sekmeler, "MÜVEKKİLLER": [bas, ...eski, ...MUV.map((r) => bas.map((b) => (r as Record<string, string>)[String(b)] ?? ""))] }, { sekmeIdleri: d.idler });
  koy(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar", TAHSILAT);
  koy(SAHTE_DOSYA.masraf as string, "MASRAF DEFTERİ", MASRAF);
  return s;
}

const SEC = { simdi: "2026-11-25" };

describe("rows of a merged müvekkil are read under the one it went into", () => {
  it("Mali: the merged record is not listed, its rows count under the survivor, chains resolve", async () => {
    const { o } = await kur({}, tohumla);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    expect(g.muvekkiller.map((x) => x.no)).not.toContain("M-0081");
    expect(g.muvekkiller.map((x) => x.no)).not.toContain("M-0302");
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0001")?.muvekkilNo).toBe("M-0249");
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0003")?.muvekkilNo).toBe("M-0300");
    expect(g.masraflar.find((x) => x.kayitNo === "X-0001")?.muvekkilNo).toBe("M-0249");
    const kisi = muvekkileGore(g, SEC).satirlar.find((x) => x.anahtar === "M-0249");
    expect(kisi).toMatchObject({ tahsilat: { TRY: 120000 }, masraf: 7000 });
    expect(maliSatirlari(g, SEC, { hedef: "tahsilat", muvekkil: "M-0249" }).map((x) => x.kayitNo).sort()).toEqual(["T-0001", "T-0002"]);
  });

  it("Eşleşmemiş and the Müvekkil page read the same", async () => {
    const { o } = await kur({}, tohumla);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    // tied rows are not "unmatched"
    expect(eslesmemisListesi(m)?.toplamSatir).toBe(0);
    expect(gelirVeriKur(m).tahsilatlar.find((x) => x.kayitNo === "T-0001")?.muvekkilNo).toBe("M-0249");
    expect(masrafVeriKur(m)?.defter.kayitlar.find((x) => x.kayitNo === "X-0001")?.alanlar.muvekkilNo?.deger).toEqual(["M-0249"]);
    const mm = muvekkilMalisi(m, "M-0249", "2026-11-25");
    expect(mm?.tahsilatlar.map((x) => x.kayitNo).sort()).toEqual(["T-0001", "T-0002"]);
    expect(mm?.masraf?.satirlar.map((x) => x.kayitNo)).toEqual(["X-0001"]);
    expect(mm?.ekstre.gider.map((x) => x.kayitNo)).toEqual(["X-0001"]);
    // the merged record itself holds nothing
    expect(muvekkilMalisi(m, "M-0081", "2026-11-25")?.tahsilatlar).toEqual([]);
  });
});

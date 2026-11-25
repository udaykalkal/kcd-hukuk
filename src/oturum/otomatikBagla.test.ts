import { describe, expect, it } from "vitest";
import { maliOzet, muvekkileGore, satirlar as maliSatirlari } from "../alan/mali/sorgular";
import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import { eslesmemisListesi } from "./eslesmemisVeri";
import { gelirVeriKur, masrafVeriKur, muvekkilMalisi } from "./maliVeri";
import { maliGirdisi } from "./maliPano";
import veri from "./sahteOfis.json";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

/** docs/VERITABANI.md §8.2d: a name that fits exactly one client is tied by the program in every reading, without writing the sheet. */
type Izgara = Record<string, Deger[][]>;
const dosyalar = veri as unknown as Record<string, { ad: string; sekmeler: Izgara; idler: Record<string, number> }>;

const MUV = [
  { "KCD NO": "M-0092", "AD / UNVAN": "BORSAN CNC SANAYİ", DURUM: "Aktif", "BÜRO": "KCD", "SORUMLU AVUKAT": "AY" },
  { "KCD NO": "M-0001", "AD / UNVAN": "MEHMET CENGİZ YILMAZ", DURUM: "Aktif" },
  { "KCD NO": "M-0081", "AD / UNVAN": "APS Teknoloji Ltd. Şti.", DURUM: "Aktif" },
  { "KCD NO": "M-0249", "AD / UNVAN": "APS Teknoloji A.Ş.", DURUM: "Aktif" },
  { "KCD NO": "M-0095", "AD / UNVAN": "HAKSAN MAKİNA", DURUM: "Aktif" },
];
const T = (no: string, muv: string, net: string, ek: Record<string, string> = {}) => ({ "KCD NO": no, "TARİH": "05.03.2026", "MÜVEKKİL": muv, "NET (TL)": net, DURUM: "Geçerli", ...ek });
const TAHSILAT = [T("T-0001", "Borsan", "1.000,00"), T("T-0002", "Cengiz", "200,00"), T("T-0003", "APS", "300,00"), T("T-0004", "Haksan; Zorkaya", "400,00"), T("T-0005", "", "500,00", { "MÜVEKKİL NO": "M-0001" }), T("T-0006", "Kurgu Ltd", "600,00")];
const MASRAF = [
  { "KCD NO": "X-0001", "TARİH": "01.03.2026", "MÜVEKKİL": "Borsan", GİDER: "70,00", "TAHSİL EDİLECEK": "Müvekkil", DURUM: "Geçerli" },
  { "KCD NO": "X-0002", "TARİH": "01.03.2026", "MÜVEKKİL": "Cengiz", GİDER: "10,00", "TAHSİL EDİLECEK": "Müvekkil", DURUM: "Geçerli" },
];

function tohumla(s: SahteSheets): SahteSheets {
  const koy = (id: string, sekme: string, satirlar: Record<string, string>[]) => {
    const d = dosyalar[id];
    const bas = d?.sekmeler[sekme]?.[0];
    if (!d || !bas) throw new Error(sekme);
    s.dosyaKur(id, d.ad, { ...d.sekmeler, [sekme]: [bas, ...satirlar.map((r) => bas.map((b) => r[String(b)] ?? ""))] }, { sekmeIdleri: d.idler });
  };
  const eski = dosyalar[SAHTE_DOSYA.muvekkil as string]?.sekmeler["MÜVEKKİLLER"]?.slice(1) ?? [];
  const bas = dosyalar[SAHTE_DOSYA.muvekkil as string]?.sekmeler["MÜVEKKİLLER"]?.[0] ?? [];
  const d = dosyalar[SAHTE_DOSYA.muvekkil as string];
  if (d) s.dosyaKur(SAHTE_DOSYA.muvekkil as string, d.ad, { ...d.sekmeler, "MÜVEKKİLLER": [bas, ...eski, ...MUV.map((r) => bas.map((b) => (r as Record<string, string>)[String(b)] ?? ""))] }, { sekmeIdleri: d.idler });
  koy(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar", TAHSILAT);
  koy(SAHTE_DOSYA.masraf as string, "MASRAF DEFTERİ", MASRAF);
  return s;
}

const SEC = { simdi: "2026-11-25" };

describe("the program's reading of rows without a müvekkil number", () => {
  it("the list holds the truly unmatched; the tied rows count under their müvekkil in every figure, the sheet untouched", async () => {
    const { o, sheets } = await kur({}, tohumla);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const before = JSON.stringify(sheets.hucreler(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar"));

    const l = eslesmemisListesi(m);
    expect(l?.turler.tahsilat?.gruplar.map((g) => g.etiket).sort()).toEqual(["Cengiz", "Haksan; Zorkaya"]);
    expect(l?.turler.masraf?.gruplar.map((g) => g.etiket)).toEqual(["Cengiz"]);
    expect(l?.toplamSatir).toBe(3);
    expect(l?.otomatik.tahsilat?.gruplar.map((g) => [g.etiket, g.muvekkilNo]).sort()).toEqual([["APS", "M-0081"], ["Borsan", "M-0092"]]);
    expect(l?.otomatikSatir).toBe(3);

    const g = maliGirdisi(m);
    const t1 = g.tahsilatlar.find((x) => x.kayitNo === "T-0001");
    expect(t1).toMatchObject({ muvekkilNo: "M-0092", eslesme: { yol: "kesin_oneri" } });
    expect(typeof t1?.eslesme?.neden).toBe("string");
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0005")?.eslesme).toBeUndefined();
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0002")?.muvekkilNo).toBe("");
    expect(g.masraflar.find((x) => x.kayitNo === "X-0001")).toMatchObject({ muvekkilNo: "M-0092", eslesme: { yol: "kesin_oneri" } });

    const ozet = maliOzet(g, SEC);
    // Cengiz (200) and "Haksan; Zorkaya" (400) stay unmatched; Borsan and APS are tied; Kurgu Ltd is an exact name
    expect(ozet.eslesmemis).toMatchObject({ adet: 2, tutar: { TRY: 60000 }, masrafAdet: 1, masrafGider: 1000 });
    const borsan = muvekkileGore(g, SEC).satirlar.find((x) => x.anahtar === "M-0092");
    expect(borsan).toMatchObject({ tahsilat: { TRY: 100000 }, masraf: 7000 });
    expect(maliSatirlari(g, SEC, { hedef: "tahsilat", muvekkil: "M-0081" }).map((x) => x.kayitNo)).toEqual(["T-0003"]);

    // the Müvekkil page and its ekstre, the gelir queries and the masraf ledger read the same
    const mm = muvekkilMalisi(m, "M-0092", "2026-11-25");
    expect(mm?.ekstre.tahsilat.map((x) => x.kayitNo)).toEqual(["T-0001"]);
    expect(mm?.ekstre.gider.map((x) => x.kayitNo)).toEqual(["X-0001"]);
    expect(mm?.masraf?.satirlar.map((x) => x.kayitNo)).toEqual(["X-0001"]);
    expect(mm?.tahsilatlar.map((x) => x.kayitNo)).toEqual(["T-0001"]);
    expect(gelirVeriKur(m).tahsilatlar.find((x) => x.kayitNo === "T-0003")?.muvekkilNo).toBe("M-0081");
    expect(masrafVeriKur(m)?.defter.kayitlar.find((x) => x.kayitNo === "X-0001")?.alanlar.muvekkilNo?.deger).toEqual(["M-0092"]);

    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar"))).toBe(before);
  });

  it("a rejected pair goes back to the unmatched list and is not tied again", async () => {
    const { o } = await kur({}, tohumla);
    const y = await o.komut("ayarYaz", { komutId: "r1", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["borsan|M-0092"]) });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const l = eslesmemisListesi(m);
    expect(l?.turler.tahsilat?.gruplar.map((g) => g.etiket)).toContain("Borsan");
    expect(l?.otomatik.tahsilat?.gruplar.map((g) => g.etiket)).toEqual(["APS"]);
    expect(maliGirdisi(m).tahsilatlar.find((x) => x.kayitNo === "T-0001")?.muvekkilNo).toBe("");
    // the stored key is a known setting, not a "tanınmayan ayar" in the connection file's report
    expect(m.baglantiSorunlari.some((x) => x.tur === "taninmayan_ayar")).toBe(false);
  });

  it("\"Doğru\": writing MÜVEKKİL NO makes it an ordinary tie and the group leaves the automatic list", async () => {
    const { o, sheets } = await kur({}, tohumla);
    const y = await o.komut("kayitMuvekkileBagla", { komutId: "d1", tur: "tahsilat", kayitNolar: ["T-0001"], muvekkil: "M-0092" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    expect(eslesmemisListesi(m)?.otomatik.tahsilat?.gruplar.map((g) => g.etiket)).toEqual(["APS"]);
    const t = maliGirdisi(m).tahsilatlar.find((x) => x.kayitNo === "T-0001");
    expect(t).toMatchObject({ muvekkilNo: "M-0092" });
    expect(t?.eslesme).toBeUndefined();
    expect(JSON.stringify(sheets.hucreler(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar"))).toContain("M-0092");
  });
});

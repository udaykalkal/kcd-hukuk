import { describe, expect, it } from "vitest";
import { ANLASMA_ALAN, TAKSIT_ALAN } from "../sema/gelir";
import { GOREV_ALAN } from "../sema/kayitlar";
import { DAVA_ALAN, MUVEKKIL_ALAN } from "../sema/listeler";
import { SILINEN_ALAN } from "../sema/silinen";
import { degerOku } from "./deger";
import { emekliNumaralar, kayitlariOku } from "./oku";

const BASLIK = ["KCD NO", "MÜVEKKİL", "DURUM", "KAPANIŞ TARİHİ", "DAVA DEĞERİ", "SURELİ İŞ"];

describe("heading row and identity", () => {
  it("reads rows by heading, not by column order, and keeps the sheet row", () => {
    const s = kayitlariOku([["DURUM", "KCD NO", "MÜVEKKİL"], ["Derdest", "D-0001", "Ada"]], DAVA_ALAN);
    expect(s.tabloSaltOkunur).toBe(false);
    expect(s.kayitlar).toHaveLength(1);
    const k = s.kayitlar[0];
    expect(k?.kayitNo).toBe("D-0001");
    expect(k?.satir).toBe(2);
    expect(k?.alanlar.durum?.deger).toBe("Derdest");
    expect(k?.alanlar.muvekkil?.deger).toBe("Ada");
  });

  it("finds the kayıt no under its alias when the office has no büro word", () => {
    const s = kayitlariOku([["KAYIT NO", "MÜVEKKİL"], ["D-0001", "Ada"]], DAVA_ALAN);
    expect(s.kayitlar[0]?.kayitNo).toBe("D-0001");
  });

  it("starts at the heading row and first data row the connection file names", () => {
    const grid = [["KVKK uyarısı"], ["KCD NO", "KİM", "NOT"], ["N-0001-abc", "DA1", "merhaba"]];
    const s = kayitlariOku(grid, [
      { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo" },
      { alan: "kim", basliklar: ["KİM"], tur: "metin" },
      { alan: "not", basliklar: ["NOT"], tur: "metin" },
    ], { baslikSatiri: 2 });
    expect(s.kayitlar.map((k) => [k.kayitNo, k.satir])).toEqual([["N-0001-abc", 3]]);
  });

  it("canonicalises the spelling of a kayıt no", () => {
    const s = kayitlariOku([["KCD NO"], ["  g-0124-K7Z "]], GOREV_ALAN);
    expect(s.kayitlar[0]?.kayitNo).toBe("G-0124-k7z");
  });

  it("keeps an older hand-typed number as typed and never renumbers it", () => {
    const s = kayitlariOku([["KCD NO"], ["S-0001"], ["OZ-D-0118"]], GOREV_ALAN);
    expect(s.kayitlar.map((k) => k.kayitNo)).toEqual(["S-0001", "OZ-D-0118"]);
  });

  it("makes the tab read-only and yields no records when the kayıt-no heading is missing", () => {
    const s = kayitlariOku([["MÜVEKKİL", "DURUM"], ["Ada", "Derdest"]], DAVA_ALAN);
    expect(s.tabloSaltOkunur).toBe(true);
    expect(s.kayitlar).toEqual([]);
    expect(s.sorunlar).toEqual([{ tur: "kayit_basligi_yok" }]);
  });

  it("makes the tab read-only for a duplicate heading but still shows the rows", () => {
    const s = kayitlariOku([["KCD NO", "DURUM", "DURUM"], ["D-0001", "Derdest", "Kapandı"]], DAVA_ALAN);
    expect(s.tabloSaltOkunur).toBe(true);
    expect(s.sorunlar).toEqual([{ tur: "baslik_yinelenen", basliklar: ["DURUM"] }]);
    expect(s.kayitlar[0]?.alanlar.durum?.deger).toBe("Derdest");
    expect(s.kayitlar[0]?.saltOkunur).toBe(true);
    expect(s.kayitlar[0]?.nedenler).toEqual(["tablo"]);
  });

  it("treats two columns that mean the same field as a duplicate", () => {
    const s = kayitlariOku([["KCD NO", "KAYIT NO"], ["D-0001", "D-0001"]], DAVA_ALAN);
    expect(s.tabloSaltOkunur).toBe(true);
  });

  it("does not call a per-büro heading family missing", () => {
    const s = kayitlariOku([["MÜVEKKİL NO", "AD / UNVAN"], ["M-0001", "Ada"]], MUVEKKIL_ALAN);
    expect(s.eksikAlanlar).not.toContain("buroKlasoru");
    expect(s.eksikAlanlar).toContain("telefon");
  });

  it("lists columns without a field and fields without a column, without inventing either", () => {
    const s = kayitlariOku([["KCD NO", "OFİSİN KENDİ SÜTUNU"], ["D-0001", "x"]], DAVA_ALAN);
    expect(s.bilinmeyenSutunlar).toEqual([{ sutun: 1, baslik: "OFİSİN KENDİ SÜTUNU" }]);
    expect(s.eksikAlanlar).toContain("durum");
    expect(s.eksikAlanlar).not.toContain("kayit");
  });
});

describe("rows", () => {
  it("skips blank rows and placeholder-only rows", () => {
    const s = kayitlariOku([["KCD NO", "MÜVEKKİL"], ["", ""], ["-", "—"], ["  ", null], ["D-0001", "Ada"]], DAVA_ALAN);
    expect(s.kayitlar.map((k) => k.satir)).toEqual([5]);
    expect(s.sorunlar).toEqual([]);
  });

  it("reports a row with data but no number as an inbox item, not a record", () => {
    const s = kayitlariOku([["KCD NO", "MÜVEKKİL"], ["", "Ada"], ["D-0002", "Veli"]], DAVA_ALAN);
    expect(s.kayitlar.map((k) => k.kayitNo)).toEqual(["D-0002"]);
    expect(s.sorunlar).toEqual([{ tur: "numarasiz_satir", satir: 2 }]);
  });

  it("makes every row of a duplicate number read-only with one inbox item", () => {
    const s = kayitlariOku([["KCD NO", "MÜVEKKİL"], ["D-0001", "Ada"], ["D-0002", "Veli"], ["d-0001", "Ayşe"]], DAVA_ALAN);
    expect(s.kayitlar.map((k) => k.saltOkunur)).toEqual([true, false, true]);
    expect(s.sorunlar).toEqual([{ tur: "kayit_no_yinelenen", kayitNo: "D-0001", satirlar: [2, 4] }]);
  });

  it("allows a repeated number in an append-only log", () => {
    const s = kayitlariOku([["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"], ["01.01.2026", "DA1", "Yanlış", "DAVALAR", 5, "D-0001", "x"], ["02.01.2026", "DA1", "Yanlış", "DAVALAR", 5, "D-0001", "x"]], SILINEN_ALAN, { tekil: false });
    expect(s.kayitlar).toHaveLength(2);
    expect(s.sorunlar).toEqual([]);
  });

  it("collects the retired numbers of a SİLİNENLER tab, case-folded", () => {
    const s = kayitlariOku([["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"], ["01.01.2026", "DA1", "x", "DAVALAR", 5, "d-0007", "x"]], SILINEN_ALAN, { tekil: false });
    expect(emekliNumaralar(s, "kayit")).toEqual(new Set(["D-0007"]));
  });

  it("identifies a TAKSİTLER row by agreement and instalment number", () => {
    const s = kayitlariOku([["ANLAŞMA NO", "TAKSİT NO", "VADE", "TUTAR", "DURUM", "TAHSİLAT NO"], ["A-0003-k2p", 2, "15.12.2026", "1.250,50", "Bekliyor", ""]], TAKSIT_ALAN, { bilesik: ["anlasma", "taksit"] });
    expect(s.kayitlar[0]?.kayitNo).toBe("A-0003-k2p/2");
    expect(s.kayitlar[0]?.alanlar.tutar?.deger).toBe(125050);
    expect(s.kayitlar[0]?.alanlar.vade?.deger).toBe("2026-12-15");
  });

  it("makes a TAKSİTLER row without its instalment number an inbox item", () => {
    const s = kayitlariOku([["ANLAŞMA NO", "TAKSİT NO"], ["A-0003-k2p", ""]], TAKSIT_ALAN, { bilesik: ["anlasma", "taksit"] });
    expect(s.kayitlar).toEqual([]);
    expect(s.sorunlar).toEqual([{ tur: "numarasiz_satir", satir: 2 }]);
  });
});

describe("values by type", () => {
  it("reads money exactly and refuses a third decimal", () => {
    expect(degerOku("para", "1.250,50")).toMatchObject({ deger: 125050, ok: true });
    expect(degerOku("para", 1250.5)).toMatchObject({ deger: 125050, ok: true });
    expect(degerOku("para", "12,345")).toMatchObject({ deger: "12,345", ok: false });
    expect(degerOku("para", "yaklaşık 100")).toMatchObject({ ok: false });
  });

  it("reads dates from text and from a sheet serial, and refuses an impossible day", () => {
    expect(degerOku("tarih", "22.11.2026")).toMatchObject({ deger: "2026-11-22", ok: true });
    expect(degerOku("tarih", 46348)).toMatchObject({ ok: true });
    expect(degerOku("tarih", "31.02.2026")).toMatchObject({ ok: false });
  });

  it("reads a time and a date-time", () => {
    expect(degerOku("saat", "9:30")).toMatchObject({ deger: "09:30", ok: true });
    expect(degerOku("tarihSaat", "22.11.2026 10:42")).toMatchObject({ deger: "2026-11-22T10:42", ok: true });
    expect(degerOku("tarihSaat", "dün")).toMatchObject({ ok: false });
  });

  it("reads Evet and Hayır, and blank as empty", () => {
    expect(degerOku("evetHayir", "Evet")).toMatchObject({ deger: true });
    expect(degerOku("evetHayir", "h")).toMatchObject({ deger: false });
    expect(degerOku("evetHayir", "")).toMatchObject({ deger: null, ok: true });
    expect(degerOku("evetHayir", "belki")).toMatchObject({ ok: false });
  });

  it("reads one or several linked kayıt nos, main client first", () => {
    expect(degerOku("bag:M", "M-0037")).toMatchObject({ deger: ["M-0037"], ok: true });
    expect(degerOku("bag:M", "M-0037; m-0038")).toMatchObject({ deger: ["M-0037", "M-0038"], ok: true });
    expect(degerOku("bag:D", "D-0001,\nD-0002-abc")).toMatchObject({ deger: ["D-0001", "D-0002-abc"], ok: true });
    expect(degerOku("bag:M", "Ayşe Hanım")).toMatchObject({ ok: false });
    expect(degerOku("bag:M", "M-0037; Ali")).toMatchObject({ ok: false });
  });

  it("reads a dosya linked to two clients without a problem", () => {
    const s = kayitlariOku([["KCD NO", "MÜVEKKİL NO"], ["D-0001", "M-0037; M-0038"]], DAVA_ALAN);
    expect(s.sorunlar).toEqual([]);
    expect(s.kayitlar[0]?.alanlar.muvekkilNo?.deger).toEqual(["M-0037", "M-0038"]);
  });

  it("splits a multiple choice on +", () => {
    expect(degerOku("coklu", "KCD + AYH")).toMatchObject({ deger: ["KCD", "AYH"] });
  });

  it("treats the office's placeholders as empty", () => {
    for (const p of ["-", "—", "N/A", "#N/A", "  "]) expect(degerOku("metin", p)).toMatchObject({ deger: null, ok: true });
  });

  it("reads JSON as an object and other text as a plain string", () => {
    expect(degerOku("json", '{"a":1}')).toMatchObject({ deger: { a: 1 } });
    expect(degerOku("json", "düz metin")).toMatchObject({ deger: "düz metin", ok: true });
  });

  it("never parses a text starting with = as anything but text", () => {
    expect(degerOku("metin", "=1+1")).toMatchObject({ deger: "=1+1" });
  });

  it("flags an unreadable value as an inbox item naming the field, never the value", () => {
    const s = kayitlariOku([["KCD NO", "DAVA DEĞERİ"], ["D-0001", "çok para"]], DAVA_ALAN);
    expect(s.sorunlar).toEqual([{ tur: "deger_okunamadi", satir: 2, kayitNo: "D-0001", alan: "davaDegeri" }]);
    expect(JSON.stringify(s.sorunlar)).not.toContain("çok para");
    expect(s.kayitlar[0]?.alanlar.davaDegeri).toMatchObject({ ham: "çok para", ok: false });
  });

  it("keeps a number cell as a number", () => {
    const s = kayitlariOku([["KCD NO", "DAVA DEĞERİ"], ["D-0001", 2500]], DAVA_ALAN);
    expect(s.kayitlar[0]?.alanlar.davaDegeri).toMatchObject({ deger: 250000, ok: true });
  });
});

describe("AYRINTI", () => {
  const BAS = ["KCD NO", "GÖREV", "AYRINTI"];
  it("reads a JSON object", () => {
    const s = kayitlariOku([BAS, ["G-0001-abc", "x", '{"_no":"G-0001-abc","a":1}']], GOREV_ALAN);
    expect(s.kayitlar[0]?.saltOkunur).toBe(false);
    expect(s.kayitlar[0]?.alanlar.ayrinti?.deger).toEqual({ _no: "G-0001-abc", a: 1 });
  });

  it("makes the row read-only when a sort left _no behind", () => {
    const s = kayitlariOku([BAS, ["G-0002-abc", "x", '{"_no":"G-0001-abc"}']], GOREV_ALAN);
    expect(s.kayitlar[0]?.nedenler).toEqual(["ayrinti_no_uyusmuyor"]);
    expect(s.sorunlar).toEqual([{ tur: "ayrinti_no_uyusmuyor", satir: 2, kayitNo: "G-0002-abc" }]);
  });

  it("compares _no with the kayıt no case-insensitively", () => {
    const s = kayitlariOku([BAS, ["G-0002-abc", "x", '{"_no":"g-0002-ABC"}']], GOREV_ALAN);
    expect(s.kayitlar[0]?.saltOkunur).toBe(false);
  });

  it("makes the row read-only when the cell is not a JSON object", () => {
    const s = kayitlariOku([BAS, ["G-0003-abc", "x", "bozuk {"], ["G-0004-abc", "x", "[1,2]"]], GOREV_ALAN);
    expect(s.kayitlar.map((k) => k.nedenler)).toEqual([["ayrinti_bozuk"], ["ayrinti_bozuk"]]);
  });
});

describe("other shapes the office uses", () => {
  it("reads a client row and an agreement row by their own schemas", () => {
    const m = kayitlariOku([["MÜVEKKİL NO", "MÜVEKKİL"], ["M-0007", "Ada"]], MUVEKKIL_ALAN);
    expect(m.kayitlar[0]?.kayitNo).toBe("M-0007");
    const a = kayitlariOku([["KCD NO", "TUTAR"], ["A-0001-abc", "5.000,00"]], ANLASMA_ALAN);
    expect(a.kayitlar[0]?.alanlar.tutar?.deger).toBe(500000);
  });

  it("returns an empty, read-only result for a tab with no heading row", () => {
    const s = kayitlariOku([], DAVA_ALAN);
    expect(s.tabloSaltOkunur).toBe(true);
    expect(s.kayitlar).toEqual([]);
  });

  it("is pure: the same grid gives the same answer and the input is untouched", () => {
    const g = [BASLIK, ["D-0001", "Ada", "Derdest", "", "", ""]];
    const kopya = JSON.stringify(g);
    expect(kayitlariOku(g, DAVA_ALAN)).toEqual(kayitlariOku(g, DAVA_ALAN));
    expect(JSON.stringify(g)).toBe(kopya);
  });
});

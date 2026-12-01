import { describe, expect, it } from "vitest";
import { takvimSahte, type SahteTakvim } from "../google/takvim.sahte";
import { sureGorunum } from "./sureGorunum";
import { bugunVeriKur } from "../oturum/bugunVeri";
import { ofisFotografi } from "../oturum/ortak";
import { SAHTE_DOSYA } from "../oturum/sahteOfis";
import { kur, type Kurulum } from "../oturum/sahteKur";

/** A kayıt whose number is in SİLİNENLER (undone, cancelled) is gone everywhere, its calendar entry too. */
const UYG = SAHTE_DOSYA.uygulama as string;
const DOSYA = SAHTE_DOSYA.dosya as string;
const DUR = SAHTE_DOSYA.durusma as string;
const TAKVIMLER = ["kcdgorev@group.calendar.example.test", "kcd.durusma@example.test", "ayh@group.calendar.example.test"];

const olaylar = (t: SahteTakvim): string[] => TAKVIMLER.flatMap((id) => t.olaylar(id)).map((o) => o.baslik).sort();
const sutun = (g: string[][], ad: string): string[] => {
  const b = g.findIndex((r) => r.includes(ad));
  return g.slice(b + 1).map((r) => String(r[(g[b] ?? []).indexOf(ad)] ?? ""));
};
const hucre = (k: Kurulum, dosya: string, sekme: string, no: string, alan: string): string => {
  const g = k.sheets.hucreler(dosya, sekme) as string[][];
  return sutun(g, alan)[sutun(g, "KCD NO").indexOf(no)] ?? "";
};
const ac = (takvim: SahteTakvim, simdi?: string) => kur({}, undefined, { takvim, ...(simdi ? { simdi } : {}) });
/** A new session over the same office, as after a reload: nothing is remembered but what is stored. */
const yenidenAc = async (a: Kurulum, takvim: SahteTakvim, simdi?: string): Promise<Kurulum> => ({ ...(await kur({}, () => a.sheets, { takvim, ...(simdi ? { simdi } : {}) })), sheets: a.sheets });

const SURE = { kaynak: "elle", dosya: "D-0119", neden: "Elle", takvim: "ekle" } as const;
const sureEkle = (k: Kurulum, komutId: string, baslik: string, sonGun: string) => k.o.komut("sureBelirle", { komutId, ...SURE, baslik, sonGun });
const sureNo = (k: Kurulum, baslik: string): string => {
  const g = k.sheets.hucreler(UYG, "SÜRELER") as string[][];
  return sutun(g, "KCD NO")[sutun(g, "SÜRE TÜRÜ").indexOf(baslik)] ?? "";
};
const gorunum = (k: Kurulum) => {
  const o = ofisFotografi(k.o.al().magaza);
  return sureGorunum(o?.sureler, "D-0119", "2026-11-23", hucre(k, DOSYA, "DAVALAR", "D-0119", "SÜRELİ İŞ"), null, "dava", o?.geriAlinanSureler);
};

describe("an undone süre", () => {
  it("leaves the file block, the morning data and the calendar; every command refuses it", async () => {
    const tk = takvimSahte();
    const k = await ac(tk);
    expect((await sureEkle(k, "s1", "GERIALINAN", "2026-12-01")).yanit.durum).toBe("yazildi");
    const no = sureNo(k, "GERIALINAN");
    expect(olaylar(tk).join()).toContain("GERIALINAN");
    expect((await k.o.geriAl("s1")).durum).toBe("yazildi");

    expect(olaylar(tk)).toEqual([]);
    expect(gorunum(k).acik).toEqual([]);
    expect(gorunum(k).cumle).toBe("");
    expect(ofisFotografi(k.o.al().magaza)?.sureler?.flat()).not.toContain(no);
    const m = k.o.al().magaza;
    if (!m) throw new Error("magaza");
    expect(bugunVeriKur(m, { kim: "AY", bekleyen: [], pasifler: [] }).sureler.map((s) => s.kayitNo)).not.toContain(no);
    for (const y of [
      await k.o.komut("sureTamamla", { komutId: "s2", kayitNo: no }),
      await k.o.komut("sureIptal", { komutId: "s3", kayitNo: no, neden: "x" }),
      await k.o.komut("sureBelirle", { komutId: "s4", kaynak: "elle", kayitNo: no, sonGun: "2026-12-02", neden: "x" }),
      await k.o.komut("sureTakvimSecimiYaz", { komutId: "s5", kayitNo: no, durum: "ekle" }),
      await k.o.komut("sureTakvimKimligiYaz", { komutId: "s6", kayitNo: no, takvimKimligi: "ev_9" }),
    ]) expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "sure_yok" });
  });

  it("does not reach the office list's SÜRELİ İŞ cell again, and the next süre gets a new number", async () => {
    const tk = takvimSahte();
    const k = await ac(tk);
    await sureEkle(k, "s1", "GERIALINAN", "2026-12-01");
    const eski = sureNo(k, "GERIALINAN");
    await k.o.geriAl("s1");
    expect((await sureEkle(k, "s2", "Gercek", "2026-12-17")).yanit.durum).toBe("yazildi");
    expect(hucre(k, DOSYA, "DAVALAR", "D-0119", "SÜRELİ İŞ")).toBe("17.12.2026 Gercek");
    expect(sureNo(k, "Gercek")).not.toBe(eski);
    expect(gorunum(k).acik.map((s) => s.baslik)).toEqual(["Gercek"]);
  });

  it("whose sentence an earlier version left in the cell is still known as the program's and replaced", async () => {
    const tk = takvimSahte();
    const k = await ac(tk);
    await sureEkle(k, "s1", "GERIALINAN", "2026-12-01");
    await k.o.geriAl("s1");
    const g = k.sheets.hucreler(DOSYA, "DAVALAR") as string[][];
    const b = g.findIndex((r) => r.includes("KCD NO"));
    const satir = g.findIndex((r) => r.includes("D-0119"));
    k.sheets.elleYaz(DOSYA, "DAVALAR", satir + 1, (g[b] ?? []).indexOf("SÜRELİ İŞ") + 1, "01.12.2026 GERIALINAN");
    const b2 = await yenidenAc(k, tk);
    expect(gorunum(b2).birakilan).toBeNull();
    await sureEkle(b2, "s2", "Gercek", "2026-12-17");
    expect(hucre(b2, DOSYA, "DAVALAR", "D-0119", "SÜRELİ İŞ")).toBe("17.12.2026 Gercek");
  });

  it("whose calendar cancel failed is cancelled by Onar after a reload; the live ones and hand-made entries stay", async () => {
    const tk = takvimSahte();
    const a = await ac(tk);
    await sureEkle(a, "s0", "Kalan", "2026-12-18");
    await sureEkle(a, "s1", "GERIALINAN", "2026-12-01");
    tk.elleEkle(TAKVIMLER[0] as string, { baslik: "Elle GERIALINAN", yer: "", baslangic: "2026-12-01", bitis: "2026-12-02", tumGun: true, aciklama: "elle", katilimcilar: [] });
    tk.hataVer("baglanti_yok", 1000);
    expect((await a.o.geriAl("s1")).durum).toBe("yazildi");
    tk.hataVer("baglanti_yok", 0);
    expect(olaylar(tk)).toHaveLength(3);
    const b = await yenidenAc(a, tk);
    await b.o.takvimiOnar();
    // Onar also writes what is missing (the made-up office's own hearing), so the entries are told apart by title
    expect(olaylar(tk)).not.toContain("Süre · GERIALINAN · Kurgu Ltd");
    expect(olaylar(tk)).toContain("Elle GERIALINAN");
    expect(olaylar(tk).join(" | ")).toContain("Kalan");
    expect(b.o.al().takvim).toEqual({ durum: "esit" });
  });
});

describe("a cancelled hearing whose calendar cancel failed", () => {
  const ekle = async (k: Kurulum, komutId: string, tarih: string) => {
    expect((await k.o.komut("durusmaEkle", { komutId, dosya: "D-0119", tarih, saat: "10:30" })).yanit.durum).toBe("yazildi");
    const g = k.sheets.hucreler(DUR, "DURUŞMALAR") as string[][];
    return sutun(g, "KCD NO")[sutun(g, "DOSYA KCD NO").lastIndexOf("D-0119")] ?? "";
  };
  const isaretli = (tk: SahteTakvim, no: string) => TAKVIMLER.flatMap((id) => tk.olaylar(id)).filter((o) => o.aciklama.includes(`KCD-ID: ${no}/m-durusma`));

  it.each([
    ["while still ahead", undefined],
    ["also after its day has passed", "2026-12-20T07:00:00Z"],
  ])("is cancelled by Onar after a reload, %s", async (_ad, sonra) => {
    const tk = takvimSahte();
    const a = await ac(tk);
    const kalan = await ekle(a, "d0", "2026-12-28");
    const no = await ekle(a, "d1", "2026-12-07");
    expect(isaretli(tk, no)).toHaveLength(1);
    tk.hataVer("baglanti_yok", 1000);
    expect((await a.o.komut("durusmaIptal", { komutId: "d2", kayitNo: no, neden: "Ertelendi" })).yanit.durum).toBe("yazildi");
    tk.hataVer("baglanti_yok", 0);
    expect(isaretli(tk, no)).toHaveLength(1);
    const b = await yenidenAc(a, tk, sonra);
    await b.o.takvimiOnar();
    expect(isaretli(tk, no)).toEqual([]);
    expect(isaretli(tk, kalan)).toHaveLength(1);
  });
});

describe("an undone görev whose calendar cancel failed", () => {
  it("is cancelled by Onar after a reload", async () => {
    const tk = takvimSahte();
    const a = await ac(tk);
    expect((await a.o.komut("gorevEkle", { komutId: "g1", is: "Geri alinan is", dosya: "D-0119", son: "2026-12-01", takvim: "ekle" })).yanit.durum).toBe("yazildi");
    expect(olaylar(tk).join()).toContain("Geri alinan is");
    tk.hataVer("baglanti_yok", 1000);
    expect((await a.o.geriAl("g1")).durum).toBe("yazildi");
    tk.hataVer("baglanti_yok", 0);
    const b = await yenidenAc(a, tk);
    await b.o.takvimiOnar();
    expect(olaylar(tk).join()).not.toContain("Geri alinan is");
  });
});

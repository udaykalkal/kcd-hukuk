import { describe, expect, it } from "vitest";
import type { BaglamaSecimi } from "../alan/takvim/sorguBaglama";
import type { Deger } from "../cekirdek/kayit";
import type { TakvimOlay } from "../google/takvim";
import { anahtarKasasiSahte } from "./sahteAnahtarKasasi";
import { SAHTE_BAGLANTI_DOSYASI as BAG, SAHTE_DOSYA } from "./sahteOfis";
import { sahteOturum, type SahteOturum } from "./sahteOturum";
import type { TakvimOnizlemesi } from "./takvimBagla";

/**
 * The switch to the office's real calendars, seeded like the live office: KCD writes to a test calendar T, AYH's calendar
 * Y and the real KCD calendars R1 (hearings) and R2 (to-do, rows of no office) are read only, and R1/R2 hold entries
 * typed by hand. The proof asked for: no entry a person made is changed, and no second one appears beside it.
 */
const T = "deneme@group.calendar.example.test";
const Y = "ayh@group.calendar.example.test";
const R1 = "asil.durusma@group.calendar.example.test";
const R2 = "asil.gorev@group.calendar.example.test";
const DOSYA = SAHTE_DOSYA.dosya as string;
const DURUSMA = SAHTE_DOSYA.durusma as string;
const UYG = SAHTE_DOSYA.uygulama as string;

/** One row added under a tab's own headings. */
function satirEkle(t: SahteOturum, dosya: string, sekme: string, deger: Record<string, string>): void {
  const g = t.sheets.hucreler(dosya, sekme) as string[][];
  const n = g.length + 1;
  for (const [baslik, v] of Object.entries(deger)) {
    const i = (g[0] ?? []).indexOf(baslik);
    if (i < 0) throw new Error(`${sekme}: ${baslik}`);
    t.sheets.elleYaz(dosya, sekme, n, i + 1, v);
  }
}

function satir(t: SahteOturum, dosya: string, sekme: string, no: string): Record<string, string> {
  const g = t.sheets.hucreler(dosya, sekme) as string[][];
  const r = g.find((x) => x[0] === no) ?? [];
  return Object.fromEntries((g[0] ?? []).map((h, i) => [h, String(r[i] ?? "")]));
}
const durusmaHucre = (t: SahteOturum, no: string) => satir(t, DURUSMA, "DURUŞMALAR", no)["TAKVİM KİMLİĞİ"];
const ayrintiHucre = (t: SahteOturum, sekme: "SÜRELER" | "GÖREVLER", no: string): string => String((JSON.parse(satir(t, UYG, sekme, no).AYRINTI || "{}") as Record<string, unknown>).takvimKimligi ?? "");
const takvimTablosu = (t: SahteOturum) => t.sheets.hucreler(BAG, "TAKVİMLER") as string[][];

function elle(t: SahteOturum, takvim: string, baslik: string, gun: string, saat = "", ek: Partial<TakvimOlay> = {}): string {
  const bitisGun = new Date(new Date(`${gun}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
  return t.takvim.elleEkle(takvim, { baslik, yer: "", aciklama: "", katilimcilar: [], baslangic: saat ? `${gun}T${saat}:00` : gun, bitis: saat ? `${gun}T${saat.slice(0, 2)}:59:00` : bitisGun, tumGun: !saat, ...ek });
}

interface Ofis {
  t: SahteOturum;
  /** Every entry typed by hand, as it was, by id. */
  elYazisi: Map<string, string>;
}

async function ofis(yonetici = true): Promise<Ofis> {
  const t = sahteOturum({ hizliBekle: true, anahtarKasasi: anahtarKasasiSahte({ yonetici }) });
  const satirlar: Deger[][] = [["KCD", "duruşma", T, "VAR"], ["KCD", "görev", T, "VAR"], ["AYH", "duruşma", Y, "YOK"], ["AYH", "görev", Y, "YOK"], ["ASIL", "duruşma", R1, "YOK"], ["ASIL", "görev", R2, "YOK"]];
  satirlar.forEach((r, i) => r.forEach((v, j) => t.sheets.elleYaz(BAG, "TAKVİMLER", i + 2, j + 1, v)));
  t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 12, "2025/123");
  // D-0009 belongs to the AYH büro
  satirEkle(t, DOSYA, "DAVALAR", { "KCD NO": "D-0009", "MÜVEKKİL": "Kurgu Ltd", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest", "BÜRO": "AYH" });
  const d = (no: string, tarih: string, saat: string, dosya: string, ek: Record<string, string> = {}) => satirEkle(t, DURUSMA, "DURUŞMALAR", { "KCD NO": no, "TARİH": tarih, SAAT: saat, "DOSYA KCD NO": dosya, MAHKEME: "İstanbul 3. İş Mahkemesi", ...ek });
  d("E-0001", "01.12.2026", "09:30", "D-0001", { DAVACI: "Ali Veli Yılmaz" });
  d("E-0002", "02.12.2026", "10:00", "D-0001", { DAVACI: "Gülşen Çağlayan" });
  d("E-0003", "03.12.2026", "11:00", "D-0001", { DAVACI: "Okan Tunçbilek" });
  d("E-0004", "04.12.2026", "14:00", "D-0009", { DAVACI: "Derya Öztürk" });
  d("E-0005", "10.11.2026", "10:00", "D-0001", { DAVACI: "Eski Kayıt" });
  d("E-0006", "07.12.2026", "13:00", "D-0001", { DAVACI: "Pelin Akgündüz", "TAKVİM KİMLİĞİ": "t_durusma" });
  d("E-0007", "08.12.2026", "10:00", "D-0009", { DAVACI: "Nihat Karataş" });
  const s = (no: string, gun: string, kimlik: string) => satirEkle(t, UYG, "SÜRELER", { "KCD NO": no, "DOSYA NO": "D-0001", "SÜRE TÜRÜ": "Cevap süresi", "SON GÜN": gun, "GÜVENLİ SON GÜN": gun, DURUM: "Açık", SORUMLU: "AY", AYRINTI: JSON.stringify({ takvimKimligi: kimlik }) });
  s("S-0001", "09.12.2026", "t_sure1");
  s("S-0002", "11.12.2026", "t_sure2");
  satirEkle(t, UYG, "GÖREVLER", { "KCD NO": "G-0001", DURUM: "Açık", "SON TARİH": "2026-12-14", "GÖREV": "Bilirkişi itirazı", "DOSYA NO": "D-0001", SORUMLU: "AY", AYRINTI: JSON.stringify({ takvimKimligi: "t_gorev" }) });
  // the program's own entries in the test calendar, under the ids the records hold
  for (const [id, no, tur] of [["t_durusma", "E-0006", "durusma"], ["t_sure1", "S-0001", "sure"], ["t_sure2", "S-0002", "sure"], ["t_gorev", "G-0001", "gorev"]] as const) {
    t.takvim.elleEkle(T, { id, baslik: "deneme", yer: "", aciklama: `KCD-ID: ${no}/m-${tur}`, katilimcilar: [], baslangic: "2026-12-07", bitis: "2026-12-08", tumGun: true });
  }
  // typed by hand, long before the program knew these calendars
  elle(t, R1, "Duruşma", "2026-12-01", "09:30");
  elle(t, R1, "ÇAĞLAYAN 2. celse", "2026-12-02");
  elle(t, R1, "Kira toplantısı", "2026-12-03", "15:00");
  elle(t, R1, "Karataş (AYH)", "2026-12-08", "09:00");
  elle(t, R1, "Haftalık büro toplantısı", "2026-12-01", "17:00", { tekrarli: true });
  elle(t, R2, "2025/123 cevap dilekçesi", "2026-12-09");
  elle(t, Y, "AYH nöbeti", "2026-12-04", "09:00");
  for (const [id, ad] of [[T, "KCD DENEME"], [Y, "AYH-Takvim"], [R1, "KCD Duruşma"], [R2, "KCD Yapılacaklar"]] as const) t.takvim.adVer(id, ad);
  await t.oturum.dosyaSec(BAG);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const elYazisi = new Map([R1, R2, Y].flatMap((c) => t.takvim.olaylar(c).map((o) => [o.id, JSON.stringify(o)] as const)));
  return { t, elYazisi };
}

const SECIM: BaglamaSecimi[] = [
  { satir: 2, takvim: R1, yazma: true },
  { satir: 3, takvim: R2, yazma: true },
  { satir: 4, takvim: Y, yazma: true },
  { satir: 5, takvim: Y, yazma: true },
];

async function onizle(t: SahteOturum, secim: BaglamaSecimi[] = SECIM): Promise<TakvimOnizlemesi> {
  const o = await t.oturum.takvimOnizle(secim);
  if (!o.ok) throw new Error(o.kod);
  return o.deger;
}
/** What the window ticks by itself. */
const varsayilan = (o: TakvimOnizlemesi): string[] => o.kayitlar.filter((k) => !k.bulunan).map((k) => k.anahtar);

/** Every hand entry is byte for byte what it was. */
function dokunulmamis({ t, elYazisi }: Ofis): void {
  const simdi = new Map([R1, R2, Y].flatMap((c) => t.takvim.olaylar(c).map((o) => [o.id, JSON.stringify(o)] as const)));
  for (const [id, once] of elYazisi) expect(simdi.get(id), id).toBe(once);
}
/** The program's entries of a calendar, as `record/kind`. */
const bizimkiler = (t: SahteOturum, takvim: string): string[] => t.takvim.olaylar(takvim).flatMap((o) => /KCD-ID: (\S+)/.exec(o.aciklama)?.[1] ?? []).sort();

async function uygulanmis(): Promise<Ofis> {
  const o = await ofis();
  const on = await onizle(o.t);
  expect(await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))).toMatchObject({ durum: "tamam", takvim: { durum: "esit" } });
  return o;
}

const SONRA_R1 = ["E-0003/m-durusma", "E-0006/m-durusma"];
const SONRA_R2 = ["G-0001/m-gorev", "S-0002/m-sure"];
const SONRA_Y = ["E-0004/m-durusma"];

describe("Switching the calendars", () => {
  it("the preview lists every upcoming record without an entry, says which are already there, and writes nothing", async () => {
    const o = await ofis();
    const once = JSON.stringify([o.t.sheets.hucreler(DURUSMA, "DURUŞMALAR"), o.t.sheets.hucreler(UYG, "SÜRELER"), o.t.sheets.hucreler(UYG, "GÖREVLER"), takvimTablosu(o.t), [T, Y, R1, R2].map((c) => o.t.takvim.olaylar(c))]);
    const on = await onizle(o.t);
    expect(on.kayitlar.map((k) => [k.kayitNo, k.tarih, k.saat, k.takvim, k.bulunan?.neden ?? null])).toEqual([
      ["E-0001", "2026-12-01", "09:30", R1, "saat"],
      ["E-0002", "2026-12-02", "10:00", R1, "taraf"],
      ["E-0003", "2026-12-03", "11:00", R1, null],
      ["E-0004", "2026-12-04", "14:00", Y, null],
      ["E-0006", "2026-12-07", "13:00", R1, null],
      ["E-0007", "2026-12-08", "10:00", Y, "taraf"],
      ["S-0001", "2026-12-09", "", R2, "esas"],
      ["S-0002", "2026-12-11", "", R2, null],
      ["G-0001", "2026-12-14", "", R2, null],
    ]);
    expect(on.kayitlar[0]).toMatchObject({ dosyaNo: "D-0001", esas: "2025/123", bulunan: { takvim: R1, baslik: "Duruşma", saat: "09:30" } });
    expect(on.kayitlar[0]?.baslik).toContain("Duruşma");
    expect(on.adlar).toMatchObject({ [R1]: "KCD Duruşma", [Y]: "AYH-Takvim", [T]: "KCD DENEME" });
    expect(on.plan.bosaltilan.map((r) => r.satir)).toEqual([6, 7]);
    expect(on.plan.kaybolan).toEqual([T]);
    expect(JSON.stringify([o.t.sheets.hucreler(DURUSMA, "DURUŞMALAR"), o.t.sheets.hucreler(UYG, "SÜRELER"), o.t.sheets.hucreler(UYG, "GÖREVLER"), takvimTablosu(o.t), [T, Y, R1, R2].map((c) => o.t.takvim.olaylar(c))])).toBe(once);
  });

  it("after confirm: hand entries are unchanged, left-alone records say yok, the others have exactly one entry, ASIL rows are empty", async () => {
    const o = await uygulanmis();
    const { t } = o;
    dokunulmamis(o);
    expect(takvimTablosu(t).slice(1)).toEqual([["KCD", "duruşma", R1, "VAR"], ["KCD", "görev", R2, "VAR"], ["AYH", "duruşma", Y, "VAR"], ["AYH", "görev", Y, "VAR"], ["ASIL", "duruşma", "", "YOK"], ["ASIL", "görev", "", "YOK"]]);
    expect([durusmaHucre(t, "E-0001"), durusmaHucre(t, "E-0002"), durusmaHucre(t, "E-0007"), ayrintiHucre(t, "SÜRELER", "S-0001")]).toEqual(["yok", "yok", "yok", "yok"]);
    expect(durusmaHucre(t, "E-0005")).toBe("");
    expect([bizimkiler(t, R1), bizimkiler(t, R2), bizimkiler(t, Y)]).toEqual([SONRA_R1, SONRA_R2, SONRA_Y]);
    // the records that held a test calendar id now hold the new entry's id
    expect(durusmaHucre(t, "E-0006")).toBe(t.takvim.olaylar(R1).find((x) => x.aciklama.includes("E-0006/"))?.id);
    expect(ayrintiHucre(t, "SÜRELER", "S-0002")).toBe(t.takvim.olaylar(R2).find((x) => x.aciklama.includes("S-0002/"))?.id);
    expect(t.oturum.al().magaza?.baglanti?.takvimler.KCD).toEqual({ durusma: R1, gorev: R2 });
  });

  it("TAKVİMLER is written once, after every record is marked, in the only shape the relay takes", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    const yazCok = o.t.sheets.yazCok.bind(o.t.sheets);
    const giden: { l: Parameters<typeof yazCok>[1]; isaretli: string[]; beklenen: boolean }[] = [];
    o.t.sheets.yazCok = async (d, l, b) => {
      if (d === BAG) giden.push({ l, isaretli: [durusmaHucre(o.t, "E-0001") ?? "", durusmaHucre(o.t, "E-0007") ?? ""], beklenen: b !== undefined });
      return yazCok(d, l, b);
    };
    await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on));
    expect(giden).toHaveLength(1);
    expect(giden[0]).toMatchObject({ isaretli: ["yok", "yok"], beklenen: true });
    expect(giden[0]?.l.map((y) => [y.aralik, y.degerler])).toEqual([
      ["'TAKVİMLER'!C2", [[R1]]], ["'TAKVİMLER'!C3", [[R2]]], ["'TAKVİMLER'!D4", [["VAR"]]], ["'TAKVİMLER'!D5", [["VAR"]]], ["'TAKVİMLER'!C6", [[""]]], ["'TAKVİMLER'!C7", [[""]]],
    ]);
  });

  it("onar again, twice at once, and after a fresh read: nothing new and nothing changed", async () => {
    const o = await uygulanmis();
    const { t } = o;
    const once = JSON.stringify([R1, R2, Y].map((c) => t.takvim.olaylar(c)));
    await t.oturum.takvimiOnar();
    await Promise.all([t.oturum.takvimiOnar(), t.oturum.takvimiOnar()]);
    await t.oturum.baglan();
    await t.oturum.takvimiOnar();
    expect(JSON.stringify([R1, R2, Y].map((c) => t.takvim.olaylar(c)))).toBe(once);
  });

  it("two repairs at the same moment make one entry for each record that is missing one", async () => {
    const o = await uygulanmis();
    const { t } = o;
    for (const c of [R1, R2, Y]) for (const x of t.takvim.olaylar(c)) if (x.aciklama.includes("KCD-ID")) t.takvim.elleSil(c, x.id);
    // a calendar that takes a moment, as the real one does
    const bul = t.takvim.bul.bind(t.takvim);
    t.takvim.bul = async (c, isaret) => {
      const y = await bul(c, isaret);
      await new Promise((r) => setTimeout(r, 5));
      return y;
    };
    await Promise.all([t.oturum.takvimiOnar(), t.oturum.takvimiOnar()]);
    expect([bizimkiler(t, R1), bizimkiler(t, R2), bizimkiler(t, Y)]).toEqual([SONRA_R1, SONRA_R2, SONRA_Y]);
    dokunulmamis(o);
  });

  it("a record that already has the program's entry in its new calendar is not asked about and gets no second one", async () => {
    const o = await ofis();
    const id = o.t.takvim.elleEkle(R1, { baslik: "Duruşma · eski", yer: "", aciklama: "KCD-ID: E-0003/m-durusma", katilimcilar: [], baslangic: "2026-12-03T11:00:00", bitis: "2026-12-03T12:00:00", tumGun: false });
    const on = await onizle(o.t);
    expect(on.kayitlar.map((k) => k.kayitNo)).not.toContain("E-0003");
    await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on));
    expect(bizimkiler(o.t, R1)).toEqual(SONRA_R1);
    expect(durusmaHucre(o.t, "E-0003")).toBe(id);
    dokunulmamis(o);
  });

  it("moving, editing, cancelling and undoing a left-alone hearing, süre or görev adds nothing and changes no hand entry", async () => {
    const o = await uygulanmis();
    const { t } = o;
    const once = JSON.stringify([R1, R2, Y].map((c) => t.takvim.olaylar(c)));
    const komut = async (ad: Parameters<typeof t.oturum.komut>[0], girdi: Record<string, unknown>) => {
      const y = await t.oturum.komut(ad, girdi as never);
      expect(y.yanit.durum, `${ad} ${JSON.stringify(y.yanit)}`).toBe("yazildi");
    };
    await komut("durusmaTasi", { komutId: "a1", kayitNo: "E-0001", tarih: "2026-12-15", saat: "11:30" });
    await komut("durusmaAlanDuzenle", { komutId: "a2", kayitNo: "E-0002", alanlar: { yer: "İstanbul 5. İş Mahkemesi" } });
    expect((await t.oturum.geriAl("a2")).durum).toBe("yazildi");
    expect((await t.oturum.geriAl("a1")).durum).toBe("yazildi");
    await komut("durusmaIptal", { komutId: "a3", kayitNo: "E-0007", neden: "yanlış kayıt" });
    await t.oturum.geriAl("a3");
    await komut("sureTamamla", { komutId: "a4", kayitNo: "S-0001" });
    await t.oturum.geriAl("a4");
    await t.oturum.takvimiOnar();
    expect([durusmaHucre(t, "E-0001"), durusmaHucre(t, "E-0002"), durusmaHucre(t, "E-0007"), ayrintiHucre(t, "SÜRELER", "S-0001")]).toEqual(["yok", "yok", "yok", "yok"]);
    expect(JSON.stringify([R1, R2, Y].map((c) => t.takvim.olaylar(c)))).toBe(once);
    dokunulmamis(o);
  });

  it("a postponement entered as a result: the old date stays alone, only the new date gets an entry; new hearings go to R1 and Y", async () => {
    const o = await uygulanmis();
    const { t } = o;
    const yeni = async (ad: Parameters<typeof t.oturum.komut>[0], girdi: Record<string, unknown>) => {
      const y = (await t.oturum.komut(ad, girdi as never)).yanit;
      expect(y.durum, `${ad} ${JSON.stringify(y)}`).toBe("yazildi");
    };
    await yeni("durusmaSonucGir", { komutId: "p1", kayitNo: "E-0001", tur: "Ertelendi", ozet: "Tanık dinlenecek", sonrakiTarih: "2027-02-02", sonrakiSaat: "10:00" });
    expect(durusmaHucre(t, "E-0001")).toBe("yok");
    const ertelenen = bizimkiler(t, R1).filter((x) => !SONRA_R1.includes(x));
    expect(ertelenen).toHaveLength(1);
    expect(t.takvim.olaylar(R1).find((x) => x.aciklama.includes(ertelenen[0] as string))?.baslangic).toBe("2027-02-02T10:00:00");
    await yeni("durusmaEkle", { komutId: "n1", dosya: "D-0001", tarih: "2026-12-21", saat: "10:00" });
    await yeni("durusmaEkle", { komutId: "n2", dosya: "D-0009", tarih: "2026-12-22", saat: "10:00" });
    await t.oturum.takvimiOnar();
    expect(bizimkiler(t, R1)).toHaveLength(SONRA_R1.length + 2);
    expect(t.takvim.olaylar(R1).filter((x) => x.baslangic === "2026-12-21T10:00:00" && x.aciklama.includes("KCD-ID"))).toHaveLength(1);
    expect(t.takvim.olaylar(Y).filter((x) => x.baslangic === "2026-12-22T10:00:00" && x.aciklama.includes("KCD-ID"))).toHaveLength(1);
    expect(bizimkiler(t, Y)).toHaveLength(SONRA_Y.length + 1);
    dokunulmamis(o);
  });

  it("a record the person ticks although it looked present gets its own entry; the hand entry still does not change", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    await o.t.oturum.takvimBaglamaUygula(on, [...varsayilan(on), "durusma:E-0001"]);
    expect(bizimkiler(o.t, R1)).toEqual(["E-0001/m-durusma", ...SONRA_R1]);
    dokunulmamis(o);
  });

  it("an entry made by hand is never changed even when a record holds its id", async () => {
    const o = await ofis();
    const el = o.t.takvim.olaylar(R1)[0] as TakvimOlay;
    const g = o.t.sheets.hucreler(DURUSMA, "DURUŞMALAR") as string[][];
    o.t.sheets.elleYaz(DURUSMA, "DURUŞMALAR", g.findIndex((r) => r[0] === "E-0001") + 1, (g[0] ?? []).indexOf("TAKVİM KİMLİĞİ") + 1, el.id);
    const on = await onizle(o.t);
    expect(on.kayitlar.map((k) => k.kayitNo)).not.toContain("E-0001");
    await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on));
    await o.t.oturum.komut("durusmaTasi", { komutId: "x1", kayitNo: "E-0001", tarih: "2026-12-16", saat: "09:30" });
    await o.t.oturum.takvimiOnar();
    expect(bizimkiler(o.t, R1)).toEqual(SONRA_R1);
    expect(durusmaHucre(o.t, "E-0001")).toBe(el.id);
    dokunulmamis(o);
  });

  it("opening the window again after the switch lists nothing and writes nothing", async () => {
    const o = await uygulanmis();
    const on = await onizle(o.t);
    expect(on.kayitlar).toEqual([]);
    const tablo = JSON.stringify(takvimTablosu(o.t));
    o.t.istek.sifirla();
    expect(await o.t.oturum.takvimBaglamaUygula(on, [])).toMatchObject({ durum: "tamam", eklenecek: 0, birakilan: 0 });
    expect(o.t.istek.yazma()).toBe(0);
    expect(JSON.stringify(takvimTablosu(o.t))).toBe(tablo);
  });
});

describe("Switching the calendars: when something is not as it should be", () => {
  /** Nothing of the switch happened: the table, the records and the calendars are as seeded. */
  function olmadi(o: Ofis): void {
    expect(takvimTablosu(o.t)[1]).toEqual(["KCD", "duruşma", T, "VAR"]);
    expect([bizimkiler(o.t, R1), bizimkiler(o.t, R2), bizimkiler(o.t, Y)]).toEqual([[], [], []]);
    dokunulmamis(o);
  }

  it("a member can neither look nor switch", async () => {
    const o = await ofis(false);
    expect(await o.t.oturum.takvimOnizle(SECIM)).toMatchObject({ ok: false, kod: "db_yonetici_degil" });
    expect(await o.t.oturum.takvimBaglamalari()).toMatchObject({ ok: false, kod: "db_yonetici_degil" });
    olmadi(o);
  });

  it("a calendar that can not be read: no preview, so nothing to confirm", async () => {
    const o = await ofis();
    o.t.takvim.hataVer("baglanti_yok", 1);
    expect(await o.t.oturum.takvimOnizle(SECIM)).toMatchObject({ ok: false, kod: "baglanti_yok" });
    o.t.takvim.gorunenler = async () => ({ ok: false, kod: "kota" });
    expect(await o.t.oturum.takvimOnizle(SECIM)).toMatchObject({ ok: false, kod: "kota" });
    olmadi(o);
  });

  it("something changed since the preview (a hand entry, a record, the table): it stops before writing anything", async () => {
    for (const degis of [
      (t: SahteOturum) => void elle(t, R1, "Tunçbilek", "2026-12-03"),
      (t: SahteOturum) => satirEkle(t, DURUSMA, "DURUŞMALAR", { "KCD NO": "E-0099", "TARİH": "20.12.2026", SAAT: "10:00", "DOSYA KCD NO": "D-0001" }),
      (t: SahteOturum) => t.sheets.elleYaz(BAG, "TAKVİMLER", 6, 4, "VAR"),
    ]) {
      const o = await ofis();
      const on = await onizle(o.t);
      degis(o.t);
      o.t.istek.sifirla();
      expect(await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))).toMatchObject({ durum: "durdu", asama: "hazirlik", neden: "degisti", isaretlenen: 0, baglandi: false });
      expect(o.t.istek.yazma()).toBe(0);
      expect(takvimTablosu(o.t)[1]?.[2]).toBe(T);
    }
  });

  it("a record that can not be marked: the calendars are not switched, and it says how far it got", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    const yazCok = o.t.sheets.yazCok.bind(o.t.sheets);
    let n = 0;
    o.t.sheets.yazCok = async (d, l, b) => (d === DURUSMA && ++n > 1 ? { ok: false, kod: "baglanti_yok" } : yazCok(d, l, b));
    const s = await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on));
    expect(s).toMatchObject({ durum: "durdu", asama: "isaretleme", neden: "baglanti_yok", isaretlenen: 1, toplam: 4, baglandi: false });
    olmadi(o);
    // while the change waits, a second confirmation is refused as a whole
    o.t.sheets.yazCok = yazCok;
    expect(await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))).toMatchObject({ durum: "durdu", asama: "hazirlik", neden: "bekleyen" });
    olmadi(o);
  });

  it("the calendar table refuses the write: the records stay marked, no entry is added anywhere, and a second try finishes", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    const yazCok = o.t.sheets.yazCok.bind(o.t.sheets);
    o.t.sheets.yazCok = async (d, l, b) => (d === BAG ? { ok: false, kod: "baglanti_yok" } : yazCok(d, l, b));
    expect(await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))).toMatchObject({ durum: "durdu", asama: "baglama", isaretlenen: 4, toplam: 4, baglandi: false });
    olmadi(o);
    o.t.sheets.yazCok = yazCok;
    const yeni = await onizle(o.t);
    expect(yeni.kayitlar.map((k) => k.kayitNo)).toEqual(["E-0003", "E-0004", "E-0006", "S-0002", "G-0001"]);
    expect(await o.t.oturum.takvimBaglamaUygula(yeni, varsayilan(yeni))).toMatchObject({ durum: "tamam" });
    expect([bizimkiler(o.t, R1), bizimkiler(o.t, R2), bizimkiler(o.t, Y)]).toEqual([SONRA_R1, SONRA_R2, SONRA_Y]);
    dokunulmamis(o);
  });

  it("the calendar table changed in the instant before the write: it is refused and left as the other person wrote it", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    const yazCok = o.t.sheets.yazCok.bind(o.t.sheets);
    o.t.sheets.yazCok = async (d, l, b) => {
      if (d !== BAG) return yazCok(d, l, b);
      o.t.sheets.elleYaz(BAG, "TAKVİMLER", 3, 4, "YOK");
      // what the relay does with the guard: the cells the page saw must still be there (the fake store does not look)
      const simdi = await o.t.sheets.oku(d, b?.araliklar[0] ?? "");
      return simdi.ok && JSON.stringify(simdi.deger) === JSON.stringify(b?.deger[0]) ? yazCok(d, l, b) : { ok: false, kod: "cakisma" };
    };
    expect(await o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))).toMatchObject({ durum: "durdu", asama: "baglama", neden: "cakisma", baglandi: false });
    expect(takvimTablosu(o.t)[2]).toEqual(["KCD", "görev", T, "YOK"]);
    expect([bizimkiler(o.t, R1), bizimkiler(o.t, R2), bizimkiler(o.t, Y)]).toEqual([[], [], []]);
    dokunulmamis(o);
  });

  it("confirm pressed twice: the second is refused and every record has one entry", async () => {
    const o = await ofis();
    const on = await onizle(o.t);
    const [a, b] = await Promise.all([o.t.oturum.takvimBaglamaUygula(on, varsayilan(on)), o.t.oturum.takvimBaglamaUygula(on, varsayilan(on))]);
    expect([a.durum, b]).toMatchObject(["tamam", { durum: "durdu", neden: "mesgul" }]);
    expect([bizimkiler(o.t, R1), bizimkiler(o.t, R2), bizimkiler(o.t, Y)]).toEqual([SONRA_R1, SONRA_R2, SONRA_Y]);
  });

  it("a page that was open elsewhere takes the new calendars only with a fresh read of the records", async () => {
    const o = await ofis();
    // the switch made on another device
    o.t.sheets.elleYaz(BAG, "TAKVİMLER", 2, 3, R1);
    o.t.sheets.elleYaz(BAG, "TAKVİMLER", 6, 3, "");
    // a settings write of this page reads the settings file again
    await o.t.oturum.sablonKlasoruYaz({ id: "1YeniSablonKlasor01", ad: "Şablonlar" });
    expect(o.t.oturum.al().magaza?.baglanti?.takvimler.KCD?.durusma).toBe(T);
    await o.t.oturum.baglan();
    expect(o.t.oturum.al().magaza?.baglanti?.takvimler.KCD?.durusma).toBe(R1);
  });
});

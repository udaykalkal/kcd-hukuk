import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";
import { takvimAdaylari } from "./takip";
import { sahteOturum, type SahteOturum } from "./sahteOturum";

const UYG = SAHTE_DOSYA.uygulama as string;
const DOSYA = SAHTE_DOSYA.dosya as string;
const KCD_GOREV = "kcdgorev@group.calendar.example.test";
const KCD_DURUSMA = "kcd.durusma@example.test";
const AYH = "ayh@group.calendar.example.test";

async function hazir(duzen?: (t: SahteOturum) => void): Promise<SahteOturum> {
  // the clock moves on at every wait, so a read the request budget refused is made again at once
  const t = sahteOturum({ hizliBekle: true });
  duzen?.(t);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

/** The rows of a tab as objects by heading. */
function satirlar(t: SahteOturum, dosya: string, sekme: string): Record<string, string>[] {
  const g = t.sheets.hucreler(dosya, sekme) as string[][];
  const b = g.findIndex((r) => r.includes("KCD NO"));
  return g.slice(b + 1).map((r) => Object.fromEntries((g[b] ?? []).map((h, i) => [h, r[i] ?? ""])));
}
const gorevler = (t: SahteOturum) => satirlar(t, UYG, "GÖREVLER");
const ayrinti = (t: SahteOturum, no: string): Record<string, string> => JSON.parse(gorevler(t).find((r) => r["KCD NO"] === no)?.AYRINTI || "{}") as Record<string, string>;
const bekle = () => new Promise<void>((r) => setTimeout(r, 20));
const gorevNo = (t: SahteOturum) => gorevler(t)[0]?.["KCD NO"] ?? "";

const EKLE = { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25", takvim: "ekle" };

/** D-0001 belongs to the AYH büro. */
const ayhDosyasi = (t: SahteOturum) => t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 8, "AYH");
const ayhYazilabilir = (t: SahteOturum) => {
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", 4, 4, "VAR");
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "TAKVİMLER", 5, 4, "VAR");
};

describe("Calendar follows a görev", () => {
  it("a görev added with the line on makes one event in the görev calendar, with the colour, the marker and the sorumlu invited", async () => {
    const t = await hazir();
    const y = await t.oturum.komut("gorevEkle", EKLE);
    expect(y.yanit.durum).toBe("yazildi");
    const olaylar = t.takvim.olaylar(KCD_GOREV);
    expect(olaylar).toHaveLength(1);
    expect(olaylar[0]).toMatchObject({ baslik: "Görev · Dilekçeyi yaz · Kurgu Ltd", baslangic: "2026-11-25", bitis: "2026-11-26", tumGun: true, renk: "5", katilimcilar: ["ayse@example.test"] });
    const no = gorevNo(t);
    expect(olaylar[0]?.aciklama).toContain(`KCD-ID: ${no}/m-gorev`);
    expect(olaylar[0]?.aciklama).toContain("Örnek Hukuk Bürosu");
    expect(ayrinti(t, no).takvimKimligi).toBe(olaylar[0]?.id);
    expect(t.oturum.al().takvim).toEqual({ durum: "esit" });
    expect(t.takvim.olaylar(KCD_DURUSMA)).toEqual([]);
  });

  it("writing the id back leaves no activity line and no notice text of its own", async () => {
    const t = await hazir();
    const y = await t.oturum.komut("gorevEkle", EKLE);
    expect(y.etkinlik ?? "").toContain("Görev eklendi");
    const etkinlik = satirlar(t, UYG, "ETKİNLİK").map((r) => r.OLAY ?? "");
    expect(etkinlik.filter((o) => o.includes("kimliği"))).toEqual([]);
  });

  it("a save whose re-read the request budget refused still reaches Calendar, once the store is fresh", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    // two saves in a row: the second one's re-read is refused by the budget, the record waits and is reconciled later
    await t.oturum.komut("gorevDuzenle", { komutId: "g2", gorev: no, alanlar: { son: "2026-11-27" } });
    await t.oturum.komut("gorevDuzenle", { komutId: "g3", gorev: no, alanlar: { son: "2026-11-28" } });
    for (let i = 0; i < 50 && t.takvim.olaylar(KCD_GOREV)[0]?.baslangic !== "2026-11-28"; i++) await bekle();
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
    expect(t.takvim.olaylar(KCD_GOREV)[0]?.baslangic).toBe("2026-11-28");
  });

  it("a görev with the line off, or never asked, makes nothing", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { ...EKLE, takvim: "yok" });
    await t.oturum.komut("gorevEkle", { komutId: "g2", is: "Başka iş", dosya: "D-0001", son: "2026-11-26" });
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    expect(t.oturum.al().takvim).not.toMatchObject({ durum: "bekliyor" });
  });

  it("a görev with no day wants no event", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Günsüz", dosya: "D-0001", takvim: "ekle" });
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
  });

  it("changing the day moves the same event; renaming renames it", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    const id = t.takvim.olaylar(KCD_GOREV)[0]?.id;
    await t.oturum.komut("gorevDuzenle", { komutId: "g2", gorev: no, alanlar: { son: "2026-11-27" } });
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
    expect(t.takvim.olaylar(KCD_GOREV)[0]).toMatchObject({ id, baslangic: "2026-11-27", bitis: "2026-11-28" });
    await t.oturum.komut("gorevDuzenle", { komutId: "g3", gorev: no, alanlar: { is: "Cevap dilekçesi" } });
    expect(t.takvim.olaylar(KCD_GOREV)[0]).toMatchObject({ id, baslik: "Görev · Cevap dilekçesi · Kurgu Ltd" });
  });

  it("an hour makes the event a timed one, an hour long", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { ...EKLE, saat: "14:30" });
    expect(t.takvim.olaylar(KCD_GOREV)[0]).toMatchObject({ tumGun: false, baslangic: "2026-11-25T14:30:00", bitis: "2026-11-25T15:30:00" });
  });

  it("invited teammates are added and taken away; the entry keeps its id and the names stay in the cell", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    const id = t.takvim.olaylar(KCD_GOREV)[0]?.id ?? "";
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s1", tur: "gorev", kayitNo: no, durum: "ekle", kisiler: ["SK", "YOKTUR"] });
    expect([...(t.takvim.olaylar(KCD_GOREV)[0]?.katilimcilar ?? [])].sort()).toEqual(["ayse@example.test", "selim@example.test"]);
    expect(ayrinti(t, no).takvimKimligi).toBe(`${id}|SK`);
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s2", tur: "gorev", kayitNo: no, durum: "ekle", kisiler: [] });
    expect(t.takvim.olaylar(KCD_GOREV)[0]?.katilimcilar).toEqual(["ayse@example.test"]);
  });

  it("finishing a görev keeps its event with a tick; opening it again takes the tick away", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    await t.oturum.komut("gorevTamamla", { komutId: "g2", gorev: no });
    expect(t.takvim.olaylar(KCD_GOREV)[0]?.baslik).toBe("✓ Görev · Dilekçeyi yaz · Kurgu Ltd");
    await t.oturum.komut("gorevGeriAl", { komutId: "g3", gorev: no });
    expect(t.takvim.olaylar(KCD_GOREV)[0]?.baslik).toBe("Görev · Dilekçeyi yaz · Kurgu Ltd");
  });

  it("a görev finished before it ever reached the calendar gets no event", async () => {
    const t = await hazir();
    t.takvim.hataVer("baglanti_yok", 5);
    await t.oturum.komut("gorevEkle", EKLE);
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    await t.oturum.komut("gorevTamamla", { komutId: "g2", gorev: gorevNo(t) });
    await t.oturum.takvimiOnar();
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
  });

  it("removing the görev cancels its event, and never a person's own", async () => {
    const t = await hazir();
    const kendi = t.takvim.elleEkle(KCD_GOREV, { baslik: "Berber", yer: "", baslangic: "2026-11-25", bitis: "2026-11-26", tumGun: true, aciklama: "", katilimcilar: [] });
    await t.oturum.komut("gorevEkle", EKLE);
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(2);
    await t.oturum.komut("gorevSil", { komutId: "g2", gorev: gorevNo(t), neden: "Yanlış kayıt" });
    expect(t.takvim.olaylar(KCD_GOREV).map((x) => x.id)).toEqual([kendi]);
  });

  it("switching the line off cancels the event; switching it on makes it again", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s1", tur: "gorev", kayitNo: no, durum: "yok" });
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    expect(ayrinti(t, no).takvimKimligi).toBe("yok");
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s2", tur: "gorev", kayitNo: no, durum: "ekle" });
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
  });

  it("a lost id is found again by the marker: no second event", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    const no = gorevNo(t);
    const g = t.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    t.sheets.elleYaz(UYG, "GÖREVLER", 2, (g[0] ?? []).indexOf("AYRINTI") + 1, '{"takvimKimligi":"ekle"}');
    await t.oturum.baglan();
    await t.oturum.takvimiOnar();
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
    expect(ayrinti(t, no).takvimKimligi).toBe(t.takvim.olaylar(KCD_GOREV)[0]?.id);
  });

  it("Calendar down: the görev is saved, the chip names it, Onar makes the event later", async () => {
    const t = await hazir();
    t.takvim.hataVer("baglanti_yok", 2);
    const y = await t.oturum.komut("gorevEkle", EKLE);
    expect(y.yanit.durum).toBe("yazildi");
    const no = gorevNo(t);
    expect(t.oturum.al().takvim).toMatchObject({ durum: "bekliyor", kod: "baglanti_yok", kayitlar: [`gorev:${no}`] });
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    await t.oturum.takvimiOnar();
    await t.oturum.takvimiOnar();
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
    expect(t.oturum.al().takvim).toEqual({ durum: "esit" });
  });

  it("a dosya of a büro whose calendar the program may not write: nothing is written, the görev is saved", async () => {
    const t = await hazir(ayhDosyasi);
    const y = await t.oturum.komut("gorevEkle", EKLE);
    expect(y.yanit.durum).toBe("yazildi");
    expect(t.takvim.olaylar(AYH)).toEqual([]);
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    expect(t.oturum.al().takvim).toMatchObject({ durum: "bekliyor", kod: "takvim_yok" });
  });

  it("a dosya of the second büro whose calendar says VAR goes to that büro's calendar", async () => {
    const t = await hazir((x) => {
      ayhDosyasi(x);
      ayhYazilabilir(x);
    });
    await t.oturum.komut("gorevEkle", EKLE);
    expect(t.takvim.olaylar(AYH)).toHaveLength(1);
    expect(t.takvim.olaylar(AYH)[0]?.aciklama).toContain("Başka Hukuk Bürosu");
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
  });
});

describe("Calendar follows a toplantı", () => {
  const TOPLANTI = { komutId: "t1", baslik: "Müvekkille görüşme", tarih: "2026-11-25", saat: "10:00", dosya: "D-0001", takvim: "ekle" };

  it("goes to the duruşma calendar, Gök (Peacock), an hour long, titled by its kind", async () => {
    const t = await hazir();
    await t.oturum.komut("toplantiEkle", TOPLANTI);
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    const o = t.takvim.olaylar(KCD_DURUSMA);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ baslik: "Toplantı · Müvekkille görüşme · Kurgu Ltd", baslangic: "2026-11-25T10:00:00", bitis: "2026-11-25T11:00:00", tumGun: false, renk: "7", katilimcilar: ["ayse@example.test"] });
    expect(o[0]?.aciklama).toContain("/m-toplanti");
  });

  it("finishing it leaves the event as it is", async () => {
    const t = await hazir();
    await t.oturum.komut("toplantiEkle", TOPLANTI);
    await t.oturum.komut("gorevTamamla", { komutId: "t2", gorev: gorevNo(t) });
    expect(t.takvim.olaylar(KCD_DURUSMA)[0]?.baslik).toBe("Toplantı · Müvekkille görüşme · Kurgu Ltd");
  });
});

describe("Calendar follows a süre", () => {
  const SURE = { komutId: "s1", kaynak: "elle", dosya: "D-0001", baslik: "Cevap süresi", sonGun: "2026-12-17", neden: "Tebliğden", takvim: "ekle" };

  it("is an all-day Tangerine event on the safe day in the görev calendar", async () => {
    const t = await hazir();
    const y = await t.oturum.komut("sureBelirle", SURE);
    expect(y.yanit.durum).toBe("yazildi");
    const o = t.takvim.olaylar(KCD_GOREV);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ baslik: "Süre · Cevap süresi · Kurgu Ltd", baslangic: "2026-12-17", bitis: "2026-12-18", tumGun: true, renk: "6" });
    expect(o[0]?.aciklama).toMatch(/KCD-ID: E-\d+-\w+\/m-sure/);
    const sure = satirlar(t, UYG, "SÜRELER")[0];
    expect((JSON.parse(sure?.AYRINTI ?? "{}") as { takvimKimligi?: string }).takvimKimligi).toBe(o[0]?.id);
  });

  it("moving the day moves the event; cancelling the süre cancels it", async () => {
    const t = await hazir();
    await t.oturum.komut("sureBelirle", SURE);
    const no = satirlar(t, UYG, "SÜRELER")[0]?.["KCD NO"] ?? "";
    const y2 = await t.oturum.komut("sureBelirle", { komutId: "s2", kaynak: "elle", kayitNo: no, sonGun: "2026-12-18", neden: "Yeni tebliğ" });
    expect(y2.yanit.durum).toBe("yazildi");
    for (let i = 0; i < 50 && t.takvim.olaylar(KCD_GOREV)[0]?.baslangic !== "2026-12-18"; i++) await bekle();
    expect(t.takvim.olaylar(KCD_GOREV)[0]).toMatchObject({ baslangic: "2026-12-18", bitis: "2026-12-19" });
    await t.oturum.komut("sureIptal", { komutId: "s3", kayitNo: no, neden: "Hata" });
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
  });

  it("a done süre is left as it is", async () => {
    const t = await hazir();
    await t.oturum.komut("sureBelirle", SURE);
    const no = satirlar(t, UYG, "SÜRELER")[0]?.["KCD NO"] ?? "";
    await t.oturum.komut("sureTamamla", { komutId: "s2", kayitNo: no });
    await t.oturum.takvimiOnar();
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(1);
  });

  it("without the line nothing is made", async () => {
    const t = await hazir();
    const { takvim: _yok, ...ham } = SURE;
    await t.oturum.komut("sureBelirle", ham);
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
  });
});

describe("Calendar follows a duruşma's choice", () => {
  const DURUSMA = { komutId: "d1", dosya: "D-0001", tarih: "2026-12-10", saat: "10:30" };
  const durusmaNo = (t: SahteOturum) => satirlar(t, SAHTE_DOSYA.durusma as string, "DURUŞMALAR")[0]?.["KCD NO"] ?? "";

  it("is on by default, Deniz (Basil), with the sorumlu invited; added with the line off it makes none", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", DURUSMA);
    expect(t.takvim.olaylar(KCD_DURUSMA)).toHaveLength(1);
    expect(t.takvim.olaylar(KCD_DURUSMA)[0]).toMatchObject({ renk: "10", baslik: "Duruşma · D-0001 · Kurgu Ltd" });
    const k = await hazir();
    await k.oturum.komut("durusmaEkle", { ...DURUSMA, takvim: "yok" });
    expect(k.takvim.olaylar(KCD_DURUSMA)).toEqual([]);
    expect(satirlar(k, SAHTE_DOSYA.durusma as string, "DURUŞMALAR")[0]?.["TAKVİM KİMLİĞİ"]).toBe("yok");
  });

  it("switching it off cancels the entry, switching it on makes it again, invited names are kept after the id", async () => {
    const t = await hazir();
    await t.oturum.komut("durusmaEkle", DURUSMA);
    const no = durusmaNo(t);
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s1", tur: "durusma", kayitNo: no, durum: "yok" });
    expect(t.takvim.olaylar(KCD_DURUSMA)).toEqual([]);
    t.ileri(90_000);
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s2", tur: "durusma", kayitNo: no, durum: "ekle", kisiler: ["SK"] });
    for (let i = 0; i < 50 && !t.takvim.olaylar(KCD_DURUSMA)[0]; i++) await bekle();
    expect([...(t.takvim.olaylar(KCD_DURUSMA)[0]?.katilimcilar ?? [])].sort()).toEqual(["ayse@example.test", "selim@example.test"]);
    const hucre = satirlar(t, SAHTE_DOSYA.durusma as string, "DURUŞMALAR")[0]?.["TAKVİM KİMLİĞİ"];
    expect(hucre).toBe(`${t.takvim.olaylar(KCD_DURUSMA)[0]?.id}|SK`);
  });
});

// test records are hidden from every screen, so nobody can see or switch off an entry made for one
describe("Calendar and the hidden test records", () => {
  const DENEME = { komutId: "d1", dosya: "D-9001", tarih: "2026-12-10", saat: "10:30" };
  const no = (t: SahteOturum) => satirlar(t, SAHTE_DOSYA.durusma as string, "DURUŞMALAR")[0]?.["KCD NO"] ?? "";
  /** The fake office's first dava dosya becomes a test dosya (row 2, first column: KCD NO). */
  const denemeDosyasi = () => hazir((t) => t.sheets.elleYaz(DOSYA, "DAVALAR", 2, 1, "D-9001"));
  const goster = (t: SahteOturum, komutId: string, deger: "true" | "false") => t.oturum.komut("ayarYaz", { komutId, anahtar: "denemeKayitlariGoster", deger });

  it("no entry is made for a test hearing or görev while they are hidden; re-sync and the preview leave them out", async () => {
    const t = await denemeDosyasi();
    expect((await t.oturum.komut("durusmaEkle", DENEME)).yanit.durum).toBe("yazildi");
    expect((await t.oturum.komut("gorevEkle", { ...EKLE, dosya: "D-9001" })).yanit.durum).toBe("yazildi");
    await t.oturum.takvimiOnar();
    expect(t.takvim.olaylar(KCD_DURUSMA)).toEqual([]);
    expect(t.takvim.olaylar(KCD_GOREV)).toEqual([]);
    expect(t.oturum.al().takvim).toEqual({ durum: "esit" });
    const a = takvimAdaylari(t.oturum.al().magaza!, "2026-11-20");
    expect(a.ok && a.deger.adaylar.filter((x) => x.kayitNo === no(t) || x.kayitNo === gorevNo(t))).toEqual([]);
  });

  it("with the test records shown they follow the calendar like any other", async () => {
    const t = await denemeDosyasi();
    await goster(t, "a1", "true");
    await t.oturum.komut("durusmaEkle", DENEME);
    for (let i = 0; i < 50 && !t.takvim.olaylar(KCD_DURUSMA)[0]; i++) await bekle();
    expect(t.takvim.olaylar(KCD_DURUSMA)).toHaveLength(1);
  });

  it("an entry the program already made for one is still cancelled when it is switched off", async () => {
    const t = await denemeDosyasi();
    await goster(t, "a1", "true");
    await t.oturum.komut("durusmaEkle", DENEME);
    for (let i = 0; i < 50 && !t.takvim.olaylar(KCD_DURUSMA)[0]; i++) await bekle();
    t.ileri(90_000);
    await goster(t, "a2", "false");
    t.ileri(90_000);
    await t.oturum.komut("takvimSecimiYaz", { komutId: "s1", tur: "durusma", kayitNo: no(t), durum: "yok" });
    for (let i = 0; i < 50 && t.takvim.olaylar(KCD_DURUSMA)[0]; i++) await bekle();
    expect(t.takvim.olaylar(KCD_DURUSMA)).toEqual([]);
  });
});

// a cancel whose Calendar call failed used to be forgotten at the next reload: the re-sync skipped records marked İptal
describe("Onar and records cancelled by their status", () => {
  /** The row's DURUM is written behind the program's back and the office read again: nothing is queued, as after a reload. */
  async function iptalGibi(t: SahteOturum, sekme: "GÖREVLER" | "SÜRELER") {
    const g = t.sheets.hucreler(UYG, sekme) as string[][];
    const b = g.findIndex((r) => r.includes("KCD NO"));
    t.sheets.elleYaz(UYG, sekme, b + 2, (g[b] ?? []).indexOf("DURUM") + 1, "İptal");
    t.ileri(90_000);
    await t.oturum.baglan();
    await t.oturum.takvimiOnar();
  }

  it("the entry of a cancelled görev and of a cancelled süre is cancelled; a person's own entry stays", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", EKLE);
    t.ileri(90_000);
    await t.oturum.komut("sureBelirle", { komutId: "s1", kaynak: "elle", dosya: "D-0001", baslik: "Cevap", sonGun: "2026-12-11", neden: "Elle", takvim: "ekle" });
    for (let i = 0; i < 50 && t.takvim.olaylar(KCD_GOREV).length < 2; i++) await bekle();
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(2);
    const kendi = await t.takvim.olustur(KCD_GOREV, { takvim: KCD_GOREV, baslik: "Elle yazılan", yer: "", baslangic: "2026-12-11", bitis: "2026-12-12", tumGun: true, aciklama: "", katilimcilar: [], renk: "" });
    expect(kendi.ok).toBe(true);
    await iptalGibi(t, "GÖREVLER");
    await iptalGibi(t, "SÜRELER");
    expect(t.takvim.olaylar(KCD_GOREV).map((o) => o.baslik)).toEqual(["Elle yazılan"]);
    expect(t.oturum.al().takvim).toEqual({ durum: "esit" });
  });

  it("a real connection failure is not hidden behind a calendar that is only switched off for writing", async () => {
    const t = await hazir(ayhDosyasi);
    // first the record whose calendar can not be reached (no dosya: the main büro), then the one that is not written at all
    t.takvim.hataVer("baglanti_yok", 100);
    expect((await t.oturum.komut("gorevEkle", { komutId: "g9", is: "Büro işi", son: "2026-12-10", takvim: "ekle" })).yanit.durum).toBe("yazildi");
    t.ileri(90_000);
    await t.oturum.komut("gorevEkle", EKLE);
    await t.oturum.takvimiOnar();
    expect(t.oturum.al().takvim).toMatchObject({ durum: "bekliyor", kod: "baglanti_yok" });
  });
});

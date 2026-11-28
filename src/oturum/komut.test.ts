import { describe, expect, it } from "vitest";
import type { Deger, KayitNo } from "../cekirdek/kayit";
import { depoSahte } from "../google/depo.sahte";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import type { Plan } from "../veri/plan";
import { bekleyenKur } from "./bekleyen";
import { cihazDeposu } from "../google/depo";
import { komutKos } from "./komutKos";
import { kur as ofisKur } from "./sahteKur";
import { oturumKur, type Oturum } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

const DOSYA = SAHTE_DOSYA.dosya ?? "";
const DAVALAR = 191406802;
const SIMDI = Date.parse("2026-11-23T10:00:00Z");
const no = (s: string) => s as KayitNo;

function plan(id = "k1", sonra: Deger = "İstinaf", once: Deger = "Derdest"): Plan {
  return { komutId: id, ad: "Durum değişti", kim: "AY", at: "2026-11-23T09:59:00Z", adimlar: [{ tur: "yaz", ref: { dosya: DOSYA, sekmeId: DAVALAR, kayitNo: no("D-0001") }, hucreler: [{ alan: "durum", once, sonra }] }], kirli: [] };
}
const hucre = (f: SahteSheets, satir: number, sutun: number): Deger => f.hucreler(DOSYA, "DAVALAR")[satir - 1]?.[sutun - 1] ?? "";
const DURUM_SUTUN = 4; // KCD NO · MÜVEKKİL · MÜVEKKİL NO · DURUM

interface Kur {
  o: Oturum;
  f: SahteSheets;
  depo: ReturnType<typeof depoSahte>;
  /** The plug the session sees; `yazHatasi` makes writes fail. */
  ayar: { yazHatasi: boolean; kirli: string[] };
  saat: { simdi: number };
}

async function kur(secenek: { baglan?: boolean; depo?: ReturnType<typeof depoSahte>; cihaz?: string } = {}): Promise<Kur> {
  const f = sheetsSahte();
  sahteOfisKur(f);
  const depo = secenek.depo ?? depoSahte();
  const ayar = { yazHatasi: false, kirli: [] as string[] };
  const saat = { simdi: SIMDI };
  const plug: SheetsPlug = { ...f, yaz: async (d, a, v) => (ayar.yazHatasi ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v)) };
  const o = oturumKur({ depo, sheets: async () => plug, simdi: () => new Date(saat.simdi), uuid: () => "u", cihaz: secenek.cihaz ?? "mac1", kirliFormlar: () => ayar.kirli });
  await o.ac();
  await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  if (secenek.baglan !== false) {
    await o.baglan();
    await o.kisiSec("ayse@example.test", "gizli1");
  }
  return { o, f, depo, ayar, saat };
}

describe("commands through the session", () => {
  it("writes the cell, reads it back and leaves nothing waiting", async () => {
    const t = await kur();
    expect(await t.o.komutCalistir(plan())).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("İstinaf");
    expect(t.o.al().bekleyen).toEqual([]);
  });

  it("refuses before a connection, and puts nothing on the list", async () => {
    const t = await kur({ baglan: false });
    expect(await t.o.komutCalistir(plan())).toEqual({ durum: "reddedildi", kod: "bagli_degil" });
    expect(t.o.al().bekleyen).toEqual([]);
  });

  it("a refusal is shown to the person and is not a waiting item", async () => {
    const t = await kur();
    const p = plan();
    const a = p.adimlar[0];
    if (a?.tur !== "yaz") throw new Error("beklenmedik");
    p.adimlar = [{ ...a, hucreler: [{ alan: "yok_alan", once: "", sonra: "x" }] }];
    expect(await t.o.komutCalistir(p)).toMatchObject({ durum: "reddedildi", kod: "sutun_yok" });
    expect(t.o.al().bekleyen).toEqual([]);
  });
});

describe("Google trouble keeps the change", () => {
  it("a write that cannot reach Google waits, is stored under this device, and is written by Şimdi yaz", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    const y = await t.o.komutCalistir(plan());
    expect(y).toMatchObject({ durum: "bekliyor", kod: "baglanti_yok" });
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("Derdest");
    expect(t.o.al().bekleyen.map((x) => [x.id, x.durum, x.neden])).toEqual([["k1", "bekliyor", "baglanti_yok"]]);
    expect(t.depo.anahtarlar()).toContain("mac1~bekleyenler/k1");
    t.ayar.yazHatasi = false;
    t.saat.simdi += 10_000;
    await t.o.bekleyenDene();
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("İstinaf");
    expect(t.o.al().bekleyen).toEqual([]);
    expect(t.depo.anahtarlar().filter((k) => k.includes("bekleyenler"))).toEqual([]);
  });

  it("pressing the same command twice is one item, and running it again writes nothing twice", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    await t.o.komutCalistir(plan());
    expect(t.o.al().bekleyen).toHaveLength(1);
    expect(t.o.al().bekleyen[0]?.deneme).toBe(2);
    t.ayar.yazHatasi = false;
    t.saat.simdi += 600_000;
    await t.o.bekleyenDene();
    await t.o.bekleyenDene();
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("İstinaf");
  });

  it("a retry is not tried before its back-off ends, unless the person presses Yeniden dene", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    t.ayar.yazHatasi = false;
    await t.o.bekleyenDene(); // not due yet
    expect(t.o.al().bekleyen).toHaveLength(1);
    await t.o.bekleyenDene("k1"); // one item, now
    expect(t.o.al().bekleyen).toEqual([]);
  });
});

describe("a conflict is the person's decision", () => {
  async function celisen() {
    const t = await kur();
    t.f.elleYaz(DOSYA, "DAVALAR", 2, DURUM_SUTUN, "Kapandı");
    const y = await t.o.komutCalistir(plan());
    return { t, y };
  }

  it("is kept with both values and never retried by itself", async () => {
    const { t, y } = await celisen();
    expect(y.durum).toBe("cakisma");
    expect(t.o.al().bekleyen[0]).toMatchObject({ durum: "cakisma", sonraki: null });
    t.saat.simdi += 1e9;
    await t.o.bekleyenDene();
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("Kapandı");
  });

  it("Benimkini yaz writes my value over what the sheet holds now, and the item goes", async () => {
    const { t } = await celisen();
    const y = await t.o.benimkiniYaz("k1");
    expect(y).toMatchObject({ durum: "yazildi" });
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("İstinaf");
    expect(t.o.al().bekleyen).toEqual([]);
  });

  it("Benimkini yaz is a conflict again when a third person changed the cell in between", async () => {
    const { t } = await celisen();
    t.f.elleYaz(DOSYA, "DAVALAR", 2, DURUM_SUTUN, "Yargıtay");
    expect((await t.o.benimkiniYaz("k1"))).toMatchObject({ durum: "cakisma" });
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("Yargıtay");
  });

  it("Kayıttakini koru drops the item and leaves the sheet alone", async () => {
    const { t } = await celisen();
    expect(await t.o.tablodakiniKoru("k1")).toBeNull();
    expect(t.o.al().bekleyen).toEqual([]);
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("Kapandı");
  });

  it("both answers refuse an item that is not a conflict or not there", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    expect(await t.o.benimkiniYaz("k1")).toEqual({ kod: "cakisma_degil" });
    expect(await t.o.tablodakiniKoru("k1")).toEqual({ kod: "cakisma_degil" });
    expect(await t.o.benimkiniYaz("yok")).toEqual({ kod: "kayit_yok" });
    expect(await t.o.tablodakiniKoru("yok")).toEqual({ kod: "kayit_yok" });
  });
});

describe("a clash that the second attempt gets through", () => {
  it("D-01: answers with the second attempt, not with the clash it overtook", async () => {
    const t = await kur();
    const m = t.o.al().magaza;
    if (!m) throw new Error("bağlanamadı");
    const kayitli: boolean[] = [];
    const y = await komutKos(
      {
        magaza: () => m,
        magazaYaz: () => undefined,
        sheets: async () => t.f,
        onbellekli: (x) => x,
        kim: () => "AY",
        simdi: () => new Date(SIMDI),
        pasif: () => [],
        cihazEki: () => "m1",
        calistir: async (p, kaydet) => {
          kayitli.push(kaydet);
          return kaydet
            ? { durum: "yazildi", komutId: p.komutId }
            : { durum: "cakisma", komutId: p.komutId, cakismalar: [{ ref: { dosya: DOSYA, sekmeId: DAVALAR, kayitNo: no("D-0001") }, alan: "durum", tablodaki: "Kapandı", benimki: "İstinaf" }] };
        },
      },
      "muvekkilEkle",
      { komutId: "m1", ad: "Deneme Kişi Bir" },
    );
    expect(kayitli).toEqual([false, true]);
    expect(y.yanit).toEqual({ durum: "yazildi", komutId: "m1" });
  });
});

describe("the sign-in ran out while working", () => {
  async function bitmisOturum() {
    const hava = { giris: false, kisi: "ayse@example.test" as string | null | undefined };
    const k = await ofisKur({}, (f) => ({
      ...f,
      yaz: async (d, a, v) => (hava.giris ? f.yaz(d, a, v) : { ok: false, kod: "giris_yok" }),
      yazCok: async (d, l, b) => (hava.giris ? f.yazCok(d, l, b) : { ok: false, kod: "giris_yok" }),
    }), { simdikiKisi: async () => hava.kisi });
    await k.o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118", son: "2026-11-27" });
    return { o: k.o, hava };
  }

  it("says so, keeps the change, and writes it once the same person has signed in again", async () => {
    const { o, hava } = await bitmisOturum();
    expect(o.al().girisGerekli).toBe(true);
    expect(o.al().bekleyen).toHaveLength(1);
    hava.kisi = null;
    expect(await o.girisDenetle()).toBe("giris_yok");
    hava.kisi = "AYSE@example.test";
    hava.giris = true;
    expect(await o.girisDenetle()).toBe("tamam");
    expect(o.al().girisGerekli).toBe(false);
    expect(o.al().bekleyen).toHaveLength(0);
  });

  it("another person signing in gets none of it, and no answer changes nothing", async () => {
    const { o, hava } = await bitmisOturum();
    hava.kisi = undefined;
    expect(await o.girisDenetle()).toBe("bilinmiyor");
    hava.kisi = "baska@example.test";
    hava.giris = true;
    expect(await o.girisDenetle()).toBe("baska_kisi");
    expect(o.al().bekleyen).toHaveLength(1);
  });
});

describe("an earlier session's items", () => {
  it("are found at open before anything connects, then written once connected", async () => {
    const depo = depoSahte();
    const onceki = bekleyenKur(cihazDeposu(depo, "mac1"), "mac1");
    await onceki.kaydet(plan(), { durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" }, SIMDI - 3_600_000);
    const t = await kur({ baglan: false, depo });
    expect(t.o.al().acilis).toEqual({ durum: "profil_sec" }); // pointer set during kur; items are known from the open
    expect(t.o.al().bekleyen.map((x) => [x.id, x.oncekiOturum])).toEqual([["k1", true]]);
    await t.o.baglan();
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("İstinaf");
    expect(t.o.al().bekleyen).toEqual([]);
  });

  it("make a known device open on the next-open state, before anything connects", async () => {
    const t = await kur(); // leaves the pointer and the person on the device
    await bekleyenKur(cihazDeposu(t.depo, "mac1"), "mac1").kaydet(plan(), { durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" }, SIMDI);
    const yeni = oturumKur({ depo: t.depo, sheets: async () => t.f, simdi: () => new Date(SIMDI), uuid: () => "u", cihaz: "mac1" });
    await yeni.ac();
    expect(yeni.al().acilis).toEqual({ durum: "onceki_oturum" });
    expect(yeni.al().asama).toBe("bos");
  });

  it("another device's items are not replayed here", async () => {
    const depo = depoSahte();
    await bekleyenKur(cihazDeposu(depo, "win2"), "win2").kaydet(plan(), { durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" }, SIMDI);
    const t = await kur({ depo });
    expect(t.o.al().bekleyen).toEqual([]);
    expect(hucre(t.f, 2, DURUM_SUTUN)).toBe("Derdest");
  });
});

describe("the end-of-session dialog", () => {
  it("opens instead of closing while a change waits, and 'Forma dön' closes only the dialog", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    expect(await t.o.cikisYap()).toBe(false);
    expect(t.o.al().oturumSonu).toMatchObject({ n: 1 });
    expect(t.o.al().profil).not.toBeNull();
    t.o.oturumSonuIptal();
    expect(t.o.al().oturumSonu).toBeNull();
    expect(t.o.al().bekleyen).toHaveLength(1);
  });

  it("guards a disconnect and a change of person the same way", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    expect(t.o.baglantiyiKes()).toBe(false);
    expect(t.o.al().magaza).not.toBeNull();
    expect(await t.o.profiliDegistir()).toBe(false);
    expect(t.o.al().profil).not.toBeNull();
  });

  it("an open unsaved form counts as one item and also stops the exit", async () => {
    const t = await kur();
    t.ayar.kirli = ["Yeni görev formu — kaydedilmedi"];
    expect(t.o.baglantiyiKes()).toBe(false);
    expect(t.o.al().oturumSonu).toMatchObject({ n: 1, formlar: [{ ad: "Yeni görev formu — kaydedilmedi" }] });
  });

  it("'Vazgeç ve kapat' gives the items up and goes ahead", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    expect(await t.o.cikisYap({ onay: true })).toBe(true);
    expect(t.o.al()).toMatchObject({ profil: null, magaza: null, oturumSonu: null, bekleyen: [] });
    expect(t.depo.anahtarlar().filter((k) => k.includes("bekleyenler"))).toEqual([]);
  });

  it("closes at once when nothing waits", async () => {
    const t = await kur();
    expect(t.o.baglantiyiKes()).toBe(true);
    expect(t.o.al().oturumSonu).toBeNull();
  });
});

describe("giving up an item", () => {
  it("needs the second click, an item of mine, and removes it from the database", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    await t.o.komutCalistir(plan());
    expect(await t.o.bekleyenVazgec(["k1"], false)).toEqual({ kod: "onay_gerekli" });
    expect(await t.o.bekleyenVazgec([], true)).toEqual({ kod: "zorunlu_alan" });
    expect(await t.o.bekleyenVazgec(["yok"], true)).toEqual({ kod: "kayit_yok" });
    expect(await t.o.bekleyenVazgec(["k1"], true)).toBeNull();
    expect(t.o.al().bekleyen).toEqual([]);
    expect(t.depo.anahtarlar().filter((k) => k.includes("bekleyenler"))).toEqual([]);
  });
});

describe("the database fails", () => {
  it("keeps the list in memory and says it is not stored", async () => {
    const t = await kur();
    t.ayar.yazHatasi = true;
    t.depo.bozul(5);
    await t.o.komutCalistir(plan());
    expect(t.o.al().bekleyen).toHaveLength(1);
    expect(t.o.al().bekleyenKalici).toBe(false);
  });
});

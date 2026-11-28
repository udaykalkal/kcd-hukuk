import { describe, expect, it } from "vitest";
import type { KayitNo } from "../cekirdek/kayit";
import type { Yanit } from "../cekirdek/yanit";
import { depoSahte } from "../google/depo.sahte";
import type { Plan } from "../veri/plan";
import { benimkiniYazPlani, bekleyenCip, bekleyenKur, bekleyenListesi, bekleyenMetni, kayitBekleme, nedenMetni, ogeYap, oturumSonuOzeti, vazgecKontrol, yenidenDenenebilir, type BekleyenOge } from "./bekleyen";

const SIMDI = Date.parse("2026-11-23T10:00:00Z");
const no = (s: string) => s as KayitNo;
const ref = { dosya: "dosyaA0000000001", sekmeId: 11, kayitNo: no("D-0001") };

function plan(id = "k1", sonra = "İstinaf"): Plan {
  return { komutId: id, ad: "Durum değişti", kim: "AY", at: "2026-11-23T09:50:00Z", adimlar: [{ tur: "yaz", ref, hucreler: [{ alan: "durum", once: "Derdest", sonra }] }], kirli: [] };
}
const bekliyor = (kod: "kota" | "baglanti_yok" | "dogrulanamadi" = "baglanti_yok"): Yanit => ({ durum: "bekliyor", komutId: "k1", kod });
const cakisma = (): Yanit => ({ durum: "cakisma", komutId: "k1", cakismalar: [{ ref, alan: "durum", tablodaki: "Kapandı", benimki: "İstinaf" }] });

function oge(y: Yanit, o: Partial<BekleyenOge> = {}): BekleyenOge {
  const x = ogeYap(plan(), y, undefined, "mac1", SIMDI);
  if (!x) throw new Error("beklenmedik");
  return { ...x, ...o };
}

describe("what becomes a waiting item", () => {
  it("a wait, a partial write and a conflict wait; a success and a refusal do not", () => {
    expect(ogeYap(plan(), bekliyor(), undefined, "mac1", SIMDI)).toMatchObject({ id: "k1", durum: "bekliyor", neden: "baglanti_yok", deneme: 1, oncekiOturum: false });
    expect(ogeYap(plan(), { durum: "kismen", komutId: "k1", kod: "cakisma" }, undefined, "mac1", SIMDI)?.durum).toBe("kismen");
    expect(ogeYap(plan(), cakisma(), undefined, "mac1", SIMDI)).toMatchObject({ durum: "cakisma", sonraki: null });
    expect(ogeYap(plan(), { durum: "yazildi", komutId: "k1" }, undefined, "mac1", SIMDI)).toBeNull();
    expect(ogeYap(plan(), { durum: "reddedildi", kod: "sutun_yok" }, undefined, "mac1", SIMDI)).toBeNull();
  });

  it("each failed retry backs off longer, and Google's own number wins", () => {
    const bir = oge(bekliyor("kota"));
    expect(bir.sonraki).toBe(SIMDI + 2000);
    const iki = ogeYap(plan(), bekliyor("kota"), bir, "mac1", SIMDI, null);
    expect([iki?.deneme, iki?.sonraki]).toEqual([2, SIMDI + 4000]);
    expect(ogeYap(plan(), bekliyor("kota"), bir, "mac1", SIMDI, 40)?.sonraki).toBe(SIMDI + 40_000);
  });
});

describe("a refusal that comes late (D-02)", () => {
  const red: Yanit = { durum: "reddedildi", kod: "sutun_yok" };
  it("keeps the waiting change, marked, instead of dropping it without a word", () => {
    const bir = oge(bekliyor());
    const iki = ogeYap(plan(), red, bir, "mac1", SIMDI + 60_000);
    expect(iki).toMatchObject({ id: "k1", durum: "reddedildi", neden: "sutun_yok", sonraki: null, deneme: 2, plan: bir.plan });
  });

  it("is never tried by itself; the person retries it or gives it up, and is told it was not saved", () => {
    const o = ogeYap(plan(), red, oge(bekliyor()), "mac1", SIMDI) as BekleyenOge;
    expect(yenidenDenenebilir(o, SIMDI + 3_600_000)).toBe(false);
    const satir = bekleyenListesi([o], o.kim, "mac1", SIMDI)[0];
    expect(satir?.eylemler).toEqual(["yenidenDene", "vazgec"]);
    expect(satir?.nedenMetni).toMatch(/^Kaydedilmedi · /);
    // the banner appears at once, not after the two minutes a mere wait gets
    expect(bekleyenCip([o], "mac1", Date.parse(o.at))?.bant).toBe(true);
  });
});

describe("the mark on a record that is not saved yet", () => {
  it("says it waits, or that it was not saved; nothing for a record with no waiting change", () => {
    const no = "D-0001";
    expect(kayitBekleme([oge(bekliyor())], no)).toBe("Bekliyor");
    expect(kayitBekleme([oge(cakisma())], no)).toBe("Kaydedilmedi");
    expect(kayitBekleme([oge(bekliyor()), ogeYap(plan(), { durum: "reddedildi", kod: "sutun_yok" }, oge(bekliyor()), "mac1", SIMDI) as BekleyenOge], no)).toBe("Kaydedilmedi");
    expect(kayitBekleme([oge(bekliyor())], "D-9999")).toBe("");
  });
});

describe("when a retry is due", () => {
  it("never for a conflict, and not before the back-off ends", () => {
    expect(yenidenDenenebilir(oge(cakisma()), SIMDI + 1e9)).toBe(false);
    const o = oge(bekliyor("kota"));
    expect(yenidenDenenebilir(o, SIMDI + 1000)).toBe(false);
    expect(yenidenDenenebilir(o, SIMDI + 2000)).toBe(true);
    expect(yenidenDenenebilir(oge(bekliyor()), SIMDI)).toBe(false); // 2 s after the first failure too
  });
});

describe("reasons in plain Turkish", () => {
  it("counts the quota wait down, and names the other reasons", () => {
    const o = oge(bekliyor("kota"), { sonraki: SIMDI + 40_000 });
    expect(nedenMetni(o, SIMDI)).toBe("Dakikalık sınır — 40 sn sonra denenecek");
    expect(nedenMetni(o, SIMDI + 39_500)).toBe("Dakikalık sınır — 1 sn sonra denenecek");
    expect(nedenMetni(oge(cakisma()), SIMDI)).toBe("Bu bilgi siz açtıktan sonra değişti.");
    expect(nedenMetni(oge(bekliyor()), SIMDI)).toBe("Sunucuya ulaşılamıyor; internet bağlantınızı kontrol edin.");
    expect(nedenMetni(oge({ durum: "kismen", komutId: "k1", kod: "cakisma" }), SIMDI)).toContain("Kısmen yazıldı");
  });
});

describe("the list", () => {
  it("a conflict offers my value, the sheet's value, or giving up; only on my own device and for me", () => {
    const s = bekleyenListesi([oge(cakisma())], "AY", "mac1", SIMDI);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ kayitNo: "D-0001", alan: "durum", yeniDeger: "İstinaf", eylemler: ["benimkiniYaz", "tablodakiniKoru", "vazgec"] });
    expect(bekleyenListesi([oge(cakisma())], "SK", "mac1", SIMDI)[0]?.eylemler).toEqual([]);
    expect(bekleyenListesi([oge(cakisma())], "AY", "win2", SIMDI)[0]?.eylemler).toEqual([]);
  });

  it("a quota wait with time left offers only giving up; when due it offers a retry", () => {
    const o = oge(bekliyor("kota"), { sonraki: SIMDI + 40_000 });
    expect(bekleyenListesi([o], "AY", "mac1", SIMDI)[0]?.eylemler).toEqual(["vazgec"]);
    expect(bekleyenListesi([o], "AY", "mac1", SIMDI + 41_000)[0]?.eylemler).toEqual(["simdiYaz", "yenidenDene", "vazgec"]);
  });

  it("a plan of several cells is a group with its size", () => {
    const p = plan();
    const a = p.adimlar[0];
    if (a?.tur !== "yaz") throw new Error("beklenmedik");
    p.adimlar = [{ ...a, hucreler: [...a.hucreler, { alan: "muvekkil", once: "A", sonra: "B" }] }];
    const x = ogeYap(p, { durum: "kismen", komutId: "k1", kod: "kota" }, undefined, "mac1", SIMDI);
    expect(x && bekleyenListesi([x], "AY", "mac1", SIMDI).map((r) => r.grup)).toEqual([{ ad: "Durum değişti", kalan: 2 }, { ad: "Durum değişti", kalan: 2 }]);
  });

  it("the text to copy has places and reasons and never a value", () => {
    const m = bekleyenMetni([oge(bekliyor())], SIMDI);
    expect(m).toContain("1 değişiklik kayıtlara yazılamadı.");
    expect(m).toContain("D-0001 · durum");
    expect(m).not.toContain("İstinaf");
  });
});

describe("the chip and the end-of-session summary", () => {
  it("is amber with the count, a banner after two minutes, and names other devices' items", () => {
    const benim = oge(bekliyor(), { at: new Date(SIMDI - 30_000).toISOString() });
    const baska = oge(bekliyor(), { id: "k2", cihaz: "win2", kim: "SK" });
    const c = bekleyenCip([benim, baska], "mac1", SIMDI);
    expect(c).toMatchObject({ metin: "1 değişiklik kayıtlara yazılamadı", ton: "uyari", bekleyen: 1, bant: false, digerCihazlar: [{ kim: "SK", n: 1 }] });
    expect(bekleyenCip([benim], "mac1", SIMDI + 3 * 60_000)?.bant).toBe(true);
    expect(bekleyenCip([baska], "mac1", SIMDI)).toBeNull();
    expect(bekleyenCip([], "mac1", SIMDI)).toBeNull();
  });

  it("counts an open unsaved form as one item", () => {
    const o = oturumSonuOzeti([oge(bekliyor())], ["Yeni görev formu — kaydedilmedi"], "AY", "mac1", SIMDI);
    expect(o.n).toBe(2);
    expect(o.formlar).toEqual([{ ad: "Yeni görev formu — kaydedilmedi" }]);
    expect(o.satirlar).toHaveLength(1);
  });
});

describe("giving up", () => {
  const L = [oge(bekliyor())];
  it("needs a list, the second click, an existing item and my own device", () => {
    expect(vazgecKontrol(L, [], true, "AY", "mac1")).toEqual({ kod: "zorunlu_alan" });
    expect(vazgecKontrol(L, ["k1"], false, "AY", "mac1")).toEqual({ kod: "onay_gerekli" });
    expect(vazgecKontrol(L, ["yok"], true, "AY", "mac1")).toEqual({ kod: "kayit_yok" });
    expect(vazgecKontrol(L, ["k1"], true, "SK", "mac1")).toEqual({ kod: "baskasinin" });
    expect(vazgecKontrol(L, ["k1"], true, "AY", "win2")).toEqual({ kod: "baskasinin" });
    expect(vazgecKontrol(L, ["k1"], true, "AY", "mac1")).toMatchObject({ ok: true });
  });
});

describe("keeping my value after a conflict", () => {
  it("writes my value over what the sheet holds now, so a third change is a conflict again", () => {
    const r = benimkiniYazPlani(oge(cakisma()), "AY", "mac1", "k9", "2026-11-23T10:05:00Z");
    expect(r).toMatchObject({ ok: true });
    if ("ok" in r) expect(r.plan.adimlar).toEqual([{ tur: "yaz", ref, hucreler: [{ alan: "durum", once: "Kapandı", sonra: "İstinaf" }] }]);
  });
  it("keeps the whole original plan: cells without a conflict stay as they were", () => {
    const uc: Plan = { ...plan(), adimlar: [{ tur: "yaz", ref, hucreler: [{ alan: "durum", once: "Derdest", sonra: "İstinaf" }] }, { tur: "yaz", ref: { ...ref, kayitNo: no("D-0002") }, hucreler: [{ alan: "durum", once: "A", sonra: "B" }] }, { tur: "yaz", ref: { ...ref, kayitNo: no("D-0003") }, hucreler: [{ alan: "durum", once: "C", sonra: "D" }, { alan: "esas", once: "", sonra: "2026/1" }] }] };
    const r = benimkiniYazPlani({ ...oge(cakisma()), plan: uc }, "AY", "mac1", "k9", "x");
    expect("ok" in r).toBe(true);
    if ("ok" in r) {
      expect(r.plan.adimlar).toHaveLength(3);
      expect(r.plan.adimlar[0]).toEqual({ tur: "yaz", ref, hucreler: [{ alan: "durum", once: "Kapandı", sonra: "İstinaf" }] });
      expect(r.plan.adimlar[1]).toEqual(uc.adimlar[1]);
      expect(r.plan.adimlar[2]).toEqual(uc.adimlar[2]);
    }
  });
  it("an id clash of a new record cannot be answered with my value: refused, the item stays", () => {
    const ekle: Plan = { ...plan(), adimlar: [{ tur: "ekle", sekme: { dosya: ref.dosya, sekmeId: 11 }, kayitNo: no("G-0001-kk"), degerler: { kayit: "G-0001-kk" } }] };
    const c: Yanit = { durum: "cakisma", komutId: "k1", cakismalar: [{ ref: { ...ref, kayitNo: no("G-0001-kk") }, alan: "kayit", tablodaki: "G-0001-kk", benimki: "G-0001-kk" }] };
    expect(benimkiniYazPlani(ogeYap(ekle, c, undefined, "mac1", SIMDI) ?? undefined, "AY", "mac1", "k9", "x")).toEqual({ kod: "numara_baska_kayitta" });
  });
  it("is refused for another person's item, a missing item and an item with no conflict", () => {
    expect(benimkiniYazPlani(oge(cakisma()), "SK", "mac1", "k9", "x")).toEqual({ kod: "baskasinin" });
    expect(benimkiniYazPlani(undefined, "AY", "mac1", "k9", "x")).toEqual({ kod: "kayit_yok" });
    expect(benimkiniYazPlani(oge(bekliyor()), "AY", "mac1", "k9", "x")).toEqual({ kod: "cakisma_degil" });
  });
});

describe("the store", () => {
  it("keeps an item in the database under this device and removes it once written", async () => {
    const d = depoSahte();
    const b = bekleyenKur(d, "mac1");
    await b.kaydet(plan(), bekliyor(), SIMDI);
    expect(b.liste()).toHaveLength(1);
    expect(d.anahtarlar()).toEqual(["bekleyenler/k1"]);
    await b.kaydet(plan(), { durum: "yazildi", komutId: "k1" }, SIMDI);
    expect(b.liste()).toHaveLength(0);
    expect(d.anahtarlar()).toEqual([]);
  });

  it("the same command pressed again is the same item, with one more attempt", async () => {
    const b = bekleyenKur(depoSahte(), "mac1");
    await b.kaydet(plan(), bekliyor("kota"), SIMDI);
    await b.kaydet(plan(), bekliyor("kota"), SIMDI + 5000);
    expect(b.liste()).toHaveLength(1);
    expect(b.liste()[0]?.deneme).toBe(2);
  });

  it("finds earlier sessions' items at open and marks them", async () => {
    const d = depoSahte();
    await bekleyenKur(d, "mac1").kaydet(plan(), bekliyor(), SIMDI);
    const yeni = bekleyenKur(d, "mac1");
    await yeni.yukle();
    expect(yeni.liste().map((x) => [x.id, x.oncekiOturum])).toEqual([["k1", true]]);
  });

  it("keeps the list in memory when the database fails, and says it is not stored", async () => {
    const d = depoSahte();
    const b = bekleyenKur(d, "mac1");
    d.bozul();
    await b.kaydet(plan(), bekliyor(), SIMDI);
    expect(b.liste()).toHaveLength(1);
    expect(b.kalici()).toBe(false);
    await b.kaydet(plan("k2"), bekliyor(), SIMDI);
    expect(b.kalici()).toBe(true);
  });

  it("tells subscribers when the list changes", async () => {
    const b = bekleyenKur(depoSahte(), "mac1");
    let n = 0;
    const iptal = b.abone(() => n++);
    await b.kaydet(plan(), bekliyor(), SIMDI);
    await b.sil("k1");
    iptal();
    await b.kaydet(plan("k2"), bekliyor(), SIMDI);
    expect(n).toBe(2);
  });

  it("deleting an unknown id does nothing", async () => {
    const d = depoSahte();
    const b = bekleyenKur(d, "mac1");
    await b.sil("yok");
    expect(b.liste()).toEqual([]);
  });
});

describe("the reason on each cell row", () => {
  it("a conflict item names the conflict only on the cell that conflicts; the others say they wait for it", () => {
    const iki: Plan = { ...plan(), adimlar: [{ tur: "yaz", ref, hucreler: [{ alan: "durum", once: "Derdest", sonra: "İstinaf" }, { alan: "esas", once: "", sonra: "2026/1" }] }] };
    const s = bekleyenListesi([{ ...oge(cakisma()), plan: iki }], "AY", "mac1", SIMDI);
    expect(s.map((x) => [x.alan, x.nedenMetni])).toEqual([["durum", "Bu bilgi siz açtıktan sonra değişti."], ["esas", "Bu kayıt, aynı işlemdeki başka bir bilgi yüzünden bekliyor."]]);
  });
});

describe("one line per waiting change (publish 1.27)", () => {
  it("does not list the program's own activity line", () => {
    const o = oge(bekliyor());
    const once = bekleyenListesi([o], o.kim, "mac1", SIMDI).length;
    const ek = { tur: "ekle", gunluk: true, kayitNo: "ET-1", degerler: {}, sekme: { dosya: "x", sekmeId: 1 } } as never;
    expect(bekleyenListesi([{ ...o, plan: { ...o.plan, adimlar: [...o.plan.adimlar, ek] } }], o.kim, "mac1", SIMDI)).toHaveLength(once);
  });
});

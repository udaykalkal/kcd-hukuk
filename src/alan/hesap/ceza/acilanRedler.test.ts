import { describe, expect, it } from "vitest";
import { mirasTanim, sakliPayTanim } from "../aile/miras";
import type { Hesap } from "../isCezaKit";
import { sermayeGiderTanim } from "../ticaret/ticaret";
import { davaZamanasimiTanim } from "./zamanasimi";
import { ertelemeTanim } from "./erteleme";
import { evHapsiMahsubu, infazTarihleriTanim, mahsup, mahsupTanim, tekerrurTanim } from "./infaz";

/**
 * 20-K-11 (decision D-5): the four refusals that are opened, with worked examples; the five that stay locked, in clearer words.
 * Legal sources of the examples: CMK m.109/6 (7331 s. Kanun), TCK m.31/1, TMK m.497 and m.499, DVK (1) sayılı tablo.
 */
const olur = (h: Hesap): Extract<Hesap, { ok: true }> => {
  if (!h.ok) throw new Error(h.metin);
  return h;
};
const kalemler = (h: Hesap): string[] => (olur(h).sonuc.kalemler ?? []).map((k) => `${k.ad}=${k.deger}`);

describe("(1) mahsup: house arrest counts two days as one (CMK m.109/6)", () => {
  it("floor of half: 9 days → 4, 10 → 5, 1 → 0 (an odd day is not counted)", () => {
    expect([9, 10, 1, 0, 2, 3].map(evHapsiMahsubu)).toEqual([4, 5, 0, 0, 1, 1]);
  });

  it("worked example: 10 days of tutukluluk + 9 days of ev hapsi against 1 year (360 days): 10 + 4 = 14 days, 346 left", () => {
    const h = olur(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }], hapisGun: 360, evHapsiGun: 9 }));
    expect(h.deger).toMatchObject({ gun: 14, kalan: 346 });
    expect(h.satirlar.map((s) => s.ne).join("\n")).toContain("9 ÷ 2 = 4 gün (artan tek gün sayılmaz)");
    expect(h.satirlar.map((s) => s.kural).join("\n")).toContain("CMK m.109/6");
  });

  it("the adli para cezası: 14 days × 500 TL = 7.000 TL", () => {
    const h = olur(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }], adliPara: 2_000_000 as never, evHapsiGun: 9 }));
    expect(h.deger).toMatchObject({ gun: 14, kalan: 1_300_000 });
  });

  it("through the form: the days are asked apart; none given is asked for, none counted as one-to-one", () => {
    const g = { donemler: "01.01.2024 - 10.01.2024", hapis: "1 yıl", evHapsi: "var" };
    const eksik = mahsupTanim.hesapla(g);
    expect(eksik).toMatchObject({ ok: false, alan: "evHapsiGun" });
    expect(olur(mahsupTanim.hesapla({ ...g, evHapsiGun: "9" })).deger).toMatchObject({ gun: 14 });
    // "Yok": the days are not asked and nothing changes
    expect(olur(mahsupTanim.hesapla({ ...g, evHapsi: "yok", evHapsiGun: "9" })).deger).toMatchObject({ gun: 10 });
    // only house arrest, no period at all
    expect(olur(mahsupTanim.hesapla({ donemler: "", hapis: "1 yıl", evHapsi: "var", evHapsiGun: "20" })).deger).toMatchObject({ gun: 10 });
  });
});

describe("(2) erteleme under 12 is an answer, not a refusal (TCK m.31/1)", () => {
  it("answers 'Ceza sorumluluğu yoktur (TCK m.31/1)' with nothing to ertele", () => {
    const h = olur(ertelemeTanim.hesapla({ ceza: "1 yıl", yas: "11", tarih: "2026-08-01" }));
    expect(h.sonuc.buyuk).toBe("Ceza sorumluluğu yoktur (TCK m.31/1)");
    expect(h.deger).toMatchObject({ erteleme: 0, hagb: 0 });
    expect(h.satirlar[0]?.kural).toBe("TCK m.31/1");
    expect(olur(ertelemeTanim.hesapla({ ceza: "1 yıl", yas: "0", tarih: "2026-08-01" })).sonuc.buyuk).toContain("TCK m.31/1");
  });
});

describe("(3) sermayegider: one switch for the stamp duty exemption", () => {
  const g = { artirim: "1.000.000,00", damga: "0,948", rekabet: "0,04", sicil: "1.000,00", ilan: "1.000,00", diger: "0,00" };
  it("off: the rate of the table is used (9.480,00 TL) and the answer says no exemption was applied", () => {
    const h = olur(sermayeGiderTanim.hesapla(g));
    expect(h.sonuc.buyuk).toBe("11.880,00 TL");
    expect(h.uyarilar[0]).toContain("istisnası uygulanmadı");
  });
  it("on: the stamp duty is 0 whatever the table says (11.880 − 9.480 = 2.400,00 TL)", () => {
    const h = olur(sermayeGiderTanim.hesapla({ ...g, damgaIstisna: "evet" }));
    expect(h.sonuc.buyuk).toBe("2.400,00 TL");
    expect(h.uyarilar[0]).toContain("damga vergisi 0 alındı");
  });
});

describe("(4) miras and saklı pay: the third zümre with the grandparents one by one (TMK m.497, m.499)", () => {
  const bos = { altsoy: "0", anne: "olu-yok", baba: "olu-yok", es: "hayir" };
  const dort = (a: string, b: string, c: string, d: string, kol: Partial<Record<"a" | "b" | "c" | "d", string>> = {}) => ({
    anneBuyukanne: a, anneBuyukbaba: b, babaBuyukanne: c, babaBuyukbaba: d,
    anneBuyukanneKol: kol.a ?? "", anneBuyukbabaKol: kol.b ?? "", babaBuyukanneKol: kol.c ?? "", babaBuyukbabaKol: kol.d ?? "",
  });
  const SAG = "sag", ALT = "olu-altsoy", YOK = "olu-yok";
  const payi = (g: Record<string, string>): string[] => kalemler(mirasTanim.hesapla({ ...bos, ...g }));

  it("E1 all four alive: one quarter each", () => {
    expect(payi(dort(SAG, SAG, SAG, SAG))).toEqual(["Anne tarafı büyükanne=1/4", "Anne tarafı büyükbaba=1/4", "Baba tarafı büyükanne=1/4", "Baba tarafı büyükbaba=1/4"]);
  });
  it("E2 all four alive with a spouse: the spouse 3/4, each 1/16 (TMK m.499)", () => {
    expect(payi({ ...dort(SAG, SAG, SAG, SAG), es: "evet" })).toEqual(["Sağ kalan eş=3/4", "Anne tarafı büyükanne=1/16", "Anne tarafı büyükbaba=1/16", "Baba tarafı büyükanne=1/16", "Baba tarafı büyükbaba=1/16"]);
  });
  it("E3 one grandparent dead without descendants: the other of the side takes the whole side (1/2); the other side 1/4 + 1/4", () => {
    expect(payi(dort(SAG, SAG, YOK, SAG))).toEqual(["Anne tarafı büyükanne=1/4", "Anne tarafı büyükbaba=1/4", "Baba tarafı büyükbaba=1/2"]);
  });
  it("E4 one grandparent dead with two lines of descendants: the survivor 1/4, each line 1/8", () => {
    expect(payi(dort(SAG, SAG, SAG, ALT, { d: "2" }))).toEqual(["Anne tarafı büyükanne=1/4", "Anne tarafı büyükbaba=1/4", "Baba tarafı büyükanne=1/4", "Baba tarafı büyükbaba altsoyu, kol 1=1/8", "Baba tarafı büyükbaba altsoyu, kol 2=1/8"]);
  });
  it("E5 one side has no heir at all: the other side takes the whole third zümre", () => {
    expect(payi(dort(YOK, YOK, SAG, SAG))).toEqual(["Baba tarafı büyükanne=1/2", "Baba tarafı büyükbaba=1/2"]);
  });
  it("E6 with a spouse and the descendants of both grandparents of one side: 3/4 + 1/16 + 1/16 + 1/16 + 3 × 1/48", () => {
    expect(payi({ ...dort(SAG, SAG, ALT, ALT, { c: "1", d: "3" }), es: "evet" })).toEqual([
      "Sağ kalan eş=3/4", "Anne tarafı büyükanne=1/16", "Anne tarafı büyükbaba=1/16", "Baba tarafı büyükanne altsoyu, kol 1=1/16",
      "Baba tarafı büyükbaba altsoyu, kol 1=1/48", "Baba tarafı büyükbaba altsoyu, kol 2=1/48", "Baba tarafı büyükbaba altsoyu, kol 3=1/48",
    ]);
  });
  it("E7 one grandparent alive, everybody else dead without descendants: she takes the whole estate", () => {
    expect(payi(dort(SAG, YOK, YOK, YOK))).toEqual(["Anne tarafı büyükanne=1"]);
  });
  it("E8 all four dead, each with descendants: each grandparent's line takes 1/4 (two lines: 1/8 each)", () => {
    expect(payi(dort(ALT, ALT, ALT, ALT, { a: "2", b: "1", c: "1", d: "1" }))).toEqual([
      "Anne tarafı büyükanne altsoyu, kol 1=1/8", "Anne tarafı büyükanne altsoyu, kol 2=1/8", "Anne tarafı büyükbaba altsoyu, kol 1=1/4",
      "Baba tarafı büyükanne altsoyu, kol 1=1/4", "Baba tarafı büyükbaba altsoyu, kol 1=1/4",
    ]);
  });
  it("E9 nobody in the third zümre: the spouse alone takes it all; with no spouse the estate passes to the State", () => {
    expect(payi({ ...dort(YOK, YOK, YOK, YOK), es: "evet" })).toEqual(["Sağ kalan eş=1"]);
    const d = mirasTanim.hesapla({ ...bos, ...dort(YOK, YOK, YOK, YOK) });
    expect(d.ok).toBe(false);
    expect(JSON.stringify(d)).toContain("Devlete");
  });
  it("E10 the amounts add up to the estate to the kuruş (E6 on 1.000.000,00 TL)", () => {
    const h = olur(mirasTanim.hesapla({ ...bos, ...dort(SAG, SAG, ALT, ALT, { c: "1", d: "3" }), es: "evet", tereke: "1.000.000,00" }));
    const tutarlar = (h.sonuc.kalemler ?? []).map((k) => Number(k.deger.split(" · ")[1]?.replace(/[^\d,]/g, "").replace(",", "")));
    expect(tutarlar.reduce((a, b) => a + b, 0)).toBe(100_000_000);
  });

  it("the branch that is not settled stays locked, with its question named: both dead on a side, one with descendants and one without", () => {
    const r = mirasTanim.hesapla({ ...bos, ...dort(ALT, YOK, SAG, SAG, { a: "2" }) });
    expect(r).toMatchObject({ ok: false });
    expect(JSON.stringify(r)).toContain("TMK m.497");
    expect(JSON.stringify(r)).toContain("altsoysuz");
    expect(sakliPayTanim.hesapla({ ...bos, ...dort(ALT, YOK, SAG, SAG, { a: "2" }), tereke: "100,00", tasarruf: "0,00" })).toMatchObject({ ok: false });
  });
  it("asks for all four boxes, and for the number of lines of a dead grandparent with descendants", () => {
    expect(mirasTanim.hesapla({ ...bos, anneBuyukanne: SAG })).toMatchObject({ ok: false });
    expect(JSON.stringify(mirasTanim.hesapla({ ...bos, ...dort(ALT, SAG, SAG, SAG) }))).toContain("kol sayısını");
  });
  it("saklı pay uses the same third zümre (grandparents have no saklı pay)", () => {
    const h = olur(sakliPayTanim.hesapla({ ...bos, ...dort(SAG, SAG, SAG, SAG), tereke: "100.000,00", tasarruf: "100.000,00" }));
    expect(h.sonuc.buyuk).toBe("Tenkis gerekmez");
  });
});

describe("the five that stay locked, in clearer words", () => {
  const ert = { ceza: "1 yıl", kanaat: "evet", zarar: "evet" };
  it("erteleme before 31.07.2026 and the age of 12 to 14 without a court finding", () => {
    const a = ertelemeTanim.hesapla({ ...ert, yas: "30", tarih: "2026-07-30" });
    expect(a).toMatchObject({ ok: false });
    expect(JSON.stringify(a)).toContain("31.07.2026'dan önce");
    const b = ertelemeTanim.hesapla({ ...ert, yas: "13" });
    expect(JSON.stringify(b)).toContain("ceza sorumluluğu belirlendi");
    expect(olur(ertelemeTanim.hesapla({ ...ert, yas: "13", sorumluluk: "evet" })).deger).toBeDefined();
  });
  it("an interruption dated after the period ended is a message at the date field", () => {
    const r = davaZamanasimiTanim.hesapla({ baslangic: "2010-01-01", cins: "sureli", ust: "3 yıl", yas: "yok", kesilmeler: "01.02.2019" });
    expect(r).toMatchObject({ ok: false, alan: "kesilmeler" });
    expect(JSON.stringify(r)).toContain("süre dolduktan sonra kesilme olmaz");
  });
  it("second tekerrür before 04.06.2025 and a foreign judgment in tekerrür", () => {
    const g = { tur: "sureli", ceza: "6 yıl", baslangic: "2026-03-01", grup: "tekerrur2", ds: "1" };
    expect(JSON.stringify(infazTarihleriTanim.hesapla({ ...g, sucTarihi: "2025-06-03" }))).toContain("04.06.2025 ve sonrasında işlenen suçlara");
    const y = tekerrurTanim.hesapla({ kesinlesme: "2020-01-01", yeniSuc: "2021-01-01", yas: "30", ayniTur: "evet", yabanci: "evet" });
    expect(JSON.stringify(y)).toContain("yabancı mahkeme hükümlerini değerlendirmez");
  });
});

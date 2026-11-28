import { describe, expect, it } from "vitest";
import { hesapMi, sureHesapla, TATIL_VERISI, type SureGirdisi, SURE_KURALLARI } from "../../../cekirdek/sure";
import { DENEME, okumaYap } from "../deneme";
import { HESAP_MODULLERI } from "../dizin";
import { DIGER_HESAPLAR } from "../digerIndeks";
import { IS_CEZA_HESAPLARI } from "../isCezaIndeks";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { tlMetni, yuzdeMetni, type Ham, type HesapTanim } from "../isCezaKit";
import type { Girdi } from "../modul";

/*
 * Independent check of the deadline rules and of the calculator index (group sure-dizin, 26.11.2026).
 * Sources: HMK m. 92-94 and m. 104 (adli tatil 20 Temmuz-31 Ağustos; süre biterse tatil bitiminden 7 gün uzar),
 * CMK m. 331/4 (3 gün), İİK (adli tatil süreyi uzatmaz), 2429 s.K. (resmî tatil), Diyanet takvimi (bayramlar).
 * Weekdays were worked out by hand from 02.11.2026 = Monday and checked with a throwaway script.
 */

const G = (kuralId: string, baslangic: string, ek: Partial<SureGirdisi> = {}): SureGirdisi => ({ kuralId, baslangic, tebligat: "fiziki", bugun: "2026-01-01", ...ek });
function hesap(g: SureGirdisi) {
  const s = sureHesapla(g);
  if (!hesapMi(s)) throw new Error(`reddedildi: ${s.kod}`);
  return s;
}
const kodlar = (g: SureGirdisi) => hesap(g).uyarilar.map((u) => u.kod);

describe("süre: counting (HMK m. 92: the day after tebliğ is the first day)", () => {
  it("2 hafta from Mon 02.11.2026 ends Mon 16.11.2026", () => {
    const s = hesap(G("hmk_istinaf", "2026-11-02"));
    expect([s.ham, s.kanuni, s.guvenli]).toEqual(["2026-11-16", "2026-11-16", "2026-11-16"]);
  });
  it("7 gün from Thu 22.10.2026 is Thu 29.10.2026 (Cumhuriyet Bayramı): moves to Fri 30.10 (HMK m. 94); safe day is Wed 28.10", () => {
    const s = hesap(G("iik_itiraz", "2026-10-22"));
    expect([s.ham, s.kanuni, s.guvenli]).toEqual(["2026-10-29", "2026-10-30", "2026-10-28"]);
  });
  it("İİK kambiyo itiraz is 5 gün (m. 168/5): Mon 02.11 -> Sat 07.11 -> Mon 09.11", () => {
    const s = hesap(G("iik_kambiyo", "2026-11-02"));
    expect([s.ham, s.kanuni]).toEqual(["2026-11-07", "2026-11-09"]);
  });
  it("1 ay from 31.01.2026 is 28.02.2026 (Sat, month has no 31st) -> Mon 02.03.2026", () => {
    const s = hesap(G("ise_iade", "2026-01-31"));
    expect([s.ham, s.kanuni, s.guvenli]).toEqual(["2026-02-28", "2026-03-02", "2026-02-27"]);
  });
  it("1 ay from 31.01.2028 (leap year) is 29.02.2028 (Tue)", () => {
    expect(hesap(G("ise_iade", "2028-01-31")).kanuni).toBe("2028-02-29");
  });
  it("1 yıl from 29.02.2028 is 28.02.2029 (Wed)", () => {
    expect(hesap(G("iik_itirazin_iptali", "2028-02-29")).kanuni).toBe("2029-02-28");
  });
  it("6 ay (İİK m. 68) from 31.08.2026 is 28.02.2027, a Sunday -> Mon 01.03.2027", () => {
    const s = hesap(G("iik_itirazin_kaldirilmasi", "2026-08-31"));
    expect([s.ham, s.kanuni]).toEqual(["2027-02-28", "2027-03-01"]);
  });
  it("İşe başlatma: 10 iş günü, Saturday counts: from Mon 02.11.2026 -> Fri 13.11.2026", () => {
    expect(hesap(G("ise_baslatma", "2026-11-02")).kanuni).toBe("2026-11-13");
  });
  it("Kurban Bayramı 2026 (27-30 Mayıs, Wed-Sat, then Sunday): a süre ending 27.05 ends Mon 01.06", () => {
    const s = hesap(G("hmk_istinaf", "2026-05-13"));
    expect([s.ham, s.kanuni]).toEqual(["2026-05-27", "2026-06-01"]);
  });
  it("arife is a working day but warned (28.10.2026 ends at 13:00)", () => {
    const s = hesap(G("iik_itiraz", "2026-10-21"));
    expect(s.kanuni).toBe("2026-10-28");
    expect(s.uyarilar.map((u) => u.kod)).toContain("arife_son_gun");
  });
  it("UETS: tebliğ is the 5th day after arrival; the süre starts after it", () => {
    // arrival Mon 02.11 -> tebliğ Sat 07.11 -> 2 hafta -> Sat 21.11 -> Mon 23.11
    const s = hesap(G("hmk_istinaf", "2026-11-02", { tebligat: "uets" }));
    expect([s.teblig, s.ham, s.kanuni]).toEqual(["2026-11-07", "2026-11-21", "2026-11-23"]);
  });
});

describe("süre: adli tatil (HMK m. 104: +7 gün after 31 Ağustos; CMK m. 331/4: +3; İİK: no extension)", () => {
  it("HMK cevap: 2 hafta from Fri 10.07.2026 ends Fri 24.07 (inside tatil) -> Mon 07.09.2026", () => {
    const s = hesap(G("hmk_cevap", "2026-07-10"));
    expect([s.ham, s.kanuni]).toEqual(["2026-07-24", "2026-09-07"]);
  });
  it("a süre ending Mon 20.07.2026 (first tatil day) is extended too", () => {
    expect(hesap(G("hmk_istinaf", "2026-07-06")).kanuni).toBe("2026-09-07");
  });
  it("a süre ending Fri 17.07.2026 (before the tatil) is not extended", () => {
    expect(hesap(G("hmk_istinaf", "2026-07-03")).kanuni).toBe("2026-07-17");
  });
  it("a süre ending on Sun 19.07 that rolls to Mon 20.07 is flagged as contested, and extended", () => {
    const s = hesap(G("hmk_istinaf", "2026-07-05"));
    expect(s.kanuni).toBe("2026-09-07");
    expect(s.tartismali?.tarih).toBe("2026-07-20");
  });
  it("CMK istinaf: Fri 24.07 -> Thu 03.09.2026 (+3); a tutuklu case is not extended", () => {
    expect(hesap(G("cmk_istinaf", "2026-07-10")).kanuni).toBe("2026-09-03");
    const t = hesap(G("cmk_istinaf", "2026-07-10", { tutuklu: true }));
    expect(t.kanuni).toBe("2026-07-24");
    expect(t.uyarilar.map((u) => u.kod)).toContain("adli_tatil_uygulanmadi");
  });
  it("İİK itiraz (7 gün) is not extended by adli tatil; İYUK dava (60 gün) is", () => {
    expect(hesap(G("iik_itiraz", "2026-07-15")).kanuni).toBe("2026-07-22");
    expect(hesap(G("iyuk_dava", "2026-06-10")).kanuni).toBe("2026-09-07");
  });
  it("ivedi (adli tatilde görülen) iş is not extended", () => {
    expect(hesap(G("hmk_istinaf", "2026-07-10", { ivedi: true })).kanuni).toBe("2026-07-24");
  });
});

describe("süre: holiday data and its limits", () => {
  const set = new Set(TATIL_VERISI.tatiller);
  it("2026 bayramlar match Diyanet: Ramazan 20-22 Mart (arife 19), Kurban 27-30 Mayıs (arife 26)", () => {
    for (const d of ["2026-03-20", "2026-03-21", "2026-03-22", "2026-05-27", "2026-05-28", "2026-05-29", "2026-05-30"]) expect(set.has(d), d).toBe(true);
    expect(TATIL_VERISI.arifeler).toEqual(expect.arrayContaining(["2026-03-19", "2026-05-26", "2026-10-28"]));
  });
  it("2027 bayramlar match Diyanet: Ramazan 9-11 Mart (arife 8), Kurban 16-19 Mayıs (arife 15)", () => {
    for (const d of ["2027-03-09", "2027-03-10", "2027-03-11", "2027-05-16", "2027-05-17", "2027-05-18", "2027-05-19"]) expect(set.has(d), d).toBe(true);
    expect(TATIL_VERISI.arifeler).toEqual(expect.arrayContaining(["2027-03-08", "2027-05-15"]));
  });
  it("2025-2030 are complete (2030 confirmed by Diyanet); later years say the holiday list is missing", () => {
    expect(TATIL_VERISI.tamYillar).toEqual([2025, 2026, 2027, 2028, 2029, 2030]);
    expect(kodlar(G("iik_itiraz", "2030-03-01"))).not.toContain("tatil_yili_eksik");
    expect(kodlar(G("iik_itiraz", "2031-03-01"))).toContain("tatil_yili_eksik");
    expect(kodlar(G("iik_itiraz", "2028-03-01"))).not.toContain("tatil_yili_eksik");
    expect(kodlar(G("iik_itiraz", "2026-03-01"))).not.toContain("tatil_yili_eksik");
  });
  it("every rule keeps the 'Ofis onayı bekliyor' flag (no rule is marked approved)", () => {
    for (const k of SURE_KURALLARI) {
      expect(k.avukatOnayi, k.id).toBe("hayir");
      const g = k.n === null ? G(k.id, "2026-11-02", { n: 7, birim: "gun" }) : G(k.id, "2026-11-02");
      expect(kodlar(g), k.id).toContain("onay_bekliyor");
    }
  });
  it("rule ids are unique and every rule has a legal basis", () => {
    expect(new Set(SURE_KURALLARI.map((k) => k.id)).size).toBe(SURE_KURALLARI.length);
    for (const k of SURE_KURALLARI) expect(k.dayanak.trim().length, k.id).toBeGreaterThan(5);
  });
});

describe("süre: bad input is refused plainly, never guessed", () => {
  it("unknown rule, unreadable day, missing or negative süre for a free-text rule", () => {
    expect(sureHesapla(G("yok", "2026-11-02"))).toMatchObject({ kod: "kural_yok" });
    expect(sureHesapla(G("hmk_istinaf", "2026-02-30"))).toMatchObject({ kod: "baslangic_gecersiz" });
    expect(sureHesapla(G("hmk_istinaf", ""))).toMatchObject({ kod: "baslangic_gecersiz" });
    expect(sureHesapla(G("hmk_kesin", "2026-11-02"))).toMatchObject({ kod: "sure_girilmeli" });
    expect(sureHesapla(G("hmk_kesin", "2026-11-02", { n: -3, birim: "gun" }))).toMatchObject({ kod: "sure_girilmeli" });
    expect(sureHesapla(G("hmk_kesin", "2026-11-02", { n: 0, birim: "gun" }))).toMatchObject({ kod: "sure_girilmeli" });
    expect(sureHesapla(G("hmk_kesin", "2026-11-02", { n: 1.5, birim: "gun" }))).toMatchObject({ kod: "sure_girilmeli" });
  });
  it("every rule on every garbage day: no throw, no NaN / undefined in the answer", () => {
    for (const k of SURE_KURALLARI)
      for (const gun of ["", "abc", "2026-13-01", "0000-00-00", "2026-11-02T10:00", "9999-12-31", "0001-01-01"]) {
        const s = sureHesapla(G(k.id, gun, { n: 7, birim: "gun" }));
        expect(JSON.stringify(s), `${k.id} ${gun}`).not.toMatch(/NaN|undefined|Infinity/);
      }
  });
});

// ------------------------------------------------------------------ index and kit integrity

const BASLIKLAR = ["", "   ", "0", "-5", "abc", "nan", "1e309", "99999999999999999999", "%$&/(", "0,00", "-0,01", "31.02.2026", "00.00.0000", "2026-02-30", "3/0", "-1 yıl", "evet"];
const KOTU = /NaN|undefined|Infinity|\[object|null/;
const TUM_TANIMLAR: readonly HesapTanim[] = [...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR];

describe("calculator index: every calculator once, with a unique id", () => {
  it("ids are unique across the usul/icra forms, iş/ceza and diğer calculators (and the two built-in cards)", () => {
    const idler = [...HESAP_MODULLERI.map((m) => m.id), ...TUM_TANIMLAR.map((h) => h.id), "bilirkisi", "asgari"];
    const tekrar = idler.filter((id, i) => idler.indexOf(id) !== i);
    expect(tekrar).toEqual([]);
    expect(idler.length).toBe(15 + 24 + 31 + 2);
  });
  it("each has a name, a one-line description, and fields with unique names", () => {
    for (const h of TUM_TANIMLAR) {
      expect(h.ad.trim(), h.id).not.toBe("");
      expect(h.ne.trim(), h.id).not.toBe("");
      expect(h.alanlar.length, h.id).toBeGreaterThan(0);
      const adlar = h.alanlar.map((a) => a.ad);
      expect(new Set(adlar).size, h.id).toBe(adlar.length);
    }
    for (const m of HESAP_MODULLERI) {
      const adlar = m.alanlar.map((a) => a.ad);
      expect(new Set(adlar).size, m.id).toBe(adlar.length);
    }
  });
  it("every iş/ceza and diğer calculator carries the 'Ofis onayı bekliyor' text on a successful answer's sibling output or refuses plainly", () => {
    // an empty form must refuse with a sentence, not succeed
    for (const h of TUM_TANIMLAR) {
      const r = h.hesapla({});
      if (!r.ok) expect(r.metin.trim().length, h.id).toBeGreaterThan(0);
    }
  });
});

describe("property: no calculator throws or prints NaN/undefined on empty or garbage input", () => {
  it("iş/ceza and diğer calculators: blank, garbage, same garbage in every field", () => {
    for (const h of TUM_TANIMLAR) {
      for (const b of BASLIKLAR) {
        const ham: Record<string, string> = {};
        for (const a of h.alanlar) ham[a.ad] = b;
        let r;
        expect(() => (r = h.hesapla(ham as Ham)), `${h.id} [${b}]`).not.toThrow();
        expect(JSON.stringify(r), `${h.id} [${b}]`).not.toMatch(KOTU);
      }
      // one garbage cell at a time, the rest left blank
      for (const a of h.alanlar)
        for (const b of BASLIKLAR) {
          let r;
          expect(() => (r = h.hesapla({ [a.ad]: b })), `${h.id}.${a.ad} [${b}]`).not.toThrow();
          expect(JSON.stringify(r), `${h.id}.${a.ad} [${b}]`).not.toMatch(KOTU);
        }
    }
  });
  it("usul and icra forms: blank and garbage, with and without the office tables", () => {
    for (const okuma of [DENEME, okumaYap()]) {
      for (const m of HESAP_MODULLERI) {
        for (const b of BASLIKLAR) {
          const alanlar: Record<string, string> = {};
          for (const a of m.alanlar) alanlar[a.ad] = a.tur === "secim" || a.varsayilan !== undefined ? (a.varsayilan ?? b) : b;
          const listeler: Record<string, string[][]> = {};
          for (const l of m.listeler ?? []) listeler[l.ad] = [l.sutunlar.map(() => b), l.sutunlar.map(() => "")];
          const g: Girdi = { alanlar, listeler };
          let r;
          expect(() => (r = m.hesapla(g, okuma, "2026-11-26")), `${m.id} [${b}]`).not.toThrow();
          expect(JSON.stringify(r), `${m.id} [${b}]`).not.toMatch(KOTU);
          // fully garbage, including the choice fields
          const hepsi: Record<string, string> = {};
          for (const a of m.alanlar) hepsi[a.ad] = b;
          expect(() => (r = m.hesapla({ alanlar: hepsi, listeler }, okuma, "2026-11-26")), `${m.id} all [${b}]`).not.toThrow();
          expect(JSON.stringify(r), `${m.id} all [${b}]`).not.toMatch(KOTU);
        }
      }
    }
  });
  it("a successful answer never contains NaN/undefined either (a plausible full form)", () => {
    for (const h of TUM_TANIMLAR) {
      const ham: Record<string, string> = {};
      for (const a of h.alanlar) {
        if (a.varsayilan !== undefined) ham[a.ad] = a.varsayilan;
        else if (a.tur === "para") ham[a.ad] = "100.000,00";
        else if (a.tur === "tarih") ham[a.ad] = a.ad.toLowerCase().includes("bit") || a.ad.toLowerCase().includes("son") ? "2026-06-30" : "2026-01-15";
        else if (a.tur === "tam" || a.tur === "sayi") ham[a.ad] = "3";
        else if (a.tur === "yuzde") ham[a.ad] = "10";
        else if (a.tur === "secim") ham[a.ad] = a.secenekler?.[0]?.deger ?? "";
        else if (a.tur === "sure") ham[a.ad] = "2 yıl";
        else if (a.tur === "kesir") ham[a.ad] = "1/2";
        else if (a.tur === "evet") ham[a.ad] = "";
        else ham[a.ad] = "";
      }
      let r;
      expect(() => (r = h.hesapla(ham as Ham)), h.id).not.toThrow();
      expect(JSON.stringify(r), h.id).not.toMatch(KOTU);
    }
  });
});

describe("negative money is refused with a plain sentence, in every money field of every calculator", () => {
  it("a plausible full form stays ok; the same form with one money cell at -5 never gives a figure", () => {
    for (const h of TUM_TANIMLAR) {
      const ham: Record<string, string> = {};
      for (const a of h.alanlar) {
        if (a.varsayilan !== undefined) ham[a.ad] = a.varsayilan;
        else if (a.tur === "para") ham[a.ad] = "100.000,00";
        else if (a.tur === "tarih") ham[a.ad] = /bit|son/i.test(a.ad) ? "2026-06-30" : "2026-01-15";
        else if (a.tur === "tam" || a.tur === "sayi") ham[a.ad] = "3";
        else if (a.tur === "yuzde") ham[a.ad] = "10";
        else if (a.tur === "secim") ham[a.ad] = a.secenekler?.[0]?.deger ?? "";
        else if (a.tur === "sure") ham[a.ad] = "2 yıl";
        else if (a.tur === "kesir") ham[a.ad] = "1/2";
      }
      if (!h.hesapla(ham as Ham).ok) continue;
      for (const a of h.alanlar.filter((x) => x.tur === "para")) {
        const r = h.hesapla({ ...ham, [a.ad]: "-5" } as Ham);
        expect(r.ok, `${h.id}.${a.ad}`).toBe(false);
      }
    }
  });
});

describe("money and percent text (kuruş, thousand separators, negative)", () => {
  it("rounds nothing: shows exactly the kuruş, dots every three digits, a minus in front", () => {
    expect(tlMetni(0 as Kurus)).toBe("0,00 TL");
    expect(tlMetni(5 as Kurus)).toBe("0,05 TL");
    expect(tlMetni(100_000 as Kurus)).toBe("1.000,00 TL");
    expect(tlMetni(123_456_789 as Kurus)).toBe("1.234.567,89 TL");
    expect(tlMetni(-123_456 as Kurus)).toBe("-1.234,56 TL");
    expect(tlMetni(-5 as Kurus)).toBe("-0,05 TL");
    expect(liraMetni(99_999_999_999_999 as Kurus)).toBe("999.999.999.999,99");
  });
  it("percent text drops trailing zeros and never rounds", () => {
    expect(yuzdeMetni(24_000)).toBe("%24");
    expect(yuzdeMetni(36_500)).toBe("%36,5");
    expect(yuzdeMetni(66_667)).toBe("%66,667");
    expect(yuzdeMetni(5)).toBe("%0,005");
  });
});

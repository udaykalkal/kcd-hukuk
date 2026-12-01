import { describe, expect, it } from "vitest";
import { hataMetni } from "../hata";
import { adimMetni, hesapMi, kuralBul, SURE_KURALLARI, sureHesapla, type Birim, type TebligTuru } from "./index";
import { arifeMi, kapali, TATIL_VERISI, tatilMi } from "./tatiller";
import { gunEkle, haftaGunu } from "./takvim";

const VARSAYILAN = "2026-11-01";

function calistir(p: {
  kural: string;
  bas: string;
  tebligat?: TebligTuru;
  n?: number;
  birim?: Birim;
  yazan?: { n: number; birim: Birim };
  ivedi?: boolean;
  tutuklu?: boolean;
  bugun?: string;
}) {
  return sureHesapla({
    kuralId: p.kural,
    baslangic: p.bas,
    tebligat: p.tebligat ?? "fiziki",
    bugun: p.bugun ?? VARSAYILAN,
    ...(p.n !== undefined ? { n: p.n } : {}),
    ...(p.birim ? { birim: p.birim } : {}),
    ...(p.yazan ? { yazan: p.yazan } : {}),
    ...(p.ivedi ? { ivedi: true } : {}),
    ...(p.tutuklu ? { tutuklu: true } : {}),
  });
}

function kodlar(s: ReturnType<typeof calistir>): string[] {
  return hesapMi(s) ? s.uyarilar.map((u) => u.kod) : [];
}

describe("takvim", () => {
  it("2026-11-02 is Monday and day addition crosses the month", () => {
    expect(haftaGunu("2026-11-02")).toBe(1);
    expect(gunEkle("2026-11-02", 14)).toBe("2026-11-16");
    expect(haftaGunu("2026-11-16")).toBe(1);
  });

  it("keeps an arife open and a full holiday closed; an ordinary day stays open", () => {
    expect(kapali("2026-03-19", TATIL_VERISI)).toBe(false);
    expect(kapali("2026-03-20", TATIL_VERISI)).toBe(true);
    expect(kapali("2028-05-01", TATIL_VERISI)).toBe(true);
    expect(kapali("2028-03-20", TATIL_VERISI)).toBe(false);
  });

  it("T1 bayram days 2025, 2028, 2029, 2030 are closed and their arife days stay open", () => {
    const kapaliGunler = [
      "2025-03-30", "2025-03-31", "2025-04-01", "2025-06-06", "2025-06-07", "2025-06-08", "2025-06-09",
      "2028-02-26", "2028-02-27", "2028-02-28", "2028-05-05", "2028-05-06", "2028-05-07", "2028-05-08",
      "2029-02-14", "2029-02-15", "2029-02-16", "2029-04-24", "2029-04-25", "2029-04-26", "2029-04-27",
      "2030-02-04", "2030-02-05", "2030-02-06", "2030-04-13", "2030-04-14", "2030-04-15", "2030-04-16",
    ];
    for (const g of kapaliGunler) expect(kapali(g, TATIL_VERISI), g).toBe(true);
    const arifeGunleri = ["2025-03-29", "2025-06-05", "2028-02-25", "2028-05-04", "2029-02-13", "2030-02-03", "2030-04-12"];
    for (const g of arifeGunleri) expect(TATIL_VERISI.arifeler, g).toContain(g);
    for (const g of ["2025-06-05", "2028-05-04", "2029-02-13", "2030-04-12"]) expect(kapali(g, TATIL_VERISI), g).toBe(false);
    for (const g of ["2025-04-02", "2025-06-10", "2028-02-29", "2028-05-09", "2029-02-19", "2029-04-30", "2030-02-07", "2030-04-17"]) {
      expect(kapali(g, TATIL_VERISI), g).toBe(false);
    }
  });

  it("T2 a 7-day deadline that lands on a bayram moves to the next open day (2025, 2028, 2029, 2030)", () => {
    const ornek: Array<[string, string, string]> = [
      ["2025-03-24", "2025-03-31", "2025-04-02"], // Ramazan 2025
      ["2025-05-30", "2025-06-06", "2025-06-10"], // Kurban 2025
      ["2028-02-21", "2028-02-28", "2028-02-29"], // Ramazan 2028
      ["2028-04-28", "2028-05-05", "2028-05-09"], // Kurban 2028
      ["2029-02-07", "2029-02-14", "2029-02-19"], // Ramazan 2029
      ["2029-04-17", "2029-04-24", "2029-04-30"], // Kurban 2029
      ["2030-01-28", "2030-02-04", "2030-02-07"], // Ramazan 2030
    ];
    for (const [bas, ham, kanuni] of ornek) {
      const s = calistir({ kural: "iik_itiraz", bas });
      if (!hesapMi(s)) throw new Error("red");
      expect(s.ham, bas).toBe(ham);
      expect(s.kanuni, bas).toBe(kanuni);
    }
  });

  it("T3 the 2025, 2028, 2029 and 2030 years are complete; 2031 still warns", () => {
    for (const bas of ["2025-03-24", "2028-04-28", "2029-04-17", "2030-01-28", "2030-04-01"]) {
      const s = calistir({ kural: "iik_itiraz", bas });
      if (!hesapMi(s)) throw new Error("red");
      expect(kodlar(s), bas).not.toContain("tatil_yili_eksik");
    }
    const s = calistir({ kural: "iik_itiraz", bas: "2031-01-28" });
    expect(kodlar(s)).toContain("tatil_yili_eksik");
  });

  it("17-K-05 after the last complete year the fixed national days are still holidays (the bayram days are unknown and still warn)", () => {
    for (const g of ["2031-01-01", "2031-04-23", "2031-05-01", "2031-05-19", "2031-07-15", "2031-08-30", "2031-10-29", "2040-10-29"]) expect(tatilMi(g, TATIL_VERISI), g).toBe(true);
    expect(arifeMi("2031-10-28", TATIL_VERISI)).toBe(true);
    // an ordinary day, and a day of a bayram of an unlisted year, are not guessed
    expect(tatilMi("2031-03-12", TATIL_VERISI)).toBe(false);
    expect(arifeMi("2031-03-12", TATIL_VERISI)).toBe(false);
    // before the first complete year nothing changes (no rule is made up for old years)
    expect(tatilMi("2024-10-29", TATIL_VERISI)).toBe(false);
    // 2031-10-29 is a Wednesday: a period ending on it ends on the next open day, and the table still says it is incomplete
    const s = calistir({ kural: "hmk_istinaf", bas: "2031-10-15" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2031-10-29", kanuni: "2031-10-30" });
    expect(kodlar(s)).toContain("tatil_yili_eksik");
  });

  it("T3b the warning names the real last year of the holiday table, not a fixed one", () => {
    const s = calistir({ kural: "iik_itiraz", bas: "2031-01-28" });
    if (!hesapMi(s)) throw new Error("red");
    const u = s.uyarilar.find((x) => x.kod === "tatil_yili_eksik");
    expect(hataMetni("tatil_yili_eksik", u?.p)).toContain("2030 sonuna kadar");
    expect(hataMetni("tatil_yili_eksik", u?.p)).not.toContain("2027");
    // a table that ends in another year says that year
    const kisa = { ...TATIL_VERISI, tamYillar: [2025, 2026] };
    const k = sureHesapla({ kuralId: "iik_itiraz", baslangic: "2028-01-28", tebligat: "fiziki", bugun: VARSAYILAN }, SURE_KURALLARI, kisa);
    if (!hesapMi(k)) throw new Error("red");
    expect(hataMetni("tatil_yili_eksik", k.uyarilar.find((x) => x.kod === "tatil_yili_eksik")?.p)).toContain("2026 sonuna kadar");
  });
});

describe("sureHesapla örnekleri", () => {
  it("H1 fiziki istinaf", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-11-02" });
    expect(hesapMi(s)).toBe(true);
    if (!hesapMi(s)) return;
    expect(s).toMatchObject({ teblig: "2026-11-02", ham: "2026-11-16", kanuni: "2026-11-16", guvenli: "2026-11-16", gecmis: "" });
    expect(kodlar(s)).toEqual(["onay_bekliyor"]);
    expect(s.adimlar.map(adimMetni)).toEqual([
      "Tebliğ 02.11.2026",
      "2 hafta, tebliği izleyen günden işler (HMK m. 92) → 16.11.2026",
    ]);
  });

  it("H2 UETS adds five days from the arrival day, then walks the Saturday forward and the safe day back", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-11-02", tebligat: "uets" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ teblig: "2026-11-07", ham: "2026-11-21", kanuni: "2026-11-23", guvenli: "2026-11-20" });
    expect(kodlar(s)).toContain("uets_ulasma_gunu");
  });

  it("H3 a Sunday raw end moves to Monday and the safe day to Friday", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-11-08" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ teblig: "2026-11-08", ham: "2026-11-22", kanuni: "2026-11-23", guvenli: "2026-11-20" });
  });

  it("H4 recess extends a Friday inside the window to 7 September", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-07-10" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-07-24", kanuni: "2026-09-07", guvenli: "2026-07-24" });
    expect(kodlar(s)).toContain("adli_tatil_uzatti");
    expect(kodlar(s)).not.toContain("tartismali_20_temmuz");
  });

  it("H5 an urgent matter is not extended", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-07-10", ivedi: true });
    if (!hesapMi(s)) throw new Error("red");
    expect(s.kanuni).toBe("2026-07-24");
    expect(kodlar(s)).toContain("adli_tatil_uygulanmadi");
    expect(kodlar(s)).not.toContain("adli_tatil_uzatti");
  });

  it("H6 shows both recess readings: the disputed 20 July and the extended 7 September", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-07-05" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-07-19", kanuni: "2026-09-07", guvenli: "2026-07-17" });
    expect(s.tartismali).toEqual({ tarih: "2026-07-20" });
    expect(s.guvenli < "2026-07-20").toBe(true);
    expect(kodlar(s)).toEqual(expect.arrayContaining(["tartismali_20_temmuz", "adli_tatil_uzatti"]));
  });

  it("H7 CMK recess is three days; H8 a detained person is not extended", () => {
    const s = calistir({ kural: "cmk_istinaf", bas: "2026-07-11" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-07-25", kanuni: "2026-09-03", guvenli: "2026-07-24" });
    expect(kodlar(s)).toContain("adli_tatil_uzatti");
    const t = calistir({ kural: "cmk_istinaf", bas: "2026-07-11", tutuklu: true });
    if (!hesapMi(t)) throw new Error("red");
    expect(t).toMatchObject({ kanuni: "2026-07-27", guvenli: "2026-07-24" });
    expect(kodlar(t)).toContain("adli_tatil_uygulanmadi");
  });

  it("H10 UETS cevap crosses the 2027 bayram and the safe day lands on the arife", () => {
    const s = calistir({ kural: "hmk_cevap", bas: "2027-02-18", tebligat: "uets" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ teblig: "2027-02-23", ham: "2027-03-09", kanuni: "2027-03-12", guvenli: "2027-03-08" });
    expect(kodlar(s)).toEqual(expect.arrayContaining(["uets_ulasma_gunu", "arife_guvenli", "ek_sure_istenebilir"]));
    expect(kodlar(s)).not.toContain("arife_son_gun");
  });

  it("H11–H12 short enforcement periods", () => {
    const k = calistir({ kural: "iik_kambiyo", bas: "2026-11-02" });
    if (!hesapMi(k)) throw new Error("red");
    expect(k).toMatchObject({ ham: "2026-11-07", kanuni: "2026-11-09", guvenli: "2026-11-06" });
    const i = calistir({ kural: "iik_itiraz", bas: "2026-11-02" });
    if (!hesapMi(i)) throw new Error("red");
    expect(i).toMatchObject({ ham: "2026-11-09", kanuni: "2026-11-09", guvenli: "2026-11-09" });
  });

  it("H13 a forfeiture year is not extended, and 2025 is now a complete holiday year", () => {
    const s = calistir({ kural: "iik_itirazin_iptali", bas: "2025-07-27" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-07-27", kanuni: "2026-07-27", guvenli: "2026-07-27" });
    expect(kodlar(s)).not.toContain("adli_tatil_uzatti");
    const uyari = s.uyarilar.find((u) => u.kod === "kural_uyarisi");
    expect(uyari?.p?.metin).toMatch(/Hak düşürücü/);
    expect(kodlar(s)).not.toContain("tatil_yili_eksik");
  });

  it("H14 İİK istinaf keeps a ten-day safe day and no recess", () => {
    const s = calistir({ kural: "iik_istinaf", bas: "2026-11-02" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ kanuni: "2026-11-16", guvenli: "2026-11-12" });
    expect(kodlar(s)).not.toContain("adli_tatil_uzatti");
  });

  it("H15 six months and H16 fifteen days", () => {
    const a = calistir({ kural: "iik_itirazin_kaldirilmasi", bas: "2026-11-02" });
    if (!hesapMi(a)) throw new Error("red");
    expect(a).toMatchObject({ ham: "2027-05-02", kanuni: "2027-05-03", guvenli: "2027-04-30" });
    const b = calistir({ kural: "iik_menfi_tespit", bas: "2026-11-02" });
    if (!hesapMi(b)) throw new Error("red");
    expect(b).toMatchObject({ ham: "2026-11-17", kanuni: "2026-11-17", guvenli: "2026-11-17" });
  });

  it("H17 administrative sixty days uses 7 September, not 8 September", () => {
    const s = calistir({ kural: "iyuk_dava", bas: "2026-07-01" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-08-30", kanuni: "2026-09-07", guvenli: "2026-08-28" });
    expect(kodlar(s)).toEqual(expect.arrayContaining(["adli_tatil_uzatti", "iyuk_tek_mahkeme"]));
  });

  it("H18 tax action is thirty days", () => {
    const s = calistir({ kural: "iyuk_vergi", bas: "2026-11-02" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-12-02", kanuni: "2026-12-02", guvenli: "2026-12-02" });
  });

  it("H19–H20 ten iş günü count Saturday, and the end still leaves Saturday", () => {
    const a = calistir({ kural: "ise_baslatma", bas: "2026-11-02" });
    if (!hesapMi(a)) throw new Error("red");
    expect(a).toMatchObject({ ham: "2026-11-13", kanuni: "2026-11-13", guvenli: "2026-11-13" });
    const b = calistir({ kural: "ise_baslatma", bas: "2026-11-03" });
    if (!hesapMi(b)) throw new Error("red");
    expect(b).toMatchObject({ ham: "2026-11-14", kanuni: "2026-11-16", guvenli: "2026-11-13" });
  });

  it("H21 the other side's period: the first day to act is the next working day", () => {
    const s = calistir({ kural: "tbk315", bas: "2026-11-02" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-12-02", kanuni: "2026-12-02", guvenli: "2026-12-03", islemGunu: "2026-12-03" });
    expect(kodlar(s)).toEqual(["karsi_taraf_suresi", "onay_bekliyor"]);
  });

  it("H22 a kesin süre the lawyer typed is extended and still warned; H23 without n is refused", () => {
    const s = calistir({ kural: "hmk_kesin", bas: "2026-07-10", n: 14, birim: "gun" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-07-24", kanuni: "2026-09-07", guvenli: "2026-07-24" });
    expect(s.uyarilar.find((u) => u.kod === "kural_uyarisi")?.p?.metin).toMatch(/tartışma/);
    expect(calistir({ kural: "hmk_kesin", bas: "2026-07-10" })).toEqual({ kod: "sure_girilmeli" });
  });

  it("H24–H26 the period written on the document", () => {
    const kisa = calistir({ kural: "iik_itiraz", bas: "2026-11-02", yazan: { n: 3, birim: "gun" } });
    if (!hesapMi(kisa)) throw new Error("red");
    expect(kisa).toMatchObject({ ham: "2026-11-05", kanuni: "2026-11-05", guvenli: "2026-11-05" });
    expect(kodlar(kisa)).toContain("belgedeki_sure_esas");
    const uzun = calistir({ kural: "iik_itiraz", bas: "2026-11-02", yazan: { n: 10, birim: "gun" } });
    if (!hesapMi(uzun)) throw new Error("red");
    expect(uzun.kanuni).toBe("2026-11-09");
    expect(kodlar(uzun)).toContain("belgedeki_sure_farkli");
    expect(kodlar(uzun)).not.toContain("belgedeki_sure_esas");
    const karsi = calistir({ kural: "tbk315", bas: "2026-11-02", yazan: { n: 45, birim: "gun" } });
    if (!hesapMi(karsi)) throw new Error("red");
    expect(karsi).toMatchObject({ ham: "2026-12-17", kanuni: "2026-12-17", guvenli: "2026-12-18", islemGunu: "2026-12-18" });
    expect(kodlar(karsi)).toEqual(expect.arrayContaining(["belgedeki_sure_esas", "karsi_taraf_suresi"]));
  });

  it("H27 an arife is the last day itself", () => {
    const s = calistir({ kural: "iik_itiraz", bas: "2026-10-21" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2026-10-28", kanuni: "2026-10-28", guvenli: "2026-10-28" });
    expect(kodlar(s)).toContain("arife_son_gun");
    expect(kodlar(s)).not.toContain("arife_guvenli");
  });

  it("H28 a month from 31 January clamps to 28 February", () => {
    const s = calistir({ kural: "ise_iade", bas: "2027-01-31" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s).toMatchObject({ ham: "2027-02-28", kanuni: "2027-03-01", guvenli: "2027-02-26" });
  });

  it("H29–H31 incomplete years (2031) still run, and a second weekend move is applied after the recess", () => {
    const a = calistir({ kural: "hmk_istinaf", bas: "2027-12-25" });
    if (!hesapMi(a)) throw new Error("red");
    expect(a).toMatchObject({ ham: "2028-01-08", kanuni: "2028-01-10", guvenli: "2028-01-07" });
    expect(kodlar(a)).not.toContain("tatil_yili_eksik");
    const d = calistir({ kural: "hmk_istinaf", bas: "2031-03-03" });
    expect(kodlar(d)).toContain("tatil_yili_eksik");
    const b = calistir({ kural: "hmk_cevap", bas: "2028-04-17" });
    if (!hesapMi(b)) throw new Error("red");
    expect(b).toMatchObject({ ham: "2028-05-01", kanuni: "2028-05-02", guvenli: "2028-04-28" });
    const c = calistir({ kural: "hmk_istinaf", bas: "2025-07-14" });
    if (!hesapMi(c)) throw new Error("red");
    expect(c).toMatchObject({ ham: "2025-07-28", kanuni: "2025-09-08", guvenli: "2025-07-28" });
    expect(kodlar(c)).toEqual(expect.arrayContaining(["adli_tatil_uzatti"]));
  });

  it("H32 a past kanuni day, and a safe day that passed while the kanuni day has not", () => {
    const s = calistir({ kural: "hmk_istinaf", bas: "2026-11-02", bugun: "2026-11-20" });
    if (!hesapMi(s)) throw new Error("red");
    expect(s.gecmis).toBe("kanuni");
    expect(kodlar(s)).toContain("kanuni_son_gun_gecmis");
    const g = calistir({ kural: "hmk_istinaf", bas: "2026-11-02", tebligat: "uets", bugun: "2026-11-21" });
    if (!hesapMi(g)) throw new Error("red");
    expect(g.gecmis).toBe("guvenli");
    expect(kodlar(g)).toContain("guvenli_gun_gecmis");
  });

  it("H33 an unknown rule is refused, and a bad start day is refused", () => {
    expect(calistir({ kural: "yok_boyle", bas: "2026-11-02" })).toEqual({ kod: "kural_yok" });
    expect(calistir({ kural: "hmk_istinaf", bas: "02.11.2026" })).toEqual({ kod: "baslangic_gecersiz" });
    expect(hataMetni("kural_yok")).toBe("Süre kuralı seçin.");
  });
});

describe("kural tablosu", () => {
  it("lists every statute period in the spec, each waiting for a lawyer", () => {
    expect(SURE_KURALLARI.map((k) => k.id)).toEqual([
      "hmk_istinaf", "hmk_temyiz", "hmk_cevap", "hmk_replik", "hmk_bilirkisi", "hmk_kanunyolu_cevap", "hmk_kesin", "hmk_tedbir_itiraz",
      "iik_itiraz", "iik_sikayet", "iik_icra_emri", "iik_haciz_itiraz", "iik_kambiyo", "iik_ihtiyati_haciz", "iik_itirazin_iptali",
      "iik_istinaf", "iik_temyiz", "iik_itirazin_kaldirilmasi", "iik_menfi_tespit",
      "iyuk_45_2", "iyuk_20a_ivedi", "iyuk_dava", "iyuk_vergi", "iyuk_istinaf", "iyuk_temyiz",
      "cmk_istinaf", "cmk_temyiz", "cmk_itiraz",
      "aym_bireysel", "ise_iade", "ise_iade_dava", "ise_baslatma", "tbk315", "tbk315_diger",
    ]);
    expect(SURE_KURALLARI.every((k) => k.avukatOnayi === "hayir")).toBe(true);
    expect(kuralBul("cmk_itiraz")?.dayanak).toMatch(/268\/1/);
    expect(kuralBul("cmk_itiraz")?.dayanak).toMatch(/173\/1/);
    expect(kuralBul("ise_baslatma")?.cumartesiIsGunu).toBe(true);
    expect(kuralBul("iik_istinaf")?.guvenliN).toBe(10);
    expect(kuralBul("tbk315")?.karsi).toBe(true);
    expect(kuralBul("tbk315_diger")).toMatchObject({ n: 10, karsi: true });
    expect(kuralBul("hmk_istinaf")?.dayanak.startsWith("HMK m. 345")).toBe(true);
    expect(JSON.stringify(SURE_KURALLARI).toLowerCase()).not.toContain("soorgla");
  });
});

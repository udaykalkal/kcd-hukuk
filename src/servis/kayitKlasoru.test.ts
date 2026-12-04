import { describe, expect, it } from "vitest";
import type { BelgeKaynagi, BelgeKoku } from "../google/aktarici";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../oturum/sahteOfis";
import { belgeKlasorDeposuSahte, sahteOturum } from "../oturum/sahteOturum";
import { DOSYA_ALT_KLASORLERI, dosyaKlasoruAc, klasorBasligi, muvekkilKlasoruAc, BAGLANTI_BEKLEMELERI_MS, zaman } from "./kayitKlasoru";

const kok = (id: string, rol: string, buro: string, yazma = true): BelgeKoku => ({ id, ad: id, rol, buro, yazma });
const KOKLER = [kok("kok-ankara-0001", "Müvekkil Kökü", "ANK"), kok("kok-istanbul-001", "müvekkil kökü", "KCD"), kok("kok-sablonlar-01", "uygulama şablonları", "KCD", false)];

/** A connected session whose sheets have the Drive columns (the made-up office lacks them) and a fake documents source. */
async function kur(kokler: BelgeKoku[] = KOKLER) {
  const depo = belgeKlasorDeposuSahte();
  const belgeler: BelgeKaynagi = {
    kokler: async () => ({ ok: true, deger: kokler }),
    liste: async () => ({ ok: false, kod: "klasor_yok" }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async () => ({ ok: false, kod: "belge_metinsiz" }),
    klasorAc: depo.klasorAc,
  };
  const t = sahteOturum({ belgeler });
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", 1, 17, "KCD KLASÖRÜ");
  t.sheets.elleYaz(SAHTE_DOSYA.dosya ?? "", "DAVALAR", 1, 18, "DRIVE KLASÖRÜ");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const muvHucre = () => t.sheets.hucreler(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER").find((s) => s[0] === "M-0001")?.[16];
  const dosyaHucre = () => t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR").find((s) => s[0] === "D-0001")?.[17];
  return { t, depo, muvHucre, dosyaHucre };
}

describe("klasorBasligi", () => {
  it("takes the subject, else the court and esas, and cuts at 80 characters", () => {
    expect(klasorBasligi({ konu: "  Kira   tespiti ", mahkeme: "X", esas: "1" })).toBe("Kira tespiti");
    expect(klasorBasligi({ mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77" })).toBe("İst. 5. Asliye Ticaret 2026-77");
    expect(klasorBasligi({ konu: "a".repeat(120) })).toHaveLength(80);
    expect(klasorBasligi({})).toBe("");
  });
});

describe("muvekkilKlasoruAc", () => {
  it("opens '<M-no> <ad>' under the büro's own root and writes the link into the müvekkil row", async () => {
    const { t, depo, muvHucre } = await kur();
    const s = await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "Kurgu Ltd" });
    expect(s).toMatchObject({ ok: true, deger: { ad: "M-0001 Kurgu Ltd", yeni: true, bagli: true } });
    expect(depo.klasorler).toEqual([{ id: "sahte-klasor-0001", ust: "kok-istanbul-001", ad: "M-0001 Kurgu Ltd" }]);
    expect(muvHucre()).toBe("https://drive.google.com/drive/folders/sahte-klasor-0001");
  });

  // owner, 04.12: the working Drive always stays the office's own; a büro only separates the work
  it("every büro's client folders go under the office's own root; another büro's root is never borrowed", async () => {
    const { t, depo } = await kur();
    await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "A" });
    expect(depo.klasorler.map((k) => k.ust)).toEqual(["kok-istanbul-001"]);
    const yalnizBaska = await kur([kok("kok-ankara-0001", "müvekkil kökü", "AYH")]);
    expect(await muvekkilKlasoruAc(yalnizBaska.t.oturum, { muvekkilNo: "M-0001", ad: "A" })).toEqual({ ok: false, kod: "klasor_koku_yok" });
    expect(yalnizBaska.depo.klasorler).toEqual([]);
  });

  it("a root that cannot be written to does not count; with none left the answer is klasor_koku_yok", async () => {
    const { t } = await kur([kok("kok-ankara-0001", "müvekkil kökü", "KCD", false), kok("kok-sablonlar-01", "uygulama şablonları", "KCD")]);
    expect(await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "A" })).toEqual({ ok: false, kod: "klasor_koku_yok" });
  });

  it("a Drive refusal passes through unchanged", async () => {
    const { t, depo, muvHucre } = await kur();
    depo.reddet.kod = "klasor_salt_okunur";
    expect(await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "A" })).toEqual({ ok: false, kod: "klasor_salt_okunur" });
    expect(muvHucre()).toBeUndefined();
  });

  it("asked twice it opens the folder once", async () => {
    const { t, depo } = await kur();
    const a = await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "Kurgu Ltd" });
    const b = await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "Kurgu Ltd" });
    expect(a.ok && a.deger.yeni).toBe(true);
    expect(b).toMatchObject({ ok: true, deger: { yeni: false, bagli: true } });
    expect(depo.klasorler).toHaveLength(1);
  });

  it("a session without documents answers giris_yok", async () => {
    const t = sahteOturum();
    expect(await muvekkilKlasoruAc(t.oturum, { muvekkilNo: "M-0001", ad: "A" })).toEqual({ ok: false, kod: "giris_yok" });
  });
});

describe("dosyaKlasoruAc", () => {
  const G = { dosyaNo: "D-0001", baslik: "Kira tespiti", muvekkilNo: "M-0001", muvekkilAd: "Kurgu Ltd" };

  it("makes the müvekkil's folder first, then '<D-no> · <başlık>' with the four standard subfolders, and links the dosya", async () => {
    const { t, depo, dosyaHucre, muvHucre } = await kur();
    const s = await dosyaKlasoruAc(t.oturum, G);
    expect(s).toMatchObject({ ok: true, deger: { ad: "D-0001 · Kira tespiti", yeni: true, bagli: true } });
    expect(depo.klasorler.map((k) => [k.ust, k.ad])).toEqual([
      ["kok-istanbul-001", "M-0001 Kurgu Ltd"],
      ["sahte-klasor-0001", "D-0001 · Kira tespiti"],
      ...DOSYA_ALT_KLASORLERI.map((a) => ["sahte-klasor-0002", a]),
    ]);
    expect(dosyaHucre()).toBe("https://drive.google.com/drive/folders/sahte-klasor-0002");
    expect(muvHucre()).toBe("https://drive.google.com/drive/folders/sahte-klasor-0001");
  });

  it("uses the müvekkil's recorded folder and makes no second one", async () => {
    const { t, depo } = await kur();
    const s = await dosyaKlasoruAc(t.oturum, { ...G, muvekkilKlasoru: "https://drive.google.com/drive/folders/mevcutmuvekkil01" });
    expect(s.ok).toBe(true);
    expect(depo.klasorler[0]).toEqual({ id: "sahte-klasor-0001", ust: "mevcutmuvekkil01", ad: "D-0001 · Kira tespiti" });
    expect(depo.klasorler.some((k) => k.ad.startsWith("M-0001"))).toBe(false);
  });

  it("a Drive refusal passes through and nothing is written to the sheet", async () => {
    const { t, depo, dosyaHucre } = await kur();
    depo.reddet.kod = "klasor_izin_yok";
    expect(await dosyaKlasoruAc(t.oturum, G)).toEqual({ ok: false, kod: "klasor_izin_yok" });
    expect(dosyaHucre()).toBeUndefined();
  });

  it("no root bound: klasor_koku_yok", async () => {
    const { t } = await kur([]);
    expect(await dosyaKlasoruAc(t.oturum, G)).toEqual({ ok: false, kod: "klasor_koku_yok" });
  });

  it("the folder is made but the sheet has no Drive column: the answer says it is not linked", async () => {
    const depo = belgeKlasorDeposuSahte();
    // a session over the plain made-up office, whose sheets have no Drive column
    const ciplak = sahteOturum({ belgeler: { kokler: async () => ({ ok: true, deger: KOKLER }), liste: async () => ({ ok: false, kod: "klasor_yok" }), ara: async () => ({ ok: true, deger: [] }), metin: async () => ({ ok: false, kod: "belge_metinsiz" }), klasorAc: depo.klasorAc } });
    await ciplak.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await ciplak.oturum.baglan();
    await ciplak.oturum.kisiSec("ayse@example.test", "gizli1");
    const s = await dosyaKlasoruAc(ciplak.oturum, G);
    expect(s).toMatchObject({ ok: true, deger: { bagli: false } });
  });
});

describe("a link write the request budget refused", () => {
  it("is tried again in the background after a wait and lands; the answer says it will be written", async () => {
    const beklenen: number[] = [];
    const asil = zaman.bekle;
    zaman.bekle = async (ms) => void beklenen.push(ms);
    try {
      const yanitlar = [{ durum: "reddedildi", kod: "kota" }, { durum: "reddedildi", kod: "kota" }, { durum: "yazildi" }];
      const komutlar: unknown[] = [];
      let n = 0;
      const oturum = {
        al: () => ({ magaza: null }),
        belgeKokleri: async () => ({ ok: true as const, deger: [{ id: "kok-1", ad: "Müvekkiller", rol: "müvekkil kökü", buro: "KCD", yazma: true }] }),
        belgeKlasorAc: async (g: { ad: string }) => ({ ok: true as const, deger: { id: "k-1", ad: g.ad, yeni: true, adres: "https://drive.google.com/drive/folders/k-1", alt: [] } }),
        komut: async (_ad: string, girdi: unknown) => {
          komutlar.push(girdi);
          return { yanit: yanitlar[Math.min(n++, yanitlar.length - 1)] };
        },
        komutNo: () => `k${n}`,
      };
      const s = await muvekkilKlasoruAc(oturum as never, { muvekkilNo: "M-0001", ad: "Kurgu Ltd" });
      expect(s.ok && s.deger.bekliyor).toBe(true);
      // the background tries run to the end without anybody waiting for them
      await new Promise((r) => setTimeout(r, 0));
      await new Promise((r) => setTimeout(r, 0));
      expect(komutlar).toHaveLength(3);
      expect(beklenen).toEqual([BAGLANTI_BEKLEMELERI_MS[0], BAGLANTI_BEKLEMELERI_MS[1]]);
    } finally {
      zaman.bekle = asil;
    }
  });
});

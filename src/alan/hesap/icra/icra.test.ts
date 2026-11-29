import { describe, expect, it } from "vitest";
import { type Kurus } from "../../../cekirdek/para";
import { DENEME, okumaYap, TL } from "../deneme";
import { tlMetni, type HesapDonus } from "../ortak";
import { icraDosyaHesabi, tahsilHarci, type DosyaGirdisi } from "./dosya";
import { ihaleHesabi } from "./ihale";
import { siraCetveli } from "./sira";
import { nafakaKiraTakibi } from "./takip";

const ok = (d: HesapDonus) => {
  if (!d.ok) throw new Error(`beklenen sonuç yok: ${d.metin}`);
  return d.cikti;
};
const k = (n: number) => n as Kurus;
/** Interest on `ana` kuruş for `gun` days at `yb` (yüzde binde), adding day by day and rounding once (independent of the program's code). */
function gunGun(ana: number, gun: number, yb: number): number {
  let pay = 0n;
  for (let i = 0; i < gun; i++) pay += BigInt(ana) * BigInt(yb);
  return Number((pay * 2n + 36_500_000n) / (2n * 36_500_000n));
}

const temel: DosyaGirdisi = {
  ana: TL(100_000),
  faizTuru: "yasal",
  elleOran: null,
  faizBaslangic: "2026-01-01",
  takipGunu: "2026-04-01",
  hesapGunu: "2026-04-01",
  masraf: TL(1_000),
  vekalet: TL(15_000),
  acilisHarci: false,
  tahsilatlar: [],
  bugunEvre: "once",
};

describe("icra dosya hesabı", () => {
  it("on the takip day: işlemiş faiz, masraf and vekâlet, and the harç of the stage on top", () => {
    const faiz = gunGun(TL(100_000), 90, 24_000); // 01.01 - 01.04.2026
    const kalan = TL(100_000) + faiz + TL(16_000);
    const harc = Math.round((kalan * 4_550) / 100_000); // 4,55 % tahsil harcı; the 2 % cezaevi harcı is not the debtor's
    const c = ok(icraDosyaHesabi(temel, DENEME, "2026"));
    expect(c.buyuk).toBe(tlMetni(k(kalan + harc)));
    expect(c.satirlar.map((s) => s.metin).join("\n")).toContain(`Takip öncesi işlemiş faiz: 01.01.2026 - 01.04.2026, 90 gün = ${tlMetni(k(faiz))}`);
  });

  it("takip sonrası faiz and a part payment: harç first, then masraf, faiz, anapara (TBK 100)", () => {
    const g: DosyaGirdisi = { ...temel, hesapGunu: "2026-07-01", tahsilatlar: [{ gun: "2026-05-01", tutar: TL(30_000), evre: "sonra" }], bugunEvre: "satis" };
    const faiz0 = gunGun(TL(100_000), 90, 24_000);
    const alacakKismi = Math.round((TL(30_000) * 100_000) / 109_100); // 9,10 % harç inside the payment
    const harc1 = TL(30_000) - alacakKismi;
    const masraf = TL(16_000);
    const f1 = gunGun(TL(100_000), 30, 24_000); // 01.04 - 01.05, accrued before the payment day
    const anaya = alacakKismi - masraf - (faiz0 + f1); // the payment clears masraf and all interest, the rest is principal
    const ana2 = TL(100_000) - anaya;
    const f2 = gunGun(ana2, 61, 24_000); // 01.05 - 01.07
    const kalan = ana2 + f2;
    const harcSon = Math.round((kalan * 11_380) / 100_000); // 11,38 %
    const c = ok(icraDosyaHesabi(g, DENEME, "2026"));
    expect(c.buyuk).toBe(tlMetni(k(kalan + harcSon)));
    expect(c.ikinci).toBe(tlMetni(TL(30_000)));
    expect(c.ikinciAlt).toContain(tlMetni(k(harc1)));
    expect(c.satirlar.map((s) => s.metin).join("\n")).toContain(`kalan anapara ${tlMetni(k(ana2))} üzerinden`);
  });

  it("paying exactly the toplam borç clears the file", () => {
    const toplam = ok(icraDosyaHesabi({ ...temel, hesapGunu: "2026-06-01" }, DENEME, "2026")).buyuk;
    const sayi = Number(toplam.replace(" TL", "").replace(/\./g, "").replace(",", "."));
    const g = { ...temel, hesapGunu: "2026-06-01", tahsilatlar: [{ gun: "2026-06-01", tutar: TL(sayi), evre: "once" as const }] };
    const c = ok(icraDosyaHesabi(g, DENEME, "2026"));
    // the whole debt paid on the hesap day: nothing but rounding dust is left
    const kalan = Number(c.buyuk.replace(" TL", "").replace(/\./g, "").replace(",", "."));
    expect(kalan).toBeLessThan(0.05);
  });

  it("başvurma and peşin harç are added to the masraf when asked", () => {
    const a = ok(icraDosyaHesabi(temel, DENEME, "2026")).satirlar.map((s) => s.metin).join("\n");
    const b = ok(icraDosyaHesabi({ ...temel, acilisHarci: true }, DENEME, "2026")).satirlar.map((s) => s.metin).join("\n");
    expect(a).not.toContain("Başvurma harcı");
    expect(b).toContain("Başvurma harcı 500,00 TL");
    expect(b).toContain("Peşin harç = ");
  });

  it("refuses dates out of order and names the missing table", () => {
    expect(icraDosyaHesabi({ ...temel, hesapGunu: "2026-03-01" }, DENEME, "2026")).toMatchObject({ ok: false });
    expect(icraDosyaHesabi({ ...temel, tahsilatlar: [{ gun: "2026-04-01", tutar: TL(1), evre: "once" }], hesapGunu: "2026-05-01" }, DENEME, "2026")).toMatchObject({ ok: false });
    expect(icraDosyaHesabi(temel, okumaYap({}, { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] }), "2026")).toMatchObject({ metin: "İcra harçları 2026 girilmedi · yönetici girer", eksikTablo: true });
    expect(icraDosyaHesabi(temel, okumaYap({ "icra-harclari": { "Tahsil harcı · haciz öncesi": 1 } }), "2026")).toMatchObject({ eksikTablo: true, metin: "Yasal faiz 2026 girilmedi · yönetici girer" });
  });

  it("a contract rate needs no table", () => {
    const g: DosyaGirdisi = { ...temel, faizTuru: "sozlesme", elleOran: 48_000 };
    const faiz = gunGun(TL(100_000), 90, 48_000);
    const kalan = TL(100_000) + faiz + TL(16_000);
    expect(ok(icraDosyaHesabi(g, DENEME, "2026")).buyuk).toBe(tlMetni(k(kalan + Math.round((kalan * 4_550) / 100_000))));
  });
});

describe("tahsil harcı", () => {
  it("is part of the amount paid, by stage", () => {
    const t = TL(10_000);
    const alacak = Math.round((t * 100_000) / 104_550);
    const tahsil = Math.round((t * 4_550) / 104_550);
    const c = ok(tahsilHarci(k(t), "once", DENEME, "2026"));
    expect(c.ikinci).toBe(tlMetni(k(alacak)));
    expect(c.buyuk).toBe(tlMetni(k(t - alacak)));
    expect(c.satirlar.map((s) => s.metin).join(" ")).toContain(`Tahsil harcı ${tlMetni(k(tahsil))}`);
    // a later stage costs more
    const s = ok(tahsilHarci(k(t), "satis", DENEME, "2026"));
    expect(Number(s.buyuk.replace(/\D/g, ""))).toBeGreaterThan(Number(c.buyuk.replace(/\D/g, "")));
  });
});

describe("nafaka ve kira takibi", () => {
  const g = { tur: "nafaka" as const, aylik: TL(5_000), ilkVade: "2026-01-15", ay: 3, faizTuru: "yasal" as const, elleOran: null, takipGunu: "2026-04-20", hesapGunu: null };
  it("every unpaid month bears interest from its own due day", () => {
    const faiz = gunGun(TL(5_000), 95, 24_000) + gunGun(TL(5_000), 64, 24_000) + gunGun(TL(5_000), 36, 24_000); // 15.01, 15.02, 15.03 to 20.04
    const c = ok(nafakaKiraTakibi(g, DENEME, "2026"));
    expect(c.buyuk).toBe(tlMetni(k(TL(15_000) + faiz)));
    expect(c.ikinci).toBe(tlMetni(TL(15_000)));
  });
  it("a month that falls due after the takip day carries no interest; interest after the takip is added to the hesap day", () => {
    const c = ok(nafakaKiraTakibi({ ...g, tur: "kira", ilkVade: "2026-03-15", ay: 2, takipGunu: "2026-04-01", hesapGunu: "2026-05-01" }, DENEME, "2026"));
    const f = gunGun(TL(5_000), 17, 24_000) + gunGun(TL(5_000), 30, 24_000); // 15.03-01.04, then 01.04-01.05
    expect(c.buyuk).toBe(tlMetni(k(TL(10_000) + f + gunGun(TL(5_000), 16, 24_000)))); // second installment accrues only from 15 April
    expect(c.uyarilar.join(" ")).toContain("TBK 315");
  });
  it("waits while blank and refuses an impossible number of months", () => {
    expect(nafakaKiraTakibi({ ...g, aylik: null }, DENEME, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(nafakaKiraTakibi({ ...g, ay: 0 }, DENEME, "2026")).toMatchObject({ ok: false });
  });
});

describe("ihale teminatı ve bedeli", () => {
  const g = { muhammen: TL(1_000_000), rucanli: TL(600_000), masraf: TL(20_000), teklif: null, kdv: null, artirma: "ikinci" as const, ortaklik: false };
  it("teminat is a tenth (İİK 114); at the second artırma the asgari bedel is the larger of half and the secured alacaklar, plus the costs", () => {
    const c = ok(ihaleHesabi(g, DENEME, "2026"));
    expect([c.buyuk, c.ikinci]).toEqual(["100.000,00 TL", "620.000,00 TL"]);
    expect(ok(ihaleHesabi({ ...g, rucanli: TL(100_000) }, DENEME, "2026")).ikinci).toBe("520.000,00 TL");
  });
  it("an offer that does not pass the asgari bedel cannot be sold; one that passes pays the rest, damga and KDV", () => {
    expect(ok(ihaleHesabi({ ...g, teklif: TL(620_000) }, DENEME, "2026")).uyarilar.join(" ")).toContain("ihale yapılamaz");
    const c = ok(ihaleHesabi({ ...g, teklif: TL(650_000), kdv: 1_000 }, DENEME, "2026"));
    const damga = Math.round((TL(650_000) * 569) / 100_000);
    const kdv = Math.round((TL(650_000) * 1_000) / 100_000);
    expect(c.buyuk).toBe("650.000,00 TL");
    expect(c.ikinci).toBe(tlMetni(k(TL(550_000) + damga + kdv)));
  });
  it("without a damga table the price is still worked and the omission is said", () => {
    const c = ok(ihaleHesabi({ ...g, teklif: TL(650_000) }, okumaYap(), "2026"));
    expect(c.ikinci).toBe("550.000,00 TL");
    expect(c.uyarilar.join(" ")).toContain("Damga vergisi hesaba katılmadı");
  });
});

describe("sıra cetveli", () => {
  it("pays rank by rank and shares a short rank in proportion to the alacak", () => {
    const c = ok(siraCetveli(TL(100_000), TL(10_000), [{ ad: "A", sira: 1, alacak: TL(30_000) }, { ad: "B", sira: 2, alacak: TL(40_000) }, { ad: "C", sira: 2, alacak: TL(80_000) }]));
    const metin = c.satirlar.map((s) => s.metin).join("\n");
    expect(metin).toContain("A (1. sıra): alacak 30.000,00 TL, alacağı 30.000,00 TL");
    expect(metin).toContain("B (2. sıra): alacak 40.000,00 TL, alacağı 20.000,00 TL");
    expect(metin).toContain("C (2. sıra): alacak 80.000,00 TL, alacağı 40.000,00 TL");
    expect(c.buyuk).toBe("90.000,00 TL");
  });
  it("shares add up to the amount to the kuruş", () => {
    const c = ok(siraCetveli(k(10_000), null, [{ ad: "A", sira: 1, alacak: k(50_000) }, { ad: "B", sira: 1, alacak: k(50_000) }, { ad: "C", sira: 1, alacak: k(50_000) }]));
    expect(c.buyuk).toBe("100,00 TL");
    expect(c.satirlar.map((s) => s.metin).join("\n")).toContain("alacağı 33,34 TL");
  });
  it("a surplus goes back to the debtor; bad ranks and costs are refused", () => {
    expect(ok(siraCetveli(TL(1_000), null, [{ ad: "A", sira: 1, alacak: TL(400) }])).ikinci).toBe("600,00 TL");
    expect(siraCetveli(TL(1_000), null, [{ ad: "A", sira: 5, alacak: TL(1) }])).toMatchObject({ ok: false });
    expect(siraCetveli(TL(1_000), TL(2_000), [{ ad: "A", sira: 1, alacak: TL(1) }])).toMatchObject({ ok: false });
  });
});

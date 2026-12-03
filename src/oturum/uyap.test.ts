import { describe, expect, it } from "vitest";
import { kuralSec } from "../alan/uyap/sorguOneri";
import { hesapMi, kuralBul, sureHesapla, SURE_KURALLARI, TATIL_VERISI } from "../cekirdek/sure";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

const UYG = SAHTE_DOSYA.uygulama as string;
const DUR = SAHTE_DOSYA.durusma as string;
const sutun = (g: string[][], ad: string): string[] => g.slice(1).map((r) => String(r[(g[0] ?? []).indexOf(ad)] ?? ""));

/** What the screen sends for a bilirkişi raporu that reached the address by e-tebligat on 24.11.2026. */
function sure() {
  const h = sureHesapla({ kuralId: "hmk_bilirkisi", baslangic: "2026-11-24", tebligat: "uets", bugun: "2026-11-23", ivedi: false, tutuklu: false }, SURE_KURALLARI, TATIL_VERISI);
  if (!hesapMi(h)) throw new Error("hesap");
  return { kaynak: "uygulama", kuralId: "hmk_bilirkisi", baslik: "Bilirkişi raporuna itiraz", baslangic: "2026-11-24", sonGun: h.kanuni, guvenli: h.guvenli, tebligat: "uets" as const };
}

describe("UYAP: one confirmed paper is one command", () => {
  it("the tebligat with its süre, the hearing, the görev and the note are written together and undone together", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("uyapEvrakIsle", {
      komutId: "u1",
      dosya: "D-0119",
      evrak: "Bilirkişi raporu",
      tebligat: { tebligTarihi: "2026-11-24", konu: "Bilirkişi raporu", kanal: "UETS", evrakKontrol: true, sure: sure() },
      durusma: { tarih: "2027-03-12", saat: "10:30" },
      gorev: { is: "Bilirkişi raporunu incele, itirazı değerlendir", sorumlu: "AY" },
      not: "UYAP: Bilirkişi raporu geldi (18.11.2026)",
    });
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.etkinlik).toBe("UYAP evrakı işlendi · Bilirkişi raporu · D-0119");
    expect(y.geriAlinabilir).toBe(true);
    const tebligat = sheets.hucreler(UYG, "TEBLİGAT") as string[][];
    expect(sutun(tebligat, "DOSYA NO")).toEqual(["D-0119"]);
    const sureler = sheets.hucreler(UYG, "SÜRELER") as string[][];
    expect(sutun(sureler, "SÜRE TÜRÜ")).toEqual(["Bilirkişi raporuna itiraz"]);
    const durusmalar = sheets.hucreler(DUR, "DURUŞMALAR") as string[][];
    expect(sutun(durusmalar, "DOSYA KCD NO")).toContain("D-0119");
    // a hearing and a süre share the E series: one plan never gives both the same number
    const enolar = [...sutun(durusmalar, "KCD NO"), ...sutun(sureler, "KCD NO")].filter((n) => n.startsWith("E-"));
    expect(new Set(enolar).size).toBe(enolar.length);
    expect(sutun(sheets.hucreler(UYG, "GÖREVLER") as string[][], "DOSYA NO")).toContain("D-0119");
    expect((sheets.hucreler(UYG, "NOTLAR") as string[][]).flat().join(" ")).toContain("UYAP: Bilirkişi raporu geldi");

    const geri = await o.geriAl("u1");
    expect(geri.durum).toBe("yazildi");
    // undone rows are retired into SİLİNENLER (the row itself stays, as for every undo)
    const emekli = [...sutun(sheets.hucreler(UYG, "SİLİNENLER") as string[][], "KCD NO"), ...sutun(sheets.hucreler(DUR, "SİLİNENLER") as string[][], "KCD NO")];
    const yeniDurusma = sutun(durusmalar, "KCD NO")[sutun(durusmalar, "DOSYA KCD NO").indexOf("D-0119")] ?? "";
    for (const no of [yeniDurusma, ...sutun(sureler, "KCD NO"), ...sutun(tebligat, "KCD NO")]) expect(emekli).toContain(no);
  });

  it("a paper that came by UETS does not add five days to işe iade davası", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("uyapEvrakIsle", {
      komutId: "u5",
      dosya: "D-0119",
      evrak: "Tebligat",
      tebligat: { tebligTarihi: "2026-11-02", konu: "Son tutanak", kanal: "UETS", evrakKontrol: true, sure: { kaynak: "uygulama", kuralId: "ise_iade_dava", baslik: "İşe iade davası", baslangic: "2026-11-02", sonGun: "2026-11-16", guvenli: "2026-11-16", tebligat: "uets" } },
    });
    expect(y.yanit.durum).toBe("yazildi");
    expect(sutun(sheets.hucreler(UYG, "SÜRELER") as string[][], "SON GÜN").join()).toMatch(/16\.11\.2026|2026-11-16/);
  });

  it("every süre the UYAP window proposes starts with service", () => {
    const turler = ["tensip", "bilirkisi", "cevap", "gerekceli"] as const;
    const mahkemeler = ["Asliye Hukuk", "Asliye Ceza", "İdare Mahkemesi", "İcra Hukuk Mahkemesi", "Bölge Adliye Mahkemesi Hukuk Dairesi", "Bölge Adliye Mahkemesi Ceza Dairesi", "Bölge İdare Mahkemesi"];
    // R-41: tensip, cevap and bilirkişi are HMK steps; a ceza or idare court gets no rule at all (nothing is proposed)
    for (const t of turler) for (const m of mahkemeler) {
      if (t !== "gerekceli" && /ceza|idare/u.test(m.toLocaleLowerCase("tr-TR"))) expect(kuralSec(t, m), `${t} ${m}`).toBeNull();
      else expect(kuralBul(kuralSec(t, m) ?? "")?.baslar, `${t} ${m}`).toBe("teblig");
    }
  });

  it("a süre is not written without 'Evraktan kontrol ettim', and then nothing else of the paper is written either", async () => {
    const { o, sheets } = await kur();
    const once = (sheets.hucreler(UYG, "GÖREVLER") as string[][]).length;
    const y = await o.komut("uyapEvrakIsle", { komutId: "u2", dosya: "D-0119", evrak: "Bilirkişi raporu", tebligat: { tebligTarihi: "2026-11-24", konu: "Bilirkişi raporu", kanal: "UETS", evrakKontrol: false, sure: sure() }, gorev: { is: "İncele" } });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "evrak_kontrol_yok" });
    expect(sheets.hucreler(UYG, "TEBLİGAT")).toHaveLength(1);
    expect((sheets.hucreler(UYG, "GÖREVLER") as string[][]).length).toBe(once);
  });

  it("UYAP's day replaces the list's when the lawyer chooses it: the hearing in the list moves", async () => {
    const { o, sheets } = await kur();
    const y = await o.komut("uyapEvrakIsle", { komutId: "u3", dosya: "D-0118", evrak: "Duruşma zaptı", durusmaTasi: { kayitNo: "E-0501-k2", tarih: "2027-03-12", saat: "10:30" } });
    expect(y.yanit.durum).toBe("yazildi");
    const g = sheets.hucreler(DUR, "DURUŞMALAR") as string[][];
    expect(sutun(g, "TARİH")).toEqual(["12.03.2027"]);
  });

  it("nothing ticked is refused, not an empty write", async () => {
    const { o } = await kur();
    expect((await o.komut("uyapEvrakIsle", { komutId: "u4", dosya: "D-0118", evrak: "Ara karar" })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

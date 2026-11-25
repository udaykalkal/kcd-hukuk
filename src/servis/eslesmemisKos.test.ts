import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import { eslesmemisBagla, eslesmemisGeriAl, eslesmemisOturumu, PARCA } from "./eslesmemisKos";

const GELIR = SAHTE_DOSYA.gelir ?? "";
const no = (i: number) => `T-${String(i + 1).padStart(4, "0")}`;

async function hazir(n: number) {
  const t = sahteOturum({ hizliBekle: true });
  for (let i = 0; i < n; i++) {
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 1, no(i));
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 4, "Toplu Ad");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 8, "10,00");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 19, "Tahsil edildi");
  }
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const bagli = (t: Awaited<ReturnType<typeof hazir>>) => t.sheets.hucreler(GELIR, "KCD Tahsilatlar").slice(1).map((r) => r[4] ?? "");

describe("eslesmemisBagla: a big group in parts", () => {
  it("sends 45 rows in parts of at most 20 with progress, and one undo takes the whole run back in reverse", async () => {
    const t = await hazir(45);
    const adimlar: string[] = [];
    const s = await eslesmemisBagla({
      oturum: eslesmemisOturumu(t.oturum),
      tur: "tahsilat",
      kayitNolar: Array.from({ length: 45 }, (_, i) => no(i)),
      muvekkil: "M-0001",
      durdur: () => false,
      ilerleme: (y, top) => adimlar.push(`${y} / ${top}`),
      bekle: async (ms) => t.ileri(ms),
    });
    expect(PARCA).toBe(20);
    expect(adimlar).toEqual(["0 / 45", "20 / 45", "40 / 45", "45 / 45"]);
    expect(s).toMatchObject({ toplam: 45, yazilan: 45, durduruldu: false, beklemede: false, hatalar: [] });
    expect(s.komutlar).toHaveLength(3);
    expect(bagli(t)).toEqual(Array(45).fill("M-0001"));
    const geri = await eslesmemisGeriAl(eslesmemisOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(geri).toEqual({ geriAlinan: 3, hata: null });
    expect(bagli(t)).toEqual(Array(45).fill(""));
  });

  it("Durdur stops after the part in hand; what was written stays and can still be undone", async () => {
    const t = await hazir(45);
    let parca = 0;
    const s = await eslesmemisBagla({ oturum: eslesmemisOturumu(t.oturum), tur: "tahsilat", kayitNolar: Array.from({ length: 45 }, (_, i) => no(i)), muvekkil: "M-0001", durdur: () => parca++ >= 1, ilerleme: () => undefined, bekle: async (ms) => t.ileri(ms) });
    expect(s).toMatchObject({ yazilan: 20, durduruldu: true });
    expect(bagli(t).filter((x) => x === "M-0001")).toHaveLength(20);
    await eslesmemisGeriAl(eslesmemisOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(bagli(t).filter((x) => x === "M-0001")).toHaveLength(0);
  });

  it("a small group is one command", async () => {
    const t = await hazir(5);
    const s = await eslesmemisBagla({ oturum: eslesmemisOturumu(t.oturum), tur: "tahsilat", kayitNolar: [no(0), no(1), no(2)], muvekkil: "M-0001", durdur: () => false, ilerleme: () => undefined, bekle: async () => undefined });
    expect(s.komutlar).toHaveLength(1);
    expect(s.yazilan).toBe(3);
  });

  it("tying 20 rows of one group is one write to the sheet plus one activity-line write, and costs the same requests as one row", async () => {
    const say = async (n: number) => {
      const t = await hazir(n);
      t.istek.sifirla();
      const s = await eslesmemisBagla({ oturum: eslesmemisOturumu(t.oturum), tur: "tahsilat", kayitNolar: Array.from({ length: n }, (_, i) => no(i)), muvekkil: "M-0001", durdur: () => false, ilerleme: () => undefined, bekle: async () => undefined });
      expect(s.yazilan).toBe(n);
      return { yazma: t.istek.yazma(), okuma: t.istek.okuma() };
    };
    const bir = await say(1);
    const yirmi = await say(20);
    expect(yirmi).toEqual(bir);
    // one yazCok for the 20 rows (Tahsilatlar) and one for the activity line (uygulama file). Reads: first look at both files, guard and
    // read-back of both, one full read of Gelir (was 13 before the tab list was cached and snapshots reused), plus ONE fresh read of the
    // Tahsilatlar file right before the tie is planned, so a tie another person made a minute ago is recognised (src/oturum/karar.ts)
    expect(yirmi.yazma).toBe(2);
    expect(yirmi.okuma).toBe(8);
  });
});

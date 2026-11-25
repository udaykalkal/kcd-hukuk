import { describe, expect, it } from "vitest";
import { gorevTemizlikListesi } from "../oturum/gorevTemizlikVeri";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import { PARCA } from "./eslesmemisKos";
import { gorevleriTemizle, gorevTemizleGeriAl, gorevTemizleOturumu } from "./gorevTemizleKos";

const UYG = SAHTE_DOSYA.uygulama as string;
const no = (i: number) => `G-${String(i + 101).padStart(4, "0")}-k1`;
const BASLIK = (i: number) => `17.11.2026 11:15 Dilekçe ${i + 1} (Drive incelemesi — kontrol edin)`;

async function hazir(n: number) {
  const t = sahteOturum({ hizliBekle: true });
  for (let i = 0; i < n; i++) {
    t.sheets.elleYaz(UYG, "GÖREVLER", i + 2, 1, no(i));
    t.sheets.elleYaz(UYG, "GÖREVLER", i + 2, 2, "Açık");
    t.sheets.elleYaz(UYG, "GÖREVLER", i + 2, 5, BASLIK(i));
  }
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const satirlar = (t: Awaited<ReturnType<typeof hazir>>) => t.sheets.hucreler(UYG, "GÖREVLER").slice(1);

describe("gorevleriTemizle: imported görev titles cleaned in parts", () => {
  it("lists what the sheet holds, cleans 45 rows in parts of 20, and one undo restores every title, day and note; no row is removed", async () => {
    const t = await hazir(45);
    const liste = gorevTemizlikListesi(t.oturum.al().magaza, "2026-11-23");
    expect(liste).toHaveLength(45);
    const adimlar: string[] = [];
    const s = await gorevleriTemizle({
      oturum: gorevTemizleOturumu(t.oturum),
      gorevler: liste.map((x) => x.kayitNo),
      tamamla: new Set(),
      durdur: () => false,
      ilerleme: (y, top) => adimlar.push(`${y} / ${top}`),
      bekle: async (ms) => t.ileri(ms),
    });
    expect(PARCA).toBe(20);
    expect(adimlar).toEqual(["0 / 45", "20 / 45", "40 / 45", "45 / 45"]);
    expect(s).toMatchObject({ toplam: 45, yazilan: 45, durduruldu: false, beklemede: false, hatalar: [] });
    expect(s.komutlar).toHaveLength(3);
    const sonra = satirlar(t);
    expect(sonra).toHaveLength(45);
    expect(sonra[0]?.[4]).toBe("Dilekçe 1");
    expect(sonra[0]?.[2]).toBe("2026-11-17");
    expect(sonra[0]?.[3]).toBe("11:15");
    expect(sonra[0]?.[13]).toBe(`Önceki başlık: ${BASLIK(0)}`);
    expect(gorevTemizlikListesi(t.oturum.al().magaza, "2026-11-23")).toHaveLength(0);
    const geri = await gorevTemizleGeriAl(gorevTemizleOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(geri).toEqual({ geriAlinan: 3, hata: null });
    const once = satirlar(t);
    expect(once).toHaveLength(45);
    expect(once[0]?.[4]).toBe(BASLIK(0));
    expect(once[0]?.[2] ?? "").toBe("");
    expect(once[0]?.[13] ?? "").toBe("");
  });

  it("Durdur stops after the part in hand; what was written stays and can be undone", async () => {
    const t = await hazir(45);
    const liste = gorevTemizlikListesi(t.oturum.al().magaza, "2026-11-23").map((x) => x.kayitNo);
    let parca = 0;
    const s = await gorevleriTemizle({ oturum: gorevTemizleOturumu(t.oturum), gorevler: liste, tamamla: new Set(), durdur: () => parca++ >= 1, ilerleme: () => undefined, bekle: async (ms) => t.ileri(ms) });
    expect(s).toMatchObject({ yazilan: 20, durduruldu: true });
    expect(gorevTemizlikListesi(t.oturum.al().magaza, "2026-11-23")).toHaveLength(25);
    await gorevTemizleGeriAl(gorevTemizleOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(gorevTemizlikListesi(t.oturum.al().magaza, "2026-11-23")).toHaveLength(45);
  });
});

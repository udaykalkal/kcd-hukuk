import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../../../cekirdek/sifreli";
import { taslakSahte, type SahteTaslak } from "../../../oturum/sahteTaslak";
import { ortakYaz } from "../../../oturum/ortakBilgisayar";
import { KOPYA_EKI, UZAK_AZAMI_BAYT } from "./taslakEsitle";
import { ESITLEME_MS, metniDegistir, surumEkle, taslakDeposu, taslakEsitNotu, taslakEsitNotunuKapat, taslakKapisiKoy, taslakKisiKoy, taslakMetinden, taslakNotu, taslakSaklamayiSil, taslakSil, taslakYaz, taslakYazmaBekle, taslakYuklemeBekle, taslaklarOku, taslaklariEsitle, taslaklariTemizle } from "./taslakDurum";

const AYSE = "ayse@example.test";
const CAN = "can@example.test";

function depo(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage;
}

let kimde = AYSE;
let uzak: SahteTaslak;
const bilgisayar = new Map<string, Storage>();

/** The person leaves the computer they are at (their drafts are written there and sent) and sits down at another. */
async function otur(ad: string, kisi = AYSE): Promise<void> {
  taslakDeposu.temizle();
  await taslakYazmaBekle();
  taslakKapisiKoy(null);
  taslakKisiKoy("");
  const d = bilgisayar.get(ad) ?? depo();
  bilgisayar.set(ad, d);
  kimde = kisi;
  taslakKisiKoy(kisi, new Date(), d);
  await taslakYuklemeBekle();
  taslakKapisiKoy(uzak);
  await taslaklariEsitle();
}

const yaz = (metin: string, dosyaNo = "D-0001", ad = "Cevap dilekçesi") => taslakMetinden(ad, metin, new Date().toISOString(), "AY", dosyaNo);
const bul = (ad: string) => taslaklarOku().find((t) => t.ad === ad);
const govde = (ad: string) => bul(ad)?.paragraflar.map((p) => p.metin).join("\n");
const degistir = (ad: string, metin: string) => {
  const t = bul(ad);
  if (!t) throw new Error(`taslak yok: ${ad}`);
  taslakYaz(metniDegistir(t, t.paragraflar[0]!.id, metin));
};
const kayitlar = () => [...uzak.kayitlar.values()];

beforeEach(() => {
  anahtarDeposuKoy(bellekAnahtarDeposu());
  bilgisayar.clear();
  uzak = taslakSahte(() => kimde);
});
afterEach(async () => {
  taslakKapisiKoy(null);
  taslaklariTemizle();
  taslakKisiKoy("");
  taslakEsitNotunuKapat();
  await taslakYazmaBekle();
  anahtarDeposuKoy(undefined);
});

describe("2.29: the drafts of a case follow the lawyer", () => {
  it("a case draft goes up and comes to the other computer; one without a case and the text of computer files stay", async () => {
    await otur("buro");
    const t = yaz("Birinci metin");
    taslakYaz({ ...t, ekler: [{ ad: "gizli.pdf", metin: "BİLGİSAYAR DOSYASI" }] });
    yaz("Dosyasız metin", "", "Dosyasız not");
    await taslaklariEsitle();
    expect(kayitlar().map((k) => [k.sahip, k.dosyaNo, k.ad, k.surum])).toEqual([[AYSE, "D-0001", "Cevap dilekçesi", 1]]);
    expect(kayitlar()[0]!.kayit).not.toContain("BİLGİSAYAR DOSYASI");

    await otur("ev");
    expect(taslaklarOku().map((x) => x.ad)).toEqual(["Cevap dilekçesi"]);
    expect(govde("Cevap dilekçesi")).toBe("Birinci metin");
    // nothing changed: nothing is sent again
    const yazma = uzak.yazma;
    await taslaklariEsitle();
    expect(uzak.yazma).toBe(yazma);
  });

  it("a change made at home arrives at the office; the computer files of the office stay with the draft there", async () => {
    await otur("buro");
    const t = yaz("Birinci metin");
    taslakYaz({ ...t, ekler: [{ ad: "ek.pdf", metin: "ofiste" }] });
    await taslaklariEsitle();
    await otur("ev");
    degistir("Cevap dilekçesi", "Evde yazılan");
    await otur("buro");
    expect(govde("Cevap dilekçesi")).toBe("Evde yazılan");
    expect(bul("Cevap dilekçesi")?.ekler).toEqual([{ ad: "ek.pdf", metin: "ofiste" }]);
    expect(taslaklarOku()).toHaveLength(1);
  });

  it("changed on two computers: both are kept, the one here stays in place under its marked name, and the lawyer is told", async () => {
    await otur("buro");
    yaz("Ortak başlangıç");
    await taslaklariEsitle();
    await otur("ev");
    degistir("Cevap dilekçesi", "Evdeki hâl");
    await taslaklariEsitle();
    // the office computer was changed without seeing that
    taslakDeposu.temizle();
    await taslakYazmaBekle();
    taslakKapisiKoy(null);
    taslakKisiKoy("");
    taslakKisiKoy(AYSE, new Date(), bilgisayar.get("buro"));
    await taslakYuklemeBekle();
    degistir("Cevap dilekçesi", "Bürodaki hâl");
    const buradaki = bul("Cevap dilekçesi")!.id;
    taslakKapisiKoy(uzak);
    await taslaklariEsitle();
    expect(taslaklarOku().find((x) => x.id === buradaki)?.ad).toBe(`Cevap dilekçesi${KOPYA_EKI}`);
    expect(govde(`Cevap dilekçesi${KOPYA_EKI}`)).toBe("Bürodaki hâl");
    expect(govde("Cevap dilekçesi")).toBe("Evdeki hâl");
    expect(taslakEsitNotu()).toContain("İki hâli de duruyor");
    expect(kayitlar().filter((k) => !k.arsiv)).toHaveLength(2);
    await otur("ev");
    expect(taslaklarOku().map((x) => x.ad).sort()).toEqual(["Cevap dilekçesi", `Cevap dilekçesi${KOPYA_EKI}`]);
  });

  it("deleted on one computer: archived in the office, never destroyed, and gone from the other if untouched there", async () => {
    await otur("buro");
    yaz("Silinecek");
    await taslaklariEsitle();
    await otur("ev");
    taslakSil(bul("Cevap dilekçesi")!.id);
    await taslaklariEsitle();
    expect(kayitlar().map((k) => k.arsiv)).toEqual([true]);
    expect(kayitlar()[0]!.kayit).toContain("Silinecek");
    await otur("buro");
    expect(taslaklarOku()).toHaveLength(0);
  });

  it("deleted while its first save was on the way: it is still archived, not brought back", async () => {
    await otur("buro");
    yaz("Birinci metin");
    const asil = uzak.yaz;
    uzak.yaz = async (id, g) => {
      uzak.yaz = asil;
      const y = await asil(id, g);
      taslakSil(bul("Cevap dilekçesi")!.id);
      return y;
    };
    await taslaklariEsitle();
    await taslaklariEsitle();
    expect(taslaklarOku()).toHaveLength(0);
    expect(kayitlar().map((k) => k.arsiv)).toEqual([true]);
  });

  it("emptying the page's memory does not forget what is still to be archived", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    uzak.kopuk = true;
    taslakSil(bul("Cevap dilekçesi")!.id);
    taslaklariTemizle();
    uzak.kopuk = false;
    await taslaklariEsitle();
    expect(taslaklarOku()).toHaveLength(0);
    expect(kayitlar().map((k) => k.arsiv)).toEqual([true]);
  });

  it("an old draft in the office records is not read again on every round", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    const [k] = kayitlar();
    const eskiKayit = JSON.stringify({ ...(JSON.parse(k!.kayit) as object), acildi: Date.now() - 40 * 86_400_000 });
    uzak.kayitlar.set(k!.id, { ...k!, kayit: eskiKayit });
    const asil = uzak.oku;
    let okuma = 0;
    uzak.oku = (id) => ((okuma += 1), asil(id));
    await otur("ev");
    await taslaklariEsitle();
    await taslaklariEsitle();
    expect(taslaklarOku()).toHaveLength(0);
    expect(okuma).toBe(1);
  });

  it("deleted while offline: archived when the line is back, and not brought back meanwhile", async () => {
    await otur("buro");
    yaz("Silinecek");
    await taslaklariEsitle();
    uzak.kopuk = true;
    taslakSil(bul("Cevap dilekçesi")!.id);
    await otur("buro");
    expect(taslaklarOku()).toHaveLength(0);
    uzak.kopuk = false;
    await taslaklariEsitle();
    expect(taslaklarOku()).toHaveLength(0);
    expect(kayitlar().map((k) => k.arsiv)).toEqual([true]);
  });

  it("a save whose answer was lost is not taken for another computer's work", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    degistir("Cevap dilekçesi", "İkinci metin");
    const asil = uzak.yaz;
    uzak.yaz = async (id, g) => {
      await asil(id, g);
      return { ok: false, kod: "baglanti_yok" };
    };
    await taslaklariEsitle();
    uzak.yaz = asil;
    degistir("Cevap dilekçesi", "Üçüncü metin");
    await taslaklariEsitle();
    expect(taslaklarOku().map((x) => x.ad)).toEqual(["Cevap dilekçesi"]);
    expect(kayitlar()).toHaveLength(1);
    expect(kayitlar()[0]!.kayit).toContain("Üçüncü metin");
  });

  it("what was typed just before Çıkış goes up with it", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    degistir("Cevap dilekçesi", "Çıkıştan hemen önce");
    taslakDeposu.temizle();
    await taslakYazmaBekle();
    expect(kayitlar()[0]!.kayit).toContain("Çıkıştan hemen önce");
    expect(taslakNotu()).toBe("");
    // and the same computer does not think somebody else wrote it
    await otur("buro");
    expect(taslaklarOku().map((x) => x.ad)).toEqual(["Cevap dilekçesi"]);
  });

  it("a shared computer keeps nothing: the drafts come from the office and leave again with the person", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    const ortak = depo();
    ortakYaz(ortak, true);
    bilgisayar.set("ortak", ortak);
    await otur("ortak");
    expect(govde("Cevap dilekçesi")).toBe("Birinci metin");
    degistir("Cevap dilekçesi", "Ortak bilgisayarda");
    await otur("ev");
    expect(govde("Cevap dilekçesi")).toBe("Ortak bilgisayarda");
    expect(ortak.length).toBe(1);
  });

  it("nobody gets a colleague's drafts as their own, and a sign-in that changed meanwhile takes nothing over", async () => {
    await otur("buro");
    yaz("Ayşe'nin metni");
    await taslaklariEsitle();
    await otur("can-pc", CAN);
    expect(taslaklarOku()).toHaveLength(0);
    // another tab signed in as somebody else while Ayşe's page is still open
    await otur("buro");
    kimde = CAN;
    degistir("Cevap dilekçesi", "Sonradan");
    await taslaklariEsitle();
    expect(kayitlar().map((k) => k.sahip)).toEqual([AYSE]);
    expect(kayitlar()[0]!.kayit).not.toContain("Sonradan");
    kimde = AYSE;
  });

  it("'Taslaklarımı bu cihazdan sil' leaves the office copy and does not bring it straight back", async () => {
    await otur("buro");
    yaz("Birinci metin");
    await taslaklariEsitle();
    await taslakSaklamayiSil(bilgisayar.get("buro"));
    await taslaklariEsitle();
    expect(taslaklarOku()).toHaveLength(0);
    expect(kayitlar().map((k) => k.arsiv)).toEqual([false]);
    await otur("ev");
    degistir("Cevap dilekçesi", "Evde yeniden");
    await otur("buro");
    expect(govde("Cevap dilekçesi")).toBe("Evde yeniden");
  });

  it("a draft too big for the database stays here and the lawyer is told once", async () => {
    await otur("buro");
    yaz("a".repeat(UZAK_AZAMI_BAYT));
    await taslaklariEsitle();
    expect(kayitlar()).toHaveLength(0);
    expect(taslakEsitNotu()).toContain("sığmayacak kadar büyük");
    taslakEsitNotunuKapat();
    await taslaklariEsitle();
    expect(taslakEsitNotu()).toBe("");
  });

  it("only the last three versions go up", async () => {
    await otur("buro");
    let t = yaz("Metin");
    for (let i = 0; i < 6; i++) t = surumEkle(t, "AY", `Değişiklik ${i}`, new Date().toISOString());
    taslakYaz(t);
    await taslaklariEsitle();
    expect((JSON.parse(kayitlar()[0]!.kayit) as { taslak: { surumler: unknown[] } }).taslak.surumler).toHaveLength(3);
  });

  it("goes up by itself a little after the last change; an unreachable office is mentioned only when it stays so", async () => {
    await otur("buro");
    vi.useFakeTimers();
    try {
      yaz("Kendiliğinden");
      await vi.advanceTimersByTimeAsync(ESITLEME_MS + 10);
      expect(kayitlar()).toHaveLength(1);
      uzak.kopuk = true;
      await taslaklariEsitle();
      expect(taslakEsitNotu()).toBe("");
      await taslaklariEsitle();
      expect(taslakEsitNotu()).toContain("gönderilemiyor");
      uzak.kopuk = false;
      await taslaklariEsitle();
      expect(taslakEsitNotu()).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });
});

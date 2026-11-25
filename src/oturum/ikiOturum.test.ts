import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import type { Magaza } from "./baglan";
import { ayriCiftler, birlestirmeCiftleri } from "./birlestirVeri";
import { eslesmemisListesi, reddedilenler } from "./eslesmemisVeri";
import { isaretciSec } from "./isaretci";
import { maliGirdisi } from "./maliPano";
import { oturumKur, type Oturum } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

/**
 * Two people on two devices over one office (owner, 25.11.2026): what one has decided, the other does not decide again, and a screen
 * that was open before the decision cannot undo it. Nothing here lives on a device: every decision is a cell of the office's sheets.
 */
const AY = "ayse@example.test";
const SK = "selim@example.test";
const GUN = "2026-11-25";

function ofis(): SahteSheets {
  const s = sheetsSahte();
  sahteOfisKur(s, [], true);
  return s;
}

/** One device: its own browser storage, its own clock, the shared sheets (optionally behind a wrapper that can interfere). */
async function giris(sheets: SahteSheets, eposta: string, sar?: (s: SahteSheets) => SheetsPlug): Promise<Oturum> {
  const depo = depoSahte();
  const cihaz = eposta === AY ? "ca" : "cb";
  let n = 0;
  let saat = 0;
  await isaretciSec(depo, SAHTE_BAGLANTI_DOSYASI, () => `${cihaz}0`, new Date("2026-11-25T07:00:00Z"));
  const o = oturumKur({ depo, sheets: async () => (sar ? sar(sheets) : sheets), simdi: () => new Date(new Date("2026-11-25T07:00:00Z").getTime() + 3000 * saat++), uuid: () => `${cihaz}${++n}`, cihaz, bekle: async () => {}, kimlik: async () => eposta, otomatikBaglan: true });
  await o.ac();
  if (o.al().asama !== "bagli" || o.al().profil === null) throw new Error(`${eposta} baglanamadi`);
  return o;
}

const magaza = (o: Oturum): Magaza => {
  const m = o.al().magaza;
  if (!m) throw new Error("no store");
  return m;
};
const tahsilatNo = (sheets: SahteSheets, no: string): string => String(sheets.hucreler(SAHTE_DOSYA.gelir as string, "KCD Tahsilatlar").find((r) => r[0] === no)?.[4] ?? "");
const yaziGruplari = (o: Oturum, tur: "tahsilat" | "masraf" = "tahsilat") => eslesmemisListesi(magaza(o))?.turler[tur]?.gruplar.map((g) => g.etiket) ?? [];
const otoGruplar = (o: Oturum) => eslesmemisListesi(magaza(o))?.otomatik.tahsilat?.gruplar.map((g) => g.etiket) ?? [];
const ciftler = (o: Oturum) => birlestirmeCiftleri(magaza(o), GUN).map((c) => c.anahtar);

describe("a decision made on one device is not asked again on another", () => {
  it("a tie: the row is tied in the sheet, and the person who connects afterwards does not see it unmatched", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    expect(yaziGruplari(a)).toContain("Yıldız");
    expect((await a.komut("kayitMuvekkileBagla", { komutId: "t1", tur: "tahsilat", kayitNolar: ["T-0007"], muvekkil: "M-0005" })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tahsilatNo(sheets, "T-0007")).toBe("M-0005");
    const b = await giris(sheets, SK);
    expect(yaziGruplari(b)).not.toContain("Yıldız");
    expect(maliGirdisi(magaza(b)).tahsilatlar.find((x) => x.kayitNo === "T-0007")?.muvekkilNo).toBe("M-0005");
  });

  it("\"Doğru\" on an automatic tie: it leaves the automatic list of the next person", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    expect(otoGruplar(a).sort()).toEqual(["APS", "Borsan"]);
    await a.komut("kayitMuvekkileBagla", { komutId: "d1", tur: "tahsilat", kayitNolar: ["T-0003"], muvekkil: "M-0002" });
    const b = await giris(sheets, SK);
    expect(otoGruplar(b)).toEqual(["APS"]);
    expect(yaziGruplari(b)).not.toContain("Borsan");
  });

  it("\"Yanlış — ayır\": the pair is in the sheet's settings, and the next person sees the group unmatched and not tied", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    expect((await a.komut("ayarYaz", { komutId: "r1", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["borsan|M-0002"]) })).yanit).toMatchObject({ durum: "yazildi" });
    const b = await giris(sheets, SK);
    expect(reddedilenler(magaza(b))).toEqual(["borsan|M-0002"]);
    expect(otoGruplar(b)).toEqual(["APS"]);
    expect(yaziGruplari(b)).toContain("Borsan");
    expect(maliGirdisi(magaza(b)).tahsilatlar.find((x) => x.kayitNo === "T-0003")?.muvekkilNo).toBe("");
  });

  it("\"Aynı kişi değil\": the dismissed pair is not offered to the next person", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    expect(ciftler(a)).toContain("M-0003|M-0004");
    expect((await a.komut("ayarYaz", { komutId: "c1", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0003|M-0004"]) })).yanit).toMatchObject({ durum: "yazildi" });
    const b = await giris(sheets, SK);
    expect(ayriCiftler(magaza(b))).toEqual(["M-0003|M-0004"]);
    expect(ciftler(b)).not.toContain("M-0003|M-0004");
  });

  it("a merge: the next person sees the going record merged, in no pair, and its rows under the staying one", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const y = await a.komut("muvekkilleriBirlestir", { komutId: "b1", kalan: "M-0003", giden: "M-0004" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const b = await giris(sheets, SK);
    expect(ciftler(b).some((x) => x.includes("M-0004"))).toBe(false);
    expect(birlestirmeCiftleri(magaza(b), GUN).length).toBeLessThan(birlestirmeCiftleri(magaza(a), GUN).length + 1);
    const m4 = sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER").find((r) => r[0] === "M-0004");
    expect(m4?.[2]).toBe("Birleştirildi");
  });
});

describe("both have the list open and the second presses the button after the first", () => {
  it("the same müvekkil: done, the row is not written again, and the notice names who", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const b = await giris(sheets, SK);
    expect(yaziGruplari(b)).toContain("Yıldız");
    await a.komut("kayitMuvekkileBagla", { komutId: "s1", tur: "tahsilat", kayitNolar: ["T-0007"], muvekkil: "M-0005" });
    expect(yaziGruplari(b)).toContain("Yıldız"); // B's screen is stale
    const y = await b.komut("kayitMuvekkileBagla", { komutId: "s2", tur: "tahsilat", kayitNolar: ["T-0007"], muvekkil: "M-0005" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(y.uyarilar).toEqual([{ kod: "az_once_baglanmis", p: { kim: "AY" } }]);
    expect(y.geriAlinabilir).toBe(false);
    expect(yaziGruplari(b)).not.toContain("Yıldız");
    expect(tahsilatNo(sheets, "T-0007")).toBe("M-0005");
    expect(b.al().bekleyen).toEqual([]);
  });

  it("another müvekkil: refused with who and where, the first tie stays, nothing is waiting", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const b = await giris(sheets, SK);
    await a.komut("kayitMuvekkileBagla", { komutId: "s1", tur: "tahsilat", kayitNolar: ["T-0007"], muvekkil: "M-0005" });
    const y = await b.komut("kayitMuvekkileBagla", { komutId: "s2", tur: "tahsilat", kayitNolar: ["T-0007"], muvekkil: "M-0006" });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "baska_muvekkile_bagli", p: { kim: "AY", kayitNo: "M-0005" } });
    expect(tahsilatNo(sheets, "T-0007")).toBe("M-0005");
    expect(b.al().bekleyen).toEqual([]);
    expect(yaziGruplari(b)).not.toContain("Yıldız");
  });

  it("an automatic group the other person already tied: \"Doğru\" is done too", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const b = await giris(sheets, SK);
    await a.komut("kayitMuvekkileBagla", { komutId: "o1", tur: "masraf", kayitNolar: ["X-0004"], muvekkil: "M-0002" });
    const y = await b.komut("kayitMuvekkileBagla", { komutId: "o2", tur: "masraf", kayitNolar: ["X-0004"], muvekkil: "M-0002" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(y.uyarilar[0]).toMatchObject({ kod: "az_once_baglanmis", p: { kim: "AY" } });
  });
});

describe("the settings lists: two people adding at nearly the same time lose nothing", () => {
  it("a pair added by the other person after this screen was read is kept", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const b = await giris(sheets, SK);
    await a.komut("ayarYaz", { komutId: "l1", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0001|M-0002"]) });
    // B's list in memory still has nothing; its screen writes its own list plus the new pair
    const y = await b.komut("ayarYaz", { komutId: "l2", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0003|M-0004"]) });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(ayriCiftler(magaza(b)).sort()).toEqual(["M-0001|M-0002", "M-0003|M-0004"]);
    const c = await giris(sheets, AY);
    expect(ayriCiftler(magaza(c)).sort()).toEqual(["M-0001|M-0002", "M-0003|M-0004"]);
  });

  it("the same for the rejected ties, and a pair the other person already added is a quiet success", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    const b = await giris(sheets, SK);
    await a.komut("ayarYaz", { komutId: "l1", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["borsan|M-0002"]) });
    const y = await b.komut("ayarYaz", { komutId: "l2", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["aps|M-0003"]) });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(reddedilenler(magaza(b)).sort()).toEqual(["aps|M-0003", "borsan|M-0002"]);
    const ayni = await b.komut("ayarYaz", { komutId: "l3", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["borsan|M-0002"]) });
    expect(ayni.yanit).toMatchObject({ durum: "yazildi" });
    expect(reddedilenler(magaza(b)).sort()).toEqual(["aps|M-0003", "borsan|M-0002"]);
  });

  it("the other person writes between this device's read and its write: the executor's conflict is answered by one retry on the fresh value", async () => {
    const sheets = ofis();
    const a = await giris(sheets, AY);
    let eklendi = false;
    let oku = -1;
    // B's plug lets A write right after B's first read of its command has been answered: B's write meets a changed cell
    const sar = (s: SahteSheets): SheetsPlug => ({
      ...s,
      okuCok: async (d, l) => {
        const r = await s.okuCok(d, l);
        if (!eklendi && oku >= 0 && ++oku === 1) {
          eklendi = true;
          await a.komut("ayarYaz", { komutId: "y1", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0001|M-0002"]) });
        }
        return r;
      },
    });
    const b = await giris(sheets, SK, sar);
    oku = 0; // armed: the first read of the next command is answered, then A writes
    const y = await b.komut("ayarYaz", { komutId: "y2", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0003|M-0004"]) });
    expect(eklendi).toBe(true);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(ayriCiftler(magaza(b)).sort()).toEqual(["M-0001|M-0002", "M-0003|M-0004"]);
    expect(b.al().bekleyen).toEqual([]);
  });
});

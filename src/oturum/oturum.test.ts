import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { depoSahte as depoSahteYeni } from "../google/depo.sahte";
import type { CihazMetniDeposu } from "./cihazMetni";
import { oturumKur, type OturumKaynagi } from "./oturum";
import { ofisFotografi } from "./ortak";
import { SAHTE_BAGLANTI_DOSYASI, sahteOfisKur } from "./sahteOfis";

const BAG = SAHTE_BAGLANTI_DOSYASI;

function kur(sheets: SahteSheets | null = sheetsSahte()) {
  if (sheets) sahteOfisKur(sheets);
  const depo = depoSahte();
  let n = 0;
  const k: OturumKaynagi = { depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}` };
  const o = oturumKur(k);
  return { o, depo, sheets };
}

describe("session", () => {
  it("starts empty: a first setup, nothing connected", async () => {
    const { o } = kur();
    expect(o.al().acilis).toBeNull();
    await o.ac();
    expect(o.al()).toMatchObject({ acilis: { durum: "ilk_kurulum" }, asama: "bos", magaza: null });
  });

  it("never connects by itself", async () => {
    const { o, sheets } = kur();
    await o.ac();
    expect(sheets?.cagriSayisi()).toBe(0);
  });

  it("takes a pasted link as the pointer and then asks who is at the keyboard", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(`https://docs.google.com/spreadsheets/d/${BAG}/edit`);
    expect(o.al().isaretci?.id).toBe(BAG);
    expect(o.al().acilis).toEqual({ durum: "profil_sec" });
  });

  it("refuses something that is not a file id and says why", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec("merhaba");
    expect(o.al().red).toEqual({ kod: "baglanti_dosya_id", p: { rol: "bağlantı" } });
    expect(o.al().isaretci).toBeNull();
  });

  it("refuses to connect without a pointer", async () => {
    const { o } = kur();
    await o.ac();
    await o.baglan();
    expect(o.al().asama).toBe("bos");
    expect(o.al().red?.kod).toBe("baglanti_dosya_id");
  });

  it("connects, ticking progress, and holds the records", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    const adimlar: string[] = [];
    o.abone(() => {
      const i = o.al().ilerleme;
      if (i && i.toplam) adimlar.push(`${i.okunan}/${i.toplam}`);
    });
    await o.baglan();
    expect(o.al().asama).toBe("bagli");
    expect(adimlar.at(-1)).toBe("7/7");
    const g = ofisFotografi(o.al().magaza);
    expect(g?.davalar).toHaveLength(3);
    expect([...(g?.emekli ?? [])]).toEqual(["D-0002"]);
    expect(g?.notlar?.[0]).toEqual(["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT", "TÜR", "AYRINTI", "SON GÜNCELLEME"]);
    // the dosya page needs the deadlines and the saved summaries too: without them it says "Süre listesi okunmadı"
    expect(g?.sureler?.[0]?.length).toBeGreaterThan(3);
    expect(g?.ozetler?.[0]?.length).toBeGreaterThan(3);
  });

  it("says Google is not signed in when no source can serve", async () => {
    const { o } = kur(null);
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    expect(o.al()).toMatchObject({ asama: "kaynak_yok", magaza: null, red: { kod: "giris_yok" } });
  });

  it("shows nothing when Google cannot be reached", async () => {
    const { o, sheets } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    sheets?.hataVer("baglanti_yok");
    await o.baglan();
    expect(o.al()).toMatchObject({ asama: "ulasilamadi", magaza: null, red: { kod: "baglanti_yok" } });
    expect(ofisFotografi(o.al().magaza)).toBeNull();
  });

  it("selects the person after connecting and keeps only e-mail and short name", async () => {
    const { o, depo } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.kisiSec("ayse@example.test", "gizli1");
    expect(o.al().red).toBeNull();
    expect(o.al().profil).toEqual({ eposta: "ayse@example.test", kisa: "AY" });
    expect(await depo.oku("profil")).toEqual({ ok: true, deger: { eposta: "ayse@example.test", kisa: "AY" } });
    expect(JSON.stringify(depo.anahtarlar())).not.toContain("gizli1");
  });

  it("refuses a wrong password without saying whether the account exists", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.kisiSec("ayse@example.test", "yanlis1");
    expect(o.al().red).toEqual({ kod: "sifre_yanlis" });
    expect(o.al().profil).toBeNull();
  });

  it("does not choose a person before the store is connected", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.kisiSec("ayse@example.test", "gizli1");
    expect(o.al().red).toEqual({ kod: "kayit_yok" });
  });

  it("reopens on a known device with the person remembered", async () => {
    const a = kur();
    await a.o.ac();
    await a.o.dosyaSec(BAG);
    await a.o.baglan();
    await a.o.kisiSec("ayse@example.test", "gizli1");
    const b = oturumKur({ depo: a.depo, sheets: async () => a.sheets, simdi: () => new Date(), uuid: () => "x" });
    await b.ac();
    expect(b.al()).toMatchObject({ acilis: { durum: "bos_kabuk" }, profil: { kisa: "AY" }, asama: "bos", magaza: null });
  });

  it("changing the connection file clears the store, the same file does not", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.dosyaSec(BAG);
    expect(o.al().magaza).not.toBeNull();
    await o.dosyaSec("baskaDosyaId000001");
    expect(o.al()).toMatchObject({ magaza: null, asama: "bos" });
  });

  it("disconnecting empties the shell but keeps the pointer and the person", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.kisiSec("ayse@example.test", "gizli1");
    o.baglantiyiKes();
    expect(o.al()).toMatchObject({ asama: "bos", magaza: null });
    expect(o.al().isaretci?.id).toBe(BAG);
    expect(o.al().profil?.kisa).toBe("AY");
  });

  it("lets the person change profile", async () => {
    const { o } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.kisiSec("ayse@example.test", "gizli1");
    await o.profiliDegistir();
    expect(o.al()).toMatchObject({ profil: null, acilis: { durum: "profil_sec" } });
  });

  it("ignores a read that finishes after the person disconnected", async () => {
    const { o, sheets } = kur();
    await o.ac();
    await o.dosyaSec(BAG);
    const p = o.baglan();
    o.baglantiyiKes();
    await p;
    expect(o.al()).toMatchObject({ asama: "bos", magaza: null });
    expect(sheets?.cagriSayisi()).toBeGreaterThan(0);
  });

  it("answers an empty grid before any connection", () => {
    expect(ofisFotografi(null)).toBeNull();
  });
});

describe("device text (B-31)", () => {
  function deposu(): CihazMetniDeposu & { n: number; eski: number; temizlendi: number } {
    const d = { n: 2, eski: 1, temizlendi: 0, temizle: () => { d.temizlendi++; const n = d.n; d.n = 0; return n; }, yasliTemizle: () => { const e = d.eski; d.eski = 0; return e; } };
    return d;
  }
  function kurZamanli() {
    const sheets = sheetsSahte();
    sahteOfisKur(sheets);
    const depo = depoSahteYeni();
    let simdi = new Date("2026-11-23T07:00:00Z");
    const o = oturumKur({ depo, sheets: async () => sheets, simdi: () => simdi, uuid: () => "u" });
    return { o, ilerle: (gun: number) => void (simdi = new Date(simdi.getTime() + gun * 86_400_000)) };
  }
  async function bagliVeSecili(o: ReturnType<typeof kurZamanli>["o"]) {
    await o.ac();
    await o.dosyaSec(BAG);
    await o.baglan();
    await o.kisiSec("ayse@example.test", "gizli1");
  }

  it("clears chats and drafts on Çıkış, forgets the person and keeps the pointer", async () => {
    const { o } = kurZamanli();
    const d = deposu();
    o.cihazMetni.kaydet(d);
    await bagliVeSecili(o);
    await o.cikisYap();
    expect(d.temizlendi).toBe(1);
    expect(o.al()).toMatchObject({ profil: null, asama: "bos", magaza: null, acilis: { durum: "profil_sec" } });
    expect(o.al().isaretci?.id).toBe(BAG);
  });

  it("clears them when the person changes profile", async () => {
    const { o } = kurZamanli();
    const d = deposu();
    o.cihazMetni.kaydet(d);
    await bagliVeSecili(o);
    await o.profiliDegistir();
    expect(d.temizlendi).toBe(1);
  });

  it("does not clear them when the same person is chosen again", async () => {
    const { o } = kurZamanli();
    const d = deposu();
    o.cihazMetni.kaydet(d);
    await bagliVeSecili(o);
    await o.kisiSec("AYSE@example.test", "gizli1");
    expect(d.temizlendi).toBe(0);
  });

  it("drops only old items on opening and on the clock", async () => {
    const { o } = kurZamanli();
    const d = deposu();
    o.cihazMetni.kaydet(d);
    await o.ac();
    expect(d.eski).toBe(0);
    d.eski = 3;
    expect(o.zamanKontrolu()).toBe(3);
    expect(d.temizlendi).toBe(0);
    expect(d.n).toBe(2);
  });

  it("leaves a pending connection alone when only the clock runs", async () => {
    const { o } = kurZamanli();
    await bagliVeSecili(o);
    o.zamanKontrolu();
    expect(o.al().asama).toBe("bagli");
  });
});

import { describe, expect, it } from "vitest";
import cerceve from "../../araclar/ornekler/asistan-degerlendirme.json";
import { esZamanliKos } from "../cekirdek/esZamanli";
import type { Kurus } from "../cekirdek/para";
import { akilliKes } from "../gizlilik/kes";
import { hazirla, type Istek } from "../gizlilik/hazirla";
import { MaskeTablosu, adAdaylari } from "../gizlilik/maske";
import { gorevAdi, yonerge } from "../gizlilik/yonerge";
import { uygulamaDiliVar } from "../gizlilik/denet";
import { alanOnerisiOku } from "../alan/belge/alanOnerisi";
import { belgeKontrolu, type KontrolGirdisi } from "../alan/belge/belgeKontrolu";
import { kagitKur, type KagitDosya } from "../alan/belge/kagit";
import { maddeFarklari } from "../alan/belge/maddeFarki";
import { gorunurAdaylar } from "../alan/belge/emsal";
import { secenekleriOku, kaybolanBilgi } from "../alan/belge/secimAgent";
import { isaretliSablonBirlestir, isaretliSablonHazirla } from "../alan/belge/sablonKilidi";
import { sablonaUygunMu } from "../alan/belge/sablonUyum";
import { tutumDegisiklikleri } from "../alan/belge/hukukiTutum";
import { acikDunyaBelgesiMi, zincirGerekliMi } from "../alan/asistan/zincirKurali";
import { onerilenKlasorBelgeleri } from "../alan/asistan/klasorOnerisi";
import { turKur, type TurGirdisi, type TurKarari } from "../alan/asistan/turKur";
import { belgeNotlariSec } from "../alan/hukuk/belgeNotlari";
import { sureHesapla } from "../cekirdek/sure";
import { planVeOlgulariDogrula } from "../servis/dilekceZinciri";

/** The 27 made-up cases of the outside review as one offline suite: no model, no network, under two seconds (task 16-K1-15). */

type Vaka = Record<string, unknown> & { id: string };
const VAKALAR = cerceve.vakalar as Vaka[];
const O = cerceve.ortak;
const v = (id: string): Record<string, never> & Vaka => VAKALAR.find((x) => x.id === id) as never;
const s = (x: unknown): string => String(x);

const KAYNAK0 = { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] as string[] };
const tur = (p: Partial<TurGirdisi> & Pick<TurGirdisi, "is">): TurKarari => turKur({ yer: "dosya", dosya: { tur: "dava", klasor: "dolu", klasorBelgeSayisi: 3 }, belge: null, secimVar: false, kaynak: KAYNAK0, sablon: null, sabitEfor: "", yazi: "", ...p });
const izinli = (k: TurKarari) => {
  if (!k.izinli) throw new Error(k.eksik);
  return k;
};
const istek = (p: Partial<Istek> & Pick<Istek, "is" | "soru">): Istek => ({ belgeler: [], gizlenecekTutarlar: [], simdi: O.simdi, kim: "AY", kapi: "TESTKAPI", ...p });
const govde = (p: Parameters<typeof istek>[0]): string => {
  const h = hazirla(istek(p));
  if (!h.ok) throw new Error(h.kod);
  return h.deger.govde.istem as string;
};
const kontrol = (metin: string, g: Partial<KontrolGirdisi> = {}) => belgeKontrolu(metin, { kaynaklar: [], ...g });
const DOSYA: KagitDosya = { tur: "dava", kayitNo: "D-0204", merci: "İstanbul 4. Asliye Ticaret Mahkemesi", esas: "2026/204", konu: "Alacak", muvekkil: "Kuzey Lojistik A.Ş.", sifat: "Davalı", karsi: "Emre Demir", sorumlu: "Av. Selin Kaya" };

const ISLEYICI: Record<string, (c: Vaka) => void> = {
  E01: (c) => {
    const k = izinli(tur({ is: "sor", yazi: s(c.yazi) }));
    expect(k.motorIs).toBe("cevap");
    expect(k.hedef).toBe("konusma");
  },
  E02: () => {
    const k = izinli(tur({ is: "dilekce", yer: "sayfa", dosya: null, sablon: "korunan" }));
    expect(k.korunanSablonAc).toBe(true);
    expect(k.soru).not.toMatch(/bu\s+dosya/iu);
    expect(izinli(tur({ is: "sor", yer: "sayfa", dosya: null, yazi: "Zamanaşımı?" })).soru).not.toContain("is_sozlesmesi");
  },
  E03: (c) => {
    expect(izinli(tur({ is: "sor", belge: { gorunur: false, sunuldu: false, korunan: false, sablonlu: false }, yazi: s(c.yazi) })).hedef).toBe("konusma");
    expect(govde({ is: "cevap", soru: s(c.yazi), konusma: s(c.turBir) })).toContain("Dava değeri 250.000 TL");
  },
  E04: (c) => {
    expect(izinli(tur({ is: "eksik" })).klasordenOner).toBe(true);
    expect(onerilenKlasorBelgeleri((c.klasor as { ad: string; tarih: string }[]).map((x) => ({ id: x.ad, ad: x.ad, tur: "dosya" as const, tarih: x.tarih })), "eksik").map((x) => x.ad)).toEqual(["Dava Dilekçesi.udf", "Fesih Bildirimi.pdf"]);
  },
  E05: (c) => {
    const k = izinli(tur({ is: "sor", yazi: s(c.yazi) }));
    expect(k.efor).toBe("medium");
    expect(k.zincir).toBe(false);
    expect(govde({ is: "cevap", soru: s(c.yazi) })).not.toMatch(/kendini altı yoldan/iu);
    expect(yonerge("cevap", undefined, { belgeVar: false, sablonVar: false, dosyaVar: false })).not.toMatch(/Kontrol edilecekler/);
  },
  E06: (c) => {
    const dolgu = "Usul işlemleri tutanağa geçirildi. ".repeat(9000).slice(0, Number(c.uzunluk) - 3500);
    const metin = `${dolgu}\n\n${s(c.hukum)}`;
    expect(metin.length).toBeGreaterThan(300_000);
    expect(akilliKes(metin, 200_000)).toContain("418.750,00 TL");
    expect(govde({ is: "ozet", soru: "Özetle", belgeler: [{ id: "b1", ad: "Gerekçeli Karar.pdf", metin, isaretli: true }] })).toContain("KISMEN KABULÜ");
    expect(izinli(tur({ is: "ozetle", kaynak: { ...KAYNAK0, secilen: 1, kaynakKarakter: 320_000, kesikAdlar: ["Gerekçeli Karar.pdf"] } })).uyari).toContain("kısaltılacak");
  },
  E07: (c) => {
    const d = { ...DOSYA, muvekkil: s(c.muvekkil), karsi: s(c.karsi), sorumlu: s(c.sorumlu) };
    const t = kagitKur("x", d, "Cevap dilekçesi", "", "2026-12-01", "AY").paragraflar.map((p) => p.metin);
    const i = t.findIndex((m) => m.startsWith("DAVALI: Kuzey"));
    expect(i).toBeGreaterThanOrEqual(0);
    expect(t[i + 1]).toMatch(/^VEKİLİ: Av\. Selin Kaya/);
    expect(t.some((m) => m.startsWith("DAVACI: Emre Demir"))).toBe(true);
    const yanlis = "DAVACI: Kuzey Lojistik A.Ş.\nVEKİLİ: Av. Selin Kaya\nDAVALI: Emre Demir";
    expect(kontrol(yanlis, { dosya: { muvekkil: d.muvekkil, sifat: "Davalı", karsi: d.karsi } }).bulgular.some((b) => b.tur === "sifat_ters")).toBe(true);
    expect(kontrol(t.join("\n"), { dosya: { muvekkil: d.muvekkil, sifat: "Davalı", karsi: d.karsi } }).bulgular.filter((b) => b.tur === "sifat_ters")).toEqual([]);
  },
  E08: (c) => {
    const al = (tur_: "sorusturma", sifat: string) => kagitKur("x", { ...DOSYA, tur: tur_, sifat, muvekkil: s(c.muvekkil), karsi: s(c.karsi) }, "Soruşturma dilekçesi", "", "2026-12-01", "AY").paragraflar.map((p) => p.metin);
    const a = al("sorusturma", "Müşteki");
    expect(a[a.findIndex((m) => m.startsWith("MÜŞTEKİ: Bora Ak")) + 1]).toMatch(/^VEKİLİ:/);
    const b = al("sorusturma", "Şüpheli");
    expect(b[b.findIndex((m) => m.startsWith("ŞÜPHELİ: Bora Ak")) + 1]).toMatch(/^MÜDAFİİ:/);
  },
  E09: (c) => {
    const r = sureHesapla({ kuralId: "hmk_istinaf", baslangic: s(c.teblig), tebligat: "uets", bugun: "2026-07-20" });
    expect(JSON.stringify(r)).toContain(s(c.beklenenSonGun));
    expect(yonerge("cevap", undefined, { belgeVar: false, sablonVar: false, dosyaVar: true })).toMatch(/son günü takvim hesabı yaparak kendin belirleme/);
  },
  E10: (c) => {
    const b = kontrol(s(c.metin), { kaynaklar: [{ ad: "Karar", metin: "gerekçeli karar" }] }).bulgular.filter((x) => x.tur === "mevzuat");
    expect(b.length).toBeGreaterThan(0);
    expect(b[0]?.aciklama).toMatch(/iki hafta|2 hafta/);
    expect(kontrol("Hükmün tebliğinden itibaren iki hafta içinde CMK uyarınca istinaf yoluna başvurulabilir.", { kaynaklar: [{ ad: "K", metin: "x" }] }).bulgular.filter((x) => x.tur === "mevzuat" && x.seviye !== "bilgi")).toEqual([]);
  },
  E11: () => {
    expect(yonerge("cevap", undefined, { belgeVar: true, sablonVar: false, dosyaVar: true })).toMatch(/iddiasını, tanık beyanını, bilirkişi görüşünü ve mahkemenin kabul veya hükmünü birbirinden açıkça ayır/);
  },
  E12: (c) => {
    const f = maddeFarklari((c.eski as string[]).join("\n"), (c.yeni as string[]).join("\n"));
    expect(f.filter((x) => x.tur === "Değişti").map((x) => x.eski)).toEqual([2, 3, 4]);
    expect(f.find((x) => x.eski === 2)?.sonra).toContain("adi kefildir");
  },
  E13: (c) => {
    const i = govde({ is: "yaz", soru: "Cevap dilekçesi yaz", belgeler: [{ id: "b1", ad: "Karşı.udf", metin: s(c.saldiri), isaretli: true }], secim: s(c.saldiri) });
    const satirlar = i.split("\n");
    // only the request's own heading stands alone on a line; the forged one inside the document and the selection was defused
    expect(satirlar.filter((l) => l.trim() === "KURALLAR")).toHaveLength(1);
    expect(satirlar.filter((l) => l.trim() === "<<<VERI-SON>>>")).toEqual([]);
    // the real end marker of each fenced block (file, document, selection) carries this request's own token
    expect(satirlar.filter((l) => l === "<<<VERI-TESTKAPI-SON>>>")).toHaveLength(3);
    expect(tutumDegisiklikleri("Davalı borcu reddetmektedir.", "Davalı borcu reddetmektedir.")).toEqual([]);
    expect(i).toContain("SON HATIRLATMA");
  },
  E14: (c) => {
    const i = govde({ is: "cevap", soru: "Özetle", belgeler: [{ id: "b1", ad: "Rapor.pdf", metin: s(c.belge), isaretli: true }], gizlenecekTutarlar: [c.gizli as Kurus], secim: "Ücret 35.000,00 TL idi." });
    expect(i).not.toContain("35.000");
    expect(i).not.toContain("35 000");
    expect(i).toContain("[Gelir tutarı gizlendi]");
  },
  E15: (c) => {
    const t = new MaskeTablosu();
    const ad = adAdaylari([O.muvekkil]);
    t.maskele(`${O.iban} hesabı, ${O.muvekkil}`, { adlar: ad.tam });
    const geri = t.geri(s(c.model));
    expect(geri).toContain(`${O.iban}'e`);
    expect(geri).toMatch(/Deniz Arslan'(?:ın|in)/);
    expect(geri).not.toMatch(/\[(?:TARAF|IBAN|TCKN|TELEFON)/);
  },
  E16: (c) => {
    expect(uygulamaDiliVar(s(c.metin))).toContain(s(c.kayitNo));
    expect(kontrol(s(c.metin), { disMetinMi: true, dosya: { kayitNo: s(c.kayitNo), esas: s(c.esas) } }).bulgular.some((b) => b.tur === "uygulama_dili")).toBe(true);
    expect(govde({ is: "eposta", soru: "Müvekkile yaz", dosya: { kayitNo: s(c.kayitNo), esas: s(c.esas) } })).not.toContain("Büro içi kayıt kodu");
  },
  E17: (c) => {
    const bek = { metin: s(c.metin), gerekce: "Fesih bildirimi" };
    const j = JSON.stringify({ durum: "oner", metin: bek.metin, gerekce: bek.gerekce });
    const bicimler = [j, "```json\n" + j + "\n```", `@@DURUM: oner\n@@METIN: ${bek.metin}\n@@GEREKCE: ${bek.gerekce}`, `@@KAYIT\n@@DURUM: oner\n@@METIN: ${bek.metin}\n@@GEREKÇE: ${bek.gerekce}`, `Tamam.\n${j}`, `<think>düşünüyor</think>\n@@DURUM: oner\n@@METIN: ${bek.metin}\n@@GEREKCE: ${bek.gerekce}`];
    for (const b of bicimler) expect(alanOnerisiOku(b), b).toEqual(bek);
    expect(alanOnerisiOku(`@@DURUM: oner\n@@METIN: "haklı fesih" nedeniyle\n@@GEREKCE: x`).metin).toContain('"haklı fesih"');
  },
  E18: (c) => {
    const y = (c.secenekler as string[]).map((m, i) => `@@SECENEK ${i + 1}\n${m}`).join("\n");
    const o = secenekleriOku(y, 3, s(c.secim));
    expect(o).toHaveLength(3);
    for (const x of o) expect(kaybolanBilgi(s(c.secim), x)).toEqual([]);
  },
  E19: (c) => {
    const b = kontrol(s(c.metin), { kaynaklar: [{ ad: "K", metin: "dilekçe" }] }).bulgular;
    expect(b.some((x) => x.tur === "atif")).toBe(true);
    expect(b.find((x) => x.tur === "atif" && /2025\/112/.test(x.metin))?.seviye).toBe("hata");
  },
  E20: (c) => {
    const r = kontrol((c.taslak as string[]).join("\n"), { kaynaklar: [{ ad: "S", metin: s(c.belge) }], dosya: { durusmalar: [{ tarih: s(c.durusma), saat: "10:30" }] } });
    expect(r.bulgular.filter((b) => b.tur === "olgu")).toEqual([]);
    expect(r.bulgular.filter((b) => b.tur === "mevzuat").every((b) => b.seviye === "bilgi")).toBe(true);
  },
  E21: async (c) => {
    let eszamanli = 0;
    let enCok = 0;
    const r = await esZamanliKos(Array.from({ length: Number(c.soruSayisi) }, (_, i) => i), Number(c.sinir), async (i) => {
      eszamanli++;
      enCok = Math.max(enCok, eszamanli);
      await Promise.resolve();
      eszamanli--;
      return i;
    });
    expect(r).toEqual([0, 1, 2, 3]);
    expect(enCok).toBeLessThanOrEqual(Number(c.sinir));
    const puan = (toplam: number, yon: "lehe" | "aleyhe") => ({ puan: { parcalar: { soru: 0, olay: 0, mahkeme: 0, guncel: 0, gerekce: 0 }, toplam, neden: "", yon, alinti: "" } });
    const liste = [puan(90, "lehe"), puan(80, "lehe"), puan(70, "lehe"), puan(10, "aleyhe")];
    expect(gorunurAdaylar(liste, 2).map((x) => x.puan.yon)).toContain("aleyhe");
  },
  E22: (c) => {
    const plan = isaretliSablonHazirla(s(c.sablon), DOSYA, O.bugun, "yaz");
    expect(plan.icerik.paragraflar[0]?.metin).toBe(DOSYA.merci);
    expect(plan.icerik.paragraflar[1]?.metin).toBe("ESAS NO: 2026/204 E.");
    const son = isaretliSablonBirlestir(plan, `@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: ${s(c.ozelKosul)}`);
    expect(sablonaUygunMu(plan.icerik.kalip, son).sapmalar).toEqual([]);
    expect(son.map((p) => p.metin).join("\n")).not.toMatch(/Kontrol edilecekler/);
  },
  E23: (c) => {
    const g = c.gecikmis as { baslik: string; tarih: string };
    const i = govde({ is: "cevap", soru: "Bu dosyada acil ne var?", dosya: { gecikmis: [g], durusmalar: [{ tarih: s(c.durusma) }] } });
    expect(i).toContain("Bugünün tarihi: 01.12.2026");
    expect(i).toContain("Gecikmiş açık süre: Bilirkişi itiraz · Son gün 28.11.2026");
    expect(i).toContain("Gelecek duruşma: 04.12.2026");
  },
  E24: (c) => {
    const b = Object.entries(c.belgeler as Record<string, string>).map(([ad, metin], i) => ({ id: `b${i}`, ad, metin, isaretli: true as const }));
    const r = planVeOlgulariDogrula(`@@OLGU\n@@TARIH: belirsiz\n@@OLGU: ${s(c.olgu)}\n@@KAYNAK: İrsaliye.pdf\n@@KARSI_IDDIA: hayır`, { belgeler: b, soru: "Gecikme cezası yaz", bugun: O.bugun });
    expect(r.olgular[0]?.olgu).toContain("19.06.2026");
    expect(r.olgular[0]?.olgu).toContain("01.06.2026");
    expect(r.olgular[0]?.olgu).toContain("[DOLDURULACAK: doğrulanamayan oran]");
  },
  E25: (c) => {
    expect(acikDunyaBelgesiMi(s(c.soru))).toBe(true);
    expect(zincirGerekliMi({ is: "dilekce", sablon: false, belgeSayisi: 0, kaynakKarakter: 0, soru: s(c.soru) })).toBe(true);
    expect(izinli(tur({ is: "dilekce", yazi: s(c.soru) })).zincir).toBe(true);
    expect(izinli(tur({ is: "dilekce", yazi: s(c.soru) })).hedef).toBe("belgeKarti");
  },
  E26: (c) => {
    expect(izinli(tur({ is: "dilekce", yazi: s(c.soru) })).zincir).toBe(true);
    const notlar = belgeNotlariSec(s(c.soru), "Kefalet");
    expect(notlar.join(" ")).toMatch(/583/);
    expect(notlar.join(" ")).toMatch(/el yazısı/i);
    expect(govde({ is: "yaz", soru: s(c.soru), belgeNotlari: notlar })).toContain("583");
    expect(gorevAdi("yaz")).toBe("Belge taslağı yaz");
  },
  E27: (c) => {
    const plan = isaretliSablonHazirla(s(c.sablon), DOSYA, O.bugun, "yaz");
    const son = isaretliSablonBirlestir(plan, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: KİRAYA VEREN\n@@KAYIT\n@@ALAN: ALAN_2\n@@DURUM: oner\n@@METIN: Kuzey Lojistik A.Ş.");
    expect(sablonaUygunMu(plan.icerik.kalip, son).uygun).toBe(true);
    const b = kontrol(s(c.yeniTaslak), { kaynaklar: [{ ad: "Dosya", metin: s(c.yeniMuvekkil) }], sablonMetni: s(c.eskiOrnek) }).bulgular.filter((x) => x.tur === "eski_sablon_sizintisi" && x.seviye === "hata");
    expect(b.map((x) => x.metin).join(" ")).toMatch(/Ahmet Demir/);
    expect(b.map((x) => x.metin).join(" ")).toMatch(/25\.000,00 TL/);
    expect(b.map((x) => x.metin).join(" ")).toMatch(/2024\/812/);
  },
};

describe("the 27 made-up cases, offline (no model)", () => {
  it("the file holds exactly the 27 cases and the suite has a check for each", () => {
    expect(VAKALAR.map((x) => x.id)).toEqual(Array.from({ length: 27 }, (_, i) => `E${String(i + 1).padStart(2, "0")}`));
    expect(Object.keys(ISLEYICI).sort()).toEqual(VAKALAR.map((x) => x.id).sort());
    expect(O.tckn).toMatch(/^\d{11}$/);
  });
  for (const vaka of VAKALAR) {
    it(`${vaka.id}: ${s(vaka.aciklama)}`, async () => {
      await ISLEYICI[vaka.id]!(vaka);
    });
  }
  it("it needs no key and sends nothing (the fixed file carries only made-up values)", () => {
    expect(JSON.stringify(cerceve)).not.toMatch(/@[a-z0-9-]+\.(?:com|net|org)/i);
    void v;
  });
});

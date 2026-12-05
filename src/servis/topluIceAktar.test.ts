import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resmiTablo } from "../alan/hukuk/tablolar";
import { denetimKaydi } from "../oturum/denetim";
import { depoKur } from "../oturum/komutlar";
import { kur } from "../oturum/sahteKur";
import { ofisOnayOku } from "./ofisOnay";
import { onizle as onizleSaatli, uygula, uygulanabilirMi } from "./topluIceAktar";

/** The day the figures were read; the clock is injected, so these tests do not change with the calendar. */
const BUGUN = new Date("2026-11-26T10:00:00Z");
const onizle = (metin: string, m: Parameters<typeof onizleSaatli>[1], simdi: Date = BUGUN) => onizleSaatli(metin, m, simdi);

const R = (o: Record<string, unknown>) => ({ gecerliBas: "2026-01-01", kaynak: "https://example.test/rg", okunma: "2026-11-20", guven: "yüksek", ...o });
const dosya = (rakamlar: unknown[], onaylar: unknown[] = []): string => JSON.stringify({ rakamlar, onaylar });
const AAUT = R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "20.000,00" });
const KIDEM = R({ tablo: "kidem-tavani", alan: "Kıdem tazminatı tavanı", deger: "64.948,77", gecerliBas: "2026-07-01", gecerliSon: "2026-12-31" });

async function acik() {
  const k = await kur();
  const m = () => k.o.al().magaza as never;
  const tablo = (ad: string) => resmiTablo((depoKur(m()) as never as { deger: never }).deger, ad);
  return { ...k, m, tablo };
}
const hatalar = (metin: string, m: never): string[] => onizle(metin, m).satirlar.flatMap((s) => (s.durum === "Hata" ? s.neden : []));

describe("Toplu içe aktar: kontrol (hiçbir şey yazılmaz)", () => {
  it("refuses a file that is not JSON, empty, has unknown keys or the wrong shape", async () => {
    const t = await acik();
    expect(onizle("", t.m()).genelHata).toMatch(/boş/);
    expect(onizle("{x", t.m()).genelHata).toMatch(/JSON/);
    expect(onizle("[]", t.m()).genelHata).toMatch(/nesne/);
    expect(onizle('{"rakamlar":[],"onaylar":[],"x":1}', t.m()).genelHata).toMatch(/bilinmeyen anahtar/);
    expect(onizle('{"rakamlar":{}}', t.m()).genelHata).toMatch(/liste/);
    expect(onizle(dosya([]), t.m()).genelHata).toMatch(/ne rakam ne onay/);
    expect(onizle(dosya([AAUT]), null).genelHata).toMatch(/bağlantı/);
  });

  it("lists every kind of wrong line and applies nothing", async () => {
    const t = await acik();
    const kotu: [Record<string, unknown>, RegExp][] = [
      [R({ tablo: "yok-tablo", alan: "x", deger: "1" }), /bilinmeyen tablo/],
      [R({ tablo: "aaut", alan: "Olmayan alan", deger: "1" }), /bu tabloda yok/],
      [R({ tablo: "aaut", deger: "1" }), /alan yazılmamış/],
      [R({ tablo: "adli-tatil", alan: "x", deger: "1" }), /salt okunur/],
      [R({ tablo: "yasal-faiz", alan: "x", deger: "24" }), /tarihli tabloda alan olmaz/],
      [R({ tablo: "aaut", alan: "Nispi oran", deger: "binde 9" }), /oran okunamadı/],
      [R({ tablo: "aaut", alan: "Nispi oran", deger: "150" }), /yüzde 100/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "abc" }), /tutar okunamadı/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "0" }), /tutar okunamadı/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "20.000,00", birim: "yüzde" }), /birim uyuşmuyor/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "20.000,00", birim: "elma" }), /birim okunamadı/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", gecerliBas: "31.02.2026" }), /gecerliBas/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", gecerliBas: undefined }), /gecerliBas/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", gecerliSon: "2025-01-01" }), /sonu başlangıçtan önce/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", okunma: "2999-01-01" }), /gelecekte/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", kaynak: "rg" }), /internet adresi/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", guven: "düşük" }), /düşük güvenli/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", guven: "belki" }), /güven/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", fazla: 1 }), /bilinmeyen anahtar/],
      [R({ tablo: "aaut", alan: "Maktu asgari ücret" }), /değer \(deger\) yok/],
      [R({ tablo: "yasal-faiz", deger: "24", gecerliBas: "2026-13-01" }), /gecerliBas/],
    ];
    for (const [satir, beklenen] of kotu) expect(hatalar(dosya([satir]), t.m()).join(" | "), JSON.stringify(satir)).toMatch(beklenen);
    const o = onizle(dosya([AAUT, R({ tablo: "yok", deger: "1" })]), t.m());
    expect(o.sayac).toEqual({ yeni: 1, degisecek: 0, ayni: 0, hata: 1 });
    expect(uygulanabilirMi(o)).toBe(false);
    const y = await uygula(t.o, o, "AY", new Date());
    expect(y.rakam + y.onay).toBe(0);
    expect(t.tablo("aaut")?.satirlar).toEqual([]);
  });

  it("a single-value figure outside its validity is refused: it would replace the figure in force today", async () => {
    const t = await acik();
    const neden = (satir: unknown, simdi: string): string => onizle(dosya([satir]), t.m(), new Date(simdi)).satirlar[0]?.neden.join(" | ") ?? "";
    const AAUT_SURELI = R({ ...AAUT, gecerliSon: "2026-12-31" });
    expect(neden(AAUT_SURELI, "2026-12-31T12:00:00Z")).toBe("");
    expect(neden(AAUT_SURELI, "2027-01-02T12:00:00Z")).toMatch(/süresi 31\.12\.2026 günü bitmiş/);
    expect(neden(R({ ...AAUT, gecerliBas: "2027-01-01" }), "2026-12-30T12:00:00Z")).toMatch(/01\.01\.2027 gününde yürürlüğe girecek/);
    // the severance ceiling is a dated table (2.14): its past and coming periods are rows, and a period needs its end
    expect(neden(KIDEM, "2027-01-02T12:00:00Z")).toBe("");
    expect(neden(R({ ...KIDEM, gecerliBas: "2027-01-01", gecerliSon: "2027-06-30" }), "2026-12-30T12:00:00Z")).toBe("");
    expect(neden(R({ ...KIDEM, gecerliSon: undefined }), "2026-12-30T12:00:00Z")).toMatch(/geçerlilik sonu/);
    // a dated table keeps its past periods: they are history, not today's figure
    expect(neden(R({ tablo: "yasal-faiz", deger: "9", gecerliBas: "2020-01-01", gecerliSon: "2024-05-31" }), "2027-01-02T12:00:00Z")).toBe("");
  });

  it("today is the Istanbul day of the injected clock", async () => {
    const t = await acik();
    const satir = R({ tablo: "aaut", alan: "Maktu asgari ücret", deger: "1", okunma: "2026-11-26" });
    // 25.11 22:30 UTC is already 26.11 in Istanbul
    expect(onizle(dosya([satir]), t.m(), new Date("2026-11-25T22:30:00Z")).sayac.hata).toBe(0);
    expect(onizle(dosya([satir]), t.m(), new Date("2026-11-25T20:30:00Z")).sayac.hata).toBe(1);
  });

  it("a row twice in one file is an error", async () => {
    const t = await acik();
    expect(hatalar(dosya([AAUT, AAUT]), t.m()).join()).toMatch(/iki kez/);
  });

  it("the preview names new, changed and unchanged lines (old → new)", async () => {
    const t = await acik();
    await t.o.komut("resmiTabloSatirEkle", { komutId: "a1", tablo: "aaut", a: "Maktu asgari ücret", b: "18.000,00" });
    await t.o.komut("resmiTabloSatirEkle", { komutId: "a2", tablo: "aaut", a: "Nispi oran", b: "6,5" });
    const o = onizle(dosya([AAUT, R({ tablo: "aaut", alan: "Nispi oran", deger: 6.5 }), R({ tablo: "yasal-faiz", deger: "24", gecerliBas: "01.01.2026" })]), t.m());
    expect(o.satirlar.map((s) => s.durum)).toEqual(["Değişecek", "Aynı", "Yeni"]);
    expect(o.satirlar[0]).toMatchObject({ eski: "18.000,00", yeni: "20.000,00" });
    expect(o.sayac).toEqual({ yeni: 1, degisecek: 1, ayni: 1, hata: 0 });
  });
});

describe("Toplu içe aktar: uygulama", () => {
  it("writes through the Resmî tablolar commands with the source in the history, one audit line, and a second run changes nothing", async () => {
    const t = await acik();
    const metin = dosya([AAUT, R({ tablo: "yasal-faiz", deger: "24", gecerliBas: "01.01.2026" }), R({ tablo: "aaut", alan: "Nispi oran", deger: "0,948" })]);
    const y = await uygula(t.o, onizle(metin, t.m()), "AY", new Date("2026-11-26T10:00:00Z"));
    expect(y).toMatchObject({ rakam: 3, onay: 0, denetimYazildi: true });
    expect(y.hata).toBeUndefined();
    expect(t.tablo("aaut")?.satirlar).toEqual([{ a: "Maktu asgari ücret", b: 2_000_000 }, { a: "Nispi oran", b: 948 }]);
    expect(t.tablo("yasal-faiz")?.satirlar).toEqual([{ a: "2026-01-01", b: 24_000 }]);
    expect(t.tablo("aaut")?.gecmis[0]?.ne).toMatch(/kaynak https:\/\/example\.test\/rg · geçerli 01\.01\.2026 · okunma 20\.11\.2026 · güven yüksek · onaylayan/);
    expect(denetimKaydi(t.m()).filter((s) => s.ne === "Toplu içe aktarıldı · 3 rakam · 0 onay")).toHaveLength(1);
    const ikinci = onizle(metin, t.m());
    expect(ikinci.sayac).toEqual({ yeni: 0, degisecek: 0, ayni: 3, hata: 0 });
    expect(uygulanabilirMi(ikinci)).toBe(false);
    const k0 = denetimKaydi(t.m()).length;
    const y2 = await uygula(t.o, ikinci, "AY", new Date());
    expect(y2.rakam + y2.onay).toBe(0);
    expect(denetimKaydi(t.m()).length).toBe(k0);
  });

  it("a changed figure goes through the correction command (old → new in the history)", async () => {
    const t = await acik();
    await t.o.komut("resmiTabloSatirEkle", { komutId: "a1", tablo: "aaut", a: "Maktu asgari ücret", b: "18.000,00" });
    const y = await uygula(t.o, onizle(dosya([AAUT]), t.m()), "AY", new Date());
    expect(y.rakam).toBe(1);
    expect(t.tablo("aaut")?.satirlar).toEqual([{ a: "Maktu asgari ücret", b: 2_000_000 }]);
    expect(t.tablo("aaut")?.gecmis[0]?.ne).toMatch(/Düzeltildi: Maktu asgari ücret · 18\.000,00 → Maktu asgari ücret · 20\.000,00/);
  });

  it("an approval carries the verifier's note and a history line; an already approved one is left alone", async () => {
    const t = await acik();
    const o1 = dosya([], [{ id: "ihbar", not: "İş K. m.17 kuralı kontrol edildi; el hesabı eşleşti" }]);
    const y = await uygula(t.o, onizle(o1, t.m()), "AY", new Date("2026-11-26T10:00:00Z"), "Deniz Aydın");
    expect(y).toMatchObject({ rakam: 0, onay: 1, denetimYazildi: true });
    const { harita, gecmis } = ofisOnayOku(t.m());
    expect(harita.ihbar?.kim).toBe("AY");
    expect(harita.ihbar?.not).toBe("Doğrulayan: Deniz Aydın (toplu içe aktarma, 26.11.2026) · İş K. m.17 kuralı kontrol edildi; el hesabı eşleşti");
    expect(gecmis[0]).toMatchObject({ id: "ihbar", ne: "onay", kim: "AY" });
    expect(gecmis[0]?.not).toMatch(/^Doğrulayan: Deniz Aydın/);
    expect(denetimKaydi(t.m()).some((s) => s.ne === "Toplu içe aktarıldı · 0 rakam · 1 onay")).toBe(true);
    const ikinci = onizle(o1, t.m());
    expect(ikinci.sayac).toEqual({ yeni: 0, degisecek: 0, ayni: 1, hata: 0 });
    expect(uygulanabilirMi(ikinci)).toBe(false);
  });

  it("refuses an approval whose calculator still needs a figure, unless it is entered or comes in the same file", async () => {
    const t = await acik();
    const onay = { id: "kidem", not: "tavan genelgeyle eşleşti; el hesabı eşleşti" };
    const yalniz = onizle(dosya([], [onay]), t.m());
    expect(yalniz.sayac.hata).toBe(1);
    expect(yalniz.satirlar[0]?.neden.join()).toMatch(/onaylanamaz: .*rakamını bekliyor/);
    expect(uygulanabilirMi(yalniz)).toBe(false);
    const ikisi = onizle(dosya([KIDEM], [onay]), t.m());
    expect(ikisi.sayac).toMatchObject({ yeni: 2, hata: 0 });
    const kotuRakam = onizle(dosya([R({ ...KIDEM, guven: "düşük" })], [onay]), t.m());
    expect(kotuRakam.satirlar.map((s) => s.durum)).toEqual(["Hata", "Hata"]);
    const y = await uygula(t.o, ikisi, "AY", new Date());
    expect(y).toMatchObject({ rakam: 1, onay: 1 });
    const t2 = await acik();
    await t2.o.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "64.948,77" });
    expect(onizle(dosya([], [onay]), t2.m()).sayac).toMatchObject({ yeni: 1, hata: 0 });
  });

  it("the severance ceiling is stored by period: an undated or an overlapping row is refused, a second period is added", async () => {
    const t = await acik();
    const ekle = (a: string) => t.o.komut("resmiTabloSatirEkle", { komutId: `k-${a}`, tablo: "kidem-tavani", a, b: "70.000,00" });
    expect((await ekle("Kıdem tazminatı tavanı")).yanit).toMatchObject({ durum: "reddedildi" });
    expect((await ekle("2026-07-01 – 2026-12-31")).yanit.durum).not.toBe("reddedildi");
    expect((await ekle("2026-12-01 – 2027-06-30")).yanit).toMatchObject({ durum: "reddedildi", kod: "satir_var" });
    expect((await ekle("2027-01-01 – 2027-06-30")).yanit.durum).not.toBe("reddedildi");
    expect(t.tablo("kidem-tavani")?.satirlar.map((x) => x.a)).toEqual(["2026-07-01 – 2026-12-31", "2027-01-01 – 2027-06-30"]);
  });

  it("checks the approvals: unknown calculator, missing or long or multi-line note, a calculator twice", async () => {
    const t = await acik();
    const h = (onaylar: unknown[]) => hatalar(dosya([], onaylar), t.m()).join(" | ");
    expect(h([{ id: "yok", not: "x" }])).toMatch(/bilinmeyen hesap/);
    expect(h([{ id: "ihbar" }])).toMatch(/not yazılmamış/);
    expect(h([{ id: "ihbar", not: "a\nb" }])).toMatch(/tek satır/);
    expect(h([{ id: "ihbar", not: "x".repeat(301) }])).toMatch(/karakterden uzun/);
    expect(h([{ id: "ihbar", not: "x" }, { id: "ihbar", not: "y" }])).toMatch(/iki kez/);
    expect(h([{ id: "ihbar", not: "x", fazla: 1 }])).toMatch(/bilinmeyen anahtar/);
    expect(h(["düz yazı"])).toMatch(/nesne/);
  });

  it("many approvals are written in parts and all stay", async () => {
    const t = await acik();
    const idler = ["ihbar", "fazlamesai", "haftatatili", "ubgt", "sure:hmk", "sure:iik", "sure:iyuk", "sure:cmk", "sure:diger", "sure:tatil"];
    const y = await uygula(t.o, onizle(dosya([], idler.map((id) => ({ id, not: "kural kontrol edildi; el hesabı eşleşti" }))), t.m()), "AY", new Date());
    expect(y.onay).toBe(idler.length);
    expect(Object.keys(ofisOnayOku(t.m()).harita).sort()).toEqual([...idler].sort());
    expect(ofisOnayOku(t.m()).gecmis).toHaveLength(idler.length);
  });
});

describe("Toplu içe aktar: docs/hesap-onay veri dosyaları", () => {
  const oku = (ad: string): string => readFileSync(`docs/hesap-onay/${ad}`, "utf8");
  it("rakamlar.json has no error line; applying it, then onaylar.json, writes everything and a second run changes nothing", async () => {
    const t = await acik();
    const rakam = onizle(oku("rakamlar.json"), t.m());
    expect(rakam.genelHata).toBeUndefined();
    expect(rakam.satirlar.filter((s) => s.durum === "Hata").map((s) => `${s.ad}: ${s.neden.join(" ")}`)).toEqual([]);
    const toplamRakam = rakam.sayac.yeni;
    expect(toplamRakam).toBe(JSON.parse(oku("rakamlar.json")).rakamlar.length);
    // approvals need their figures: refused on an empty office, accepted after the figures are in
    const bos = onizle(oku("onaylar.json"), t.m());
    expect(bos.satirlar.some((s) => s.durum === "Hata" && /rakamını bekliyor/.test(s.neden.join()))).toBe(true);
    expect((await uygula(t.o, rakam, "AY", new Date())).rakam).toBe(toplamRakam);
    const onay = onizle(oku("onaylar.json"), t.m());
    expect(onay.satirlar.filter((s) => s.durum === "Hata").map((s) => `${s.ad}: ${s.neden.join(" ")}`)).toEqual([]);
    const idler = JSON.parse(oku("onaylar.json")).onaylar.map((x: { id: string }) => x.id);
    expect(onay.sayac.yeni).toBe(idler.length);
    expect((await uygula(t.o, onay, "AY", new Date())).onay).toBe(idler.length);
    expect(Object.keys(ofisOnayOku(t.m()).harita).sort()).toEqual([...idler].sort());
    expect(onizle(oku("rakamlar.json"), t.m()).sayac).toMatchObject({ yeni: 0, degisecek: 0, hata: 0 });
    expect(onizle(oku("onaylar.json"), t.m()).sayac).toMatchObject({ yeni: 0, hata: 0 });
  });

  it("the calculators decided by the facts (owner, 26.11.2026) are approved with a decision note; the lawyer may change it later", () => {
    const o: { id: string; not: string }[] = JSON.parse(oku("onaylar.json")).onaylar;
    for (const karar of ["ihbar", "destek", "surekliisgoremezlik", "sigortalimiti", "tahliye", "davazamanasimi", "cezazamanasimi", "infaztarihleri", "erteleme", "ubgt", "kotuniyet", "tekerrur", "harc"]) {
      const x = o.find((y) => y.id === karar);
      expect(x, karar).toBeDefined();
      expect(x?.not, karar).toMatch(/^karar: .*avukat sonradan değiştirebilir/);
    }
    const hamlar: string[] = JSON.parse(oku("rakamlar.json")).rakamlar.map((r: { tablo: string; alan?: string }) => `${r.tablo}:${r.alan ?? ""}`);
    expect(hamlar.some((h) => /Kaza başına sakatlanma ve ölüm/.test(h))).toBe(false);
  });
});

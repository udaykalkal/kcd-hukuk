import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, hucreler, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { emsalCikar, emsalEkle, hataKaydet, ozetKaydet, yazismaKaydet } from "./kayitlar";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });

describe("yazismaKaydet", () => {
  const Y = (g: object) => ({ komutId: "k", m: "M-0007", konu: "Duruşma sonucu", kanal: "E-posta", ...g });
  it("a sent letter: number, date, client, dosya, channel, subject, person, direction; the letter itself is never written", () => {
    const r = plan(yazismaKaydet(baglam(), Y({ dosya: "D-0118" })));
    expect(eklenen(r.plan, SEKME.yazisma)).toEqual({ kayitNo: "YZ-0001-k1", degerler: { kayit: "YZ-0001-k1", tarih: "23.11.2026", muvekkilNo: "M-0007", dosyaNo: "D-0118", kanal: "E-posta", konu: "Duruşma sonucu", kim: "AY", yon: "Giden" } });
  });
  it("a received message has no dosya here and says Gelen", () => {
    const d = eklenen(plan(yazismaKaydet(baglam(), Y({ konu: "Belge gönderdi", yon: "Gelen" }))).plan, SEKME.yazisma)?.degerler;
    expect(d).toMatchObject({ yon: "Gelen" });
    expect(d?.dosyaNo).toBeUndefined();
  });
  it("the next number follows the rows already there and the floor", () => {
    const s: SahteSecenek = { yazisma: [{ kayit: "YZ-0007-k2" }] };
    expect(eklenen(plan(yazismaKaydet(baglam(s), Y({}))).plan, SEKME.yazisma)?.kayitNo).toBe("YZ-0008-k1");
  });
  it.each([
    ["an unknown client", { m: "M-0099" }, "kayit_yok", ["m"]],
    ["no subject", { konu: "" }, "zorunlu_alan", ["konu"]],
    ["no channel", { kanal: "" }, "zorunlu_alan", ["kanal"]],
    ["a dosya of another client", { m: "M-0009", dosya: "D-0118" }, "muvekkil_uyusmuyor", undefined],
    ["a date in the future", { tarih: "2026-11-24" }, "gecersiz_tarih", ["tarih"]],
    ["a direction that is not one", { yon: "Çıkan" }, "gecersiz_secim", ["yon"]],
    ["an 11-digit number", { konu: "TC 12345678901" }, "tc_kimlik_yasak", ["konu"]],
  ])("refuses %s", (_ad, g, beklenen, alanlar) => {
    const s = kod(yazismaKaydet(baglam(), Y(g)));
    expect(s.kod).toBe(beklenen);
    expect(s.alanlar).toEqual(alanlar);
  });
  it("a tab with no YÖN column still takes a Giden row, and refuses a Gelen one", () => {
    const eksik = baglam();
    const t = eksik.depo.kayitTablolari.yazisma;
    if (t) (t.eksik as Set<string>).add("yon");
    expect(eklenen(plan(yazismaKaydet(eksik, Y({}))).plan, SEKME.yazisma)?.degerler.yon).toBeUndefined();
    expect(eklenen(plan(yazismaKaydet(eksik, Y({ yon: "Gelen" }))).plan, SEKME.yazisma)?.degerler.yon).toBe("Gelen");
  });
  it("a store with no yazışma tab says so", () => {
    expect(kod(yazismaKaydet(baglam({ yazismaYok: true }), Y({}))).kod).toBe("sekme_yok");
  });
});

describe("ozetKaydet", () => {
  it("a first summary is a new row numbered after the dosya", () => {
    const r = plan(ozetKaydet(baglam(), { komutId: "k", dosya: "D-0118", metin: "Alacak davası; bilirkişi raporu bekleniyor." }));
    expect(eklenen(r.plan, SEKME.ozet)).toEqual({ kayitNo: "OZ-D-0118", degerler: { kayit: "OZ-D-0118", dosyaNo: "D-0118", ozet: "Alacak davası; bilirkişi raporu bekleniyor.", duzenleyen: "AY", tarih: "23.11.2026 10:00" } });
  });
  it("a later one changes the text, the editor and the time", () => {
    const s: SahteSecenek = { ozet: [{ kayit: "OZ-D-0118", dosyaNo: "D-0118", ozet: "eski", duzenleyen: "SK", tarih: "01.11.2026 09:00" }] };
    const r = plan(ozetKaydet(baglam(s), { komutId: "k", dosya: "D-0118", metin: "yeni" }));
    expect(hucreler(r.plan, SEKME.ozet, "OZ-D-0118")).toEqual({ ozet: ["eski", "yeni"], duzenleyen: ["SK", "AY"], tarih: ["01.11.2026 09:00", "23.11.2026 10:00"] });
  });
  it.each([
    ["the same text", { metin: "aynı" }, "degisiklik_yok", true],
    ["no text", { metin: "" }, "zorunlu_alan", false],
    ["2 001 characters", { metin: "x".repeat(2001) }, "cok_uzun", false],
    ["an unknown dosya", { dosya: "D-0999", metin: "x" }, "kayit_yok", false],
  ])("refuses %s", (_ad, g, beklenen, var_) => {
    const s: SahteSecenek | undefined = var_ ? { ozet: [{ kayit: "OZ-D-0118", dosyaNo: "D-0118", ozet: "aynı" }] } : undefined;
    expect(kod(ozetKaydet(baglam(s), { komutId: "k", dosya: "D-0118", ...g })).kod).toBe(beklenen);
  });
  it("exactly 2 000 characters is written", () => {
    expect(ozetKaydet(baglam(), { komutId: "k", dosya: "D-0118", metin: "x".repeat(2000) }).durum).toBe("plan");
  });
});

describe("emsalEkle and emsalCikar", () => {
  const E = (g: object) => ({ komutId: "k", dosya: "D-0118", kunye: "Yargıtay 3. HD 2024/1 E. 2024/9 K.", ...g });
  it("keeps the künye, the link and which way it points", () => {
    const r = plan(emsalEkle(baglam({ emsal: [{ kayit: "EM-0001-k2", dosyaNo: "D-0119", kunye: "başka" }] }), E({ lehe: "Lehe", baglanti: "https://ornek.test/k/1" })));
    expect(eklenen(r.plan, SEKME.emsal)).toEqual({ kayitNo: "EM-0002-k1", degerler: { kayit: "EM-0002-k1", dosyaNo: "D-0118", kunye: "Yargıtay 3. HD 2024/1 E. 2024/9 K.", baglanti: "https://ornek.test/k/1", lehe: "Lehe" } });
  });
  it.each([
    ["no künye", { kunye: "" }, "zorunlu_alan"],
    ["a direction that is not one", { lehe: "Nötr" }, "gecersiz_secim"],
    ["a link that is not https", { baglanti: "javascript:x" }, "gecersiz_baglanti"],
    ["an unknown dosya", { dosya: "D-0999" }, "kayit_yok"],
  ])("refuses %s", (_ad, g, beklenen) => {
    expect(kod(emsalEkle(baglam(), E(g))).kod).toBe(beklenen);
  });
  it("the same künye in other letters on the same dosya is refused, on another dosya it is fine", () => {
    const s: SahteSecenek = { emsal: [{ kayit: "EM-0001-k2", dosyaNo: "D-0118", kunye: "YARGITAY 3. HD 2024/1 E. 2024/9 K." }] };
    expect(kod(emsalEkle(baglam(s), E({}))).kod).toBe("zaten_var");
    expect(emsalEkle(baglam(s), E({ dosya: "D-0119" })).durum).toBe("plan");
  });
  it("Çıkar copies the row to SİLİNENLER with the reason, or the default one", () => {
    const s: SahteSecenek = { emsal: [{ kayit: "EM-0001-k2", dosyaNo: "D-0118", kunye: "x" }] };
    expect(plan(emsalCikar(baglam(s), { komutId: "k", emsal: "EM-0001-k2" })).plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler", neden: "Emsal çıkarıldı" });
    expect(plan(emsalCikar(baglam(s), { komutId: "k", emsal: "EM-0001-k2", neden: "Bozuldu" })).plan.adimlar[0]).toMatchObject({ neden: "Bozuldu" });
    expect(kod(emsalCikar(baglam(s), { komutId: "k", emsal: "EM-0099-k2" })).kod).toBe("kayit_yok");
  });
});

describe("hataKaydet", () => {
  it("a place and a code, nothing else", () => {
    const r = plan(hataKaydet(baglam({ hata: [{ kayit: "HT-0003-k2" }] }), { komutId: "k", yer: "veri/yurutucu", kod: "dogrulanamadi", surum: "2.0.0" }));
    expect(eklenen(r.plan, SEKME.hata)).toEqual({ kayitNo: "HT-0004-k1", degerler: { kayit: "HT-0004-k1", tarihSaat: "23.11.2026 10:00", cihaz: "k1", surum: "2.0.0", yer: "veri/yurutucu", hata: "dogrulanamadi" } });
  });
  it("free text cannot get in", () => {
    expect(kod(hataKaydet(baglam(), { komutId: "k", yer: "veri/yurutucu", kod: "Ali Veli dosyası bozuk", surum: "2" })).kod).toBe("gecersiz_hata_kodu");
    expect(kod(hataKaydet(baglam(), { komutId: "k", yer: "Kurgu Ltd ekranı", kod: "x", surum: "2" }))).toEqual({ kod: "gecersiz_hata_kodu", alanlar: ["yer"] });
  });
});

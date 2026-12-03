import { describe, expect, it } from "vitest";
import { SABIT } from "../alan/dosya/sahteDepo";
import type { SahteSheets } from "../google/sheets.sahte";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte } from "../google/sheets.sahte";
import { takvimSahte } from "../google/takvim.sahte";
import { MAGAZALI, depoKur, olayAdi } from "./komutlar";
import { oturumKur, type Oturum } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";
import { fark, kur, type Izgara } from "./sahteKur";

const ac = (o: Oturum, p: object = {}) => o.komut("dosyaAc", { komutId: "k1", tur: "dava", m: "M-0007", mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77", karsi: "Mavi A.Ş.", ...p });

describe("session commands", () => {
  it("opens a dosya: a numbered row after the last one, the client's counts, the stamp, nothing else", async () => {
    const { o, goruntu } = await kur();
    const once = goruntu();
    const y = await ac(o);
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.etkinlik).toBe("Dosya açıldı · D-1140");
    expect(fark(once, goruntu())).toEqual([
      'DAVALAR r4 KCD NO: "" → "D-1140"',
      'DAVALAR r4 BÜRO: "" → "KCD"',
      'DAVALAR r4 DURUM: "" → "Derdest"',
      'DAVALAR r4 SORUMLU AVUKAT: "" → "AY"',
      'DAVALAR r4 DAVA TARİHİ: "" → "23.11.2026"',
      'DAVALAR r4 MAHKEME: "" → "İstanbul 5. Asliye Ticaret"',
      'DAVALAR r4 ESAS NO: "" → "2026/77"',
      'DAVALAR r4 MÜVEKKİL: "" → "Kurgu Ltd"',
      'DAVALAR r4 MÜVEKKİL NO: "" → "M-0007"',
      'DAVALAR r4 KARŞI TARAF: "" → "Mavi A.Ş."',
      'DAVALAR r4 ÇATIŞMA KONTROLÜ: "" → "temiz · AY · 23.11.2026"',
      'DAVALAR r4 KAYNAK: "" → "uygulama"',
      'MÜVEKKİLLER r2 DERDEST DOSYA: "2" → "3"',
      'MÜVEKKİLLER r2 TOPLAM DOSYA: "3" → "4"',
    ].sort());
    expect(o.al().bekleyen).toEqual([]);
  });

  it("stamps the new row and the client's row with the person and the time", async () => {
    const { o, goruntu } = await kur();
    await ac(o);
    const g = goruntu();
    const davalar = g[`${SAHTE_DOSYA.dosya}/DAVALAR`] ?? [];
    const i = (davalar[0] ?? []).indexOf("SON GÜNCELLEME");
    expect(String(davalar[3]?.[i])).toMatch(/^23\.11\.2026 \d\d:\d\d · AY$/);
    const m = g[`${SAHTE_DOSYA.muvekkil}/MÜVEKKİLLER`] ?? [];
    expect(String(m[1]?.[(m[0] ?? []).indexOf("SON GÜNCELLEME")])).toMatch(/· AY$/);
  });

  it("another device took the number between the read and the write: planned again with the next one, once", async () => {
    let okunan = 0;
    const kapilan: { s: SahteSheets | null } = { s: null };
    const { o, sheets, goruntu } = await kur({}, (s) => {
      kapilan.s = s;
      return {
        ...s,
        okuCok: async (dosya, araliklar) => {
          // the command's refresh has been read and planned on; the first read of cells right before the write (the guard) finds that
          // someone else took D-1140 in between
          if (dosya === SAHTE_DOSYA.dosya && !araliklar.some((x) => x.includes(":BZ")) && ++okunan === 1) s.elleYaz(dosya, "DAVALAR", 4, 1, "D-1140");
          return s.okuCok(dosya, araliklar);
        },
      };
    });
    const once = goruntu();
    const y = await ac(o);
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.etkinlik).toBe("Dosya açıldı · D-1141");
    const davalar = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR");
    expect(davalar.map((r) => r[0])).toEqual(["KCD NO", "D-0118", "D-0119", "D-1140", "D-1141"]);
    expect(davalar[3]?.slice(1).every((h) => h === "")).toBe(true);
    expect(fark(once, goruntu()).filter((x) => x.startsWith("MÜVEKKİLLER"))).toEqual(['MÜVEKKİLLER r2 DERDEST DOSYA: "2" → "3"', 'MÜVEKKİLLER r2 TOPLAM DOSYA: "3" → "4"']);
    expect(o.al().bekleyen).toEqual([]);
  });

  it("a refusal is plain data and the sheet is not touched", async () => {
    const yazmalar = { n: 0 };
    const { o, goruntu } = await kur({}, (s) => ({ ...s, yaz: async (d, a, v) => { yazmalar.n++; return s.yaz(d, a, v); }, duzenle: async (d, i) => { yazmalar.n++; return s.duzenle(d, i); } }));
    const once = goruntu();
    const y = await ac(o, { tur: "ceza" });
    expect(y).toEqual({ yanit: { durum: "reddedildi", kod: "gecersiz_secim", alanlar: ["tur"] }, uyarilar: [], etkinlik: null, geriAlinabilir: false });
    expect(fark(once, goruntu())).toEqual([]);
    expect(yazmalar.n).toBe(0);
    expect(o.al().bekleyen).toEqual([]);
  });

  it("a column the tab does not have stops the command before anything is written", async () => {
    const { o, goruntu } = await kur({ icra: ["alacak"] });
    const once = goruntu();
    const y = await ac(o, { tur: "icra", mahkeme: "İst. 4. İcra", esas: undefined, karsi: undefined, alacak: 100 });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "sutun_yok" });
    expect(fark(once, goruntu())).toEqual([]);
  });

  it("closes a dosya: the three cells and the client's count, with the warning for the hearing", async () => {
    const { o, goruntu } = await kur();
    const once = goruntu();
    const y = await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.uyarilar).toEqual([{ kod: "acik_durusma_kaldi" }]);
    expect(fark(once, goruntu())).toEqual([
      'DAVALAR r2 DURUM: "Derdest" → "Kapandı"',
      'DAVALAR r2 KAPANIŞ TARİHİ: "" → "23.11.2026"',
      'DAVALAR r2 KAPANIŞ NEDENİ: "" → "Sulh"',
      'MÜVEKKİLLER r2 DERDEST DOSYA: "2" → "1"',
    ].sort());
  });

  it("a cell someone else changed after the store was read is a conflict, not an overwrite", async () => {
    const { o, sheets, goruntu } = await kur();
    const baslik = (sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? []).indexOf("KARŞI TARAF");
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, baslik + 1, "Elle değişti");
    const once = goruntu();
    const y = await o.komut("dosyaAlanDuzenle", { komutId: "k3", dosya: "D-0118", alan: "karsi", deger: "Deneme Ltd. Şti." });
    expect(y.yanit.durum).toBe("cakisma");
    expect(fark(once, goruntu())).toEqual([]);
    expect(o.al().bekleyen).toHaveLength(1);
  });

  it("answers a name that is not a command, and a store that is not connected", async () => {
    const { o } = await kur();
    expect((await (o as unknown as { komut(a: string, g: object): ReturnType<Oturum["komut"]> }).komut("yok", {})).yanit).toEqual({ durum: "reddedildi", kod: "komut_yok", p: { komut: "yok" } });
    const bos = oturumKur({ depo: depoSahte(), sheets: async () => null, simdi: () => new Date(), uuid: () => "u" });
    expect((await bos.komut("dosyaKapat", { komutId: "k", dosya: "D-1", neden: "x" })).yanit).toMatchObject({ durum: "reddedildi", kod: "bagli_degil" });
  });

  it("needs a person at the keyboard", async () => {
    const sheets = sheetsSahte();
    sahteOfisKur(sheets);
    const o = oturumKur({ depo: depoSahte(), sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => "u" });
    await o.ac();
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    expect((await o.komut("dosyaKapat", { komutId: "k", dosya: "D-0001", neden: "x" })).yanit).toMatchObject({ kod: "kisi_secilmedi" });
  });

  it("adds a müvekkil with the next M- number after the floor", async () => {
    const { o, goruntu } = await kur();
    const once = goruntu();
    const y = await o.komut("muvekkilEkle", { komutId: "k4", ad: "Mavi Gıda A.Ş.", tur: "Tüzel kişi", vkn: "0123456789" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(fark(once, goruntu())).toEqual([
      'MÜVEKKİLLER r4 KCD NO: "" → "M-0289"',
      'MÜVEKKİLLER r4 AD / UNVAN: "" → "Mavi Gıda A.Ş."',
      'MÜVEKKİLLER r4 TÜR: "" → "Tüzel kişi"',
      'MÜVEKKİLLER r4 DERDEST DOSYA: "" → "0"',
      'MÜVEKKİLLER r4 TOPLAM DOSYA: "" → "0"',
      'MÜVEKKİLLER r4 SORUMLU AVUKAT: "" → "AY"',
      'MÜVEKKİLLER r4 VERGİ NO: "" → "0123456789"',
      'MÜVEKKİLLER r4 DURUM: "" → "Aktif"',
      'MÜVEKKİLLER r4 BÜRO: "" → "KCD"',
      'MÜVEKKİLLER r4 KAYNAK: "" → "uygulama"',
    ].sort());
  });

  it("Geri al: the cells go back, and the screens see the sheet as it is again", async () => {
    const { o, goruntu } = await kur();
    const once = goruntu();
    const y = await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    expect(y.yanit.durum).toBe("yazildi");
    const dava = () => o.al().magaza?.dosyalar.dosya?.tablolar.find((t) => t.sekme.tur === "DAVALAR")?.okuma?.kayitlar.find((r) => r.kayitNo === "D-0118");
    expect(dava()?.alanlar.durum?.ham).toBe("Kapandı");
    expect((await o.geriAl("k2")).durum).toBe("yazildi");
    expect(fark(once, goruntu())).toEqual([]);
    expect(dava()?.alanlar.durum?.ham).toBe("Derdest");
    expect(await o.geriAl("k2")).toEqual({ durum: "reddedildi", kod: "geri_yok" });
  });

  it("Geri al conflicts when someone changed the cell since, and writes nothing", async () => {
    const { o, sheets, goruntu } = await kur();
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    const baslik = (sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? []).indexOf("KAPANIŞ NEDENİ");
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, baslik + 1, "Elle değişti");
    const once = goruntu();
    expect((await o.geriAl("k2")).durum).toBe("cakisma");
    expect(fark(once, goruntu())).toEqual([]);
  });

  it("Geri al of a new dosya retires the number and puts the client's count back", async () => {
    const { o, sheets } = await kur();
    await ac(o);
    expect((await o.geriAl("k1")).durum).toBe("yazildi");
    const m = sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER");
    const i = (m[0] ?? []).indexOf("DERDEST DOSYA");
    expect(m[1]?.[i]).toBe("2");
    const silinen = sheets.hucreler(SAHTE_DOSYA.dosya as string, "SİLİNENLER");
    expect(silinen.some((r) => r.includes("D-1140"))).toBe(true);
  });

  it("forgets what can be undone when the person changes", async () => {
    const { o } = await kur();
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    await o.profiliDegistir({ onay: true });
    expect(await o.geriAl("k2")).toEqual({ durum: "reddedildi", kod: "geri_yok" });
  });

  it("a retired row is not a live one: planners do not find it and the counts leave it out", async () => {
    const { o, sheets } = await kur();
    const silinen = sheets.hucreler(SAHTE_DOSYA.dosya as string, "SİLİNENLER");
    const kayitSutun = (silinen[0] ?? []).indexOf("KCD NO") + 1;
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "SİLİNENLER", silinen.length + 1, kayitSutun, "D-0119");
    await o.baglan();
    expect((await o.komut("dosyaKapat", { komutId: "k5", dosya: "D-0119", neden: "x" })).yanit).toMatchObject({ durum: "reddedildi", kod: "kayit_yok" });
    const y = await ac(o);
    expect(y.yanit.durum).toBe("yazildi");
    const m = sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "MÜVEKKİLLER");
    expect(m[1]?.[(m[0] ?? []).indexOf("TOPLAM DOSYA")]).toBe("3");
    expect(m[1]?.[(m[0] ?? []).indexOf("DERDEST DOSYA")]).toBe("2");
  });

  it("a cell someone else changed in a row this command did not touch is marked with who and when from the row's stamp", async () => {
    const { o, sheets } = await kur();
    const baslik = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? [];
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 3, baslik.indexOf("KARŞI TARAF") + 1, "Yeni Ltd");
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 3, baslik.indexOf("SON GÜNCELLEME") + 1, "23.11.2026 09:30 · SK");
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    const d = o.al().degisimler;
    expect(d.map((x) => [x.kayitNo, x.alan, x.once, x.sonra, x.kim, x.saat])).toEqual([["D-0119", "karsi", "Başka A.Ş.", "Yeni Ltd", "SK", "23.11.2026 09:30"]]);
    o.degisimiKapat(d[0]?.anahtar ?? "");
    expect(o.al().degisimler).toEqual([]);
  });

  it("the person's own cells are never marked, and a row this command wrote does not name anyone", async () => {
    const { o, sheets } = await kur();
    const baslik = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? [];
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 2, baslik.indexOf("KARŞI TARAF") + 1, "Elle");
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    expect(o.al().degisimler.map((x) => [x.alan, x.kim])).toEqual([["karsi", null]]);
  });

  it("forgets the marks when the person changes", async () => {
    const { o, sheets } = await kur();
    const baslik = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[0] ?? [];
    sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 3, baslik.indexOf("KARŞI TARAF") + 1, "Yeni Ltd");
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    expect(o.al().degisimler).toHaveLength(1);
    await o.profiliDegistir({ onay: true });
    expect(o.al().degisimler).toEqual([]);
  });

  it("removes a client nothing points at, and refuses one that has dosyalar", async () => {
    const { o, sheets } = await kur();
    expect((await o.komut("muvekkilSil", { komutId: "k6", kayitNo: "M-0007", neden: "x", onayKelimesi: "SİL" })).yanit).toMatchObject({ durum: "reddedildi", kod: "bagimli_var", p: { sayi: "3", turler: "davalar, icra" } });
    const y = await o.komut("muvekkilSil", { komutId: "k7", kayitNo: "M-0009", neden: "Yanlış girildi", onayKelimesi: "SİL" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.geriAlinabilir).toBe(false);
    const log = sheets.hucreler(SAHTE_DOSYA.muvekkil as string, "SİLİNENLER");
    expect(log.at(-1)).toEqual(expect.arrayContaining(["Yanlış girildi", "M-0009"]));
    expect(o.al().magaza && depoKur(o.al().magaza as never)).toMatchObject({ ok: true });
    expect((await o.komut("muvekkilSil", { komutId: "k8", kayitNo: "M-0009", neden: "x", onayKelimesi: "SİL" })).yanit).toMatchObject({ kod: "kayit_yok" });
  });

  it("a row that vanished from the sheet can be written back from what was last read", async () => {
    const { o, sheets, goruntu } = await kur();
    const once = goruntu();
    const satir = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR")[2] ?? [];
    satir.forEach((_, i) => sheets.elleYaz(SAHTE_DOSYA.dosya as string, "DAVALAR", 3, i + 1, ""));
    await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" });
    expect(o.al().pasifler.map((p) => p.kayitNo)).toEqual(["D-0119"]);
    const y = await o.komut("kayitGeriGetir", { komutId: "k10", tur: "dosya", kayitNo: "D-0119" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(o.al().pasifler).toEqual([]);
    const davalar = (g: Izgara) => (g[`${SAHTE_DOSYA.dosya}/DAVALAR`] ?? []).map((r) => r.slice(0, 12).join("|"));
    expect(davalar(goruntu())[2]).toBe(davalar(once)[2]?.replace(/\|[^|]*$/, (m) => m) ?? "");
  });

  it("a removal looks at every file again: a hearing another device added a minute ago stops it", async () => {
    const { o, sheets } = await kur();
    const d = SAHTE_DOSYA.durusma as string;
    const baslik = sheets.hucreler(d, "DURUŞMALAR")[0] ?? [];
    sheets.elleYaz(d, "DURUŞMALAR", 3, baslik.indexOf("KCD NO") + 1, "E-0900-k2");
    sheets.elleYaz(d, "DURUŞMALAR", 3, baslik.indexOf("DOSYA KCD NO") + 1, "D-0119");
    const y = await o.komut("dosyaSil", { komutId: "k11", kayitNo: "D-0119", neden: "x", onayKelimesi: "SİL" });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "bagimli_var", p: { sayi: "1", turler: "durusmalar" } });
  });

  it("adds a hearing to the sheet: a row after the last one, the next-hearing cell of the dosya, nothing else", async () => {
    const { o, goruntu } = await kur();
    const once = goruntu();
    const y = await o.komut("durusmaEkle", { komutId: "k12", dosya: "D-0118", tarih: "2026-11-27", saat: "09:00" });
    expect(y.yanit.durum).toBe("yazildi");
    const d = goruntu()[`${SAHTE_DOSYA.durusma}/DURUŞMALAR`] ?? [];
    expect(String(d[2]?.[(d[0] ?? []).indexOf("KCD NO")])).toMatch(/^E-0502-[a-z0-9]{2}$/);
    expect(d[2]?.[(d[0] ?? []).indexOf("TARİH")]).toBe("27.11.2026");
    expect(fark(once, goruntu()).filter((x) => x.includes("DURUŞMA TARİHİ"))).toEqual(['DAVALAR r2 DURUŞMA TARİHİ: "03.12.2026 10:30" → "27.11.2026 09:00"']);
  });

  it("the day after a hearing, its result is written on the same row, the next one is added, and Geri al undoes both", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: "2026-12-04T07:00:00Z" });
    const d = SAHTE_DOSYA.durusma as string;
    const hucre = (sekme: string, satir: number, ad: string) => {
      const g = sheets.hucreler(d, sekme);
      return g[satir]?.[(g[0] ?? []).indexOf(ad)] ?? "";
    };
    const sonrakiHucre = () => {
      const g = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR");
      return g[1]?.[(g[0] ?? []).indexOf("DURUŞMA TARİHİ")];
    };
    const bitenOnce = JSON.stringify(sheets.hucreler(d, "BİTEN 2026"));
    const y = await o.komut("durusmaSonucGir", { komutId: "k13", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Tanık dinlenecek", sonrakiTarih: "2027-01-14" });
    expect(y.yanit.durum).toBe("yazildi");
    expect([hucre("DURUŞMALAR", 1, "KCD NO"), hucre("DURUŞMALAR", 1, "SONUÇ")]).toEqual(["E-0501-k2", "Ertelendi — Tanık dinlenecek"]);
    expect(hucre("DURUŞMALAR", 2, "TARİH")).toBe("14.01.2027");
    expect(JSON.stringify(sheets.hucreler(d, "BİTEN 2026"))).toBe(bitenOnce);
    expect(sonrakiHucre()).toBe("14.01.2027 10:30");
    const yeniNo = String(hucre("DURUŞMALAR", 2, "KCD NO"));
    expect(y.geriAlinabilir).toBe(true);
    expect((await o.geriAl("k13")).durum).toBe("yazildi");
    expect([hucre("DURUŞMALAR", 1, "KCD NO"), hucre("DURUŞMALAR", 1, "SONUÇ"), hucre("DURUŞMALAR", 1, "SONUÇ TÜRÜ")]).toEqual(["E-0501-k2", "", ""]);
    // back to exactly what the dosya list held before the result was entered
    expect(sonrakiHucre()).toBe("03.12.2026 10:30");
    // the added hearing is archived (docs/MIMARI.md §4): it is in SİLİNENLER and no command finds it any more
    expect(JSON.stringify(sheets.hucreler(d, "SİLİNENLER"))).toContain(yeniNo);
    expect((await o.komut("durusmaIptal", { komutId: "k13b", kayitNo: yeniNo, neden: "x" })).yanit).toMatchObject({ durum: "reddedildi", kod: "durusma_yok" });
    expect((await o.komut("durusmaSonucGir", { komutId: "k13c", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Yeniden" })).yanit.durum).toBe("yazildi");
  });

  it("2027 with no BİTEN 2027 tab: a past hearing is entered, takes its result and gets its next date", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: "2027-01-06T07:00:00Z" });
    const d = SAHTE_DOSYA.durusma as string;
    const ekle = await o.komut("durusmaEkle", { komutId: "k14", dosya: "D-0118", tarih: "2027-01-05", saat: "09:00" });
    expect(ekle.yanit.durum).toBe("yazildi");
    const g = () => sheets.hucreler(d, "DURUŞMALAR");
    const sutun = (ad: string) => (g()[0] ?? []).indexOf(ad);
    const no = String(g()[2]?.[sutun("KCD NO")]);
    const y = await o.komut("durusmaSonucGir", { komutId: "k15", kayitNo: no, tur: "Ertelendi", ozet: "Rapor beklenecek", sonrakiTarih: "2027-02-10" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(g()[2]?.[sutun("SONUÇ")]).toBe("Ertelendi — Rapor beklenecek");
    expect(g()[3]?.[sutun("TARİH")]).toBe("10.02.2027");
  });

  it("a past hearing kept in DURUŞMALAR is history: editing the dosya or the client rewrites only the hearings from today on", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: "2026-12-04T07:00:00Z" });
    const d = SAHTE_DOSYA.durusma as string;
    expect((await o.komut("durusmaSonucGir", { komutId: "k16", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Tanık", sonrakiTarih: "2027-01-14" })).yanit.durum).toBe("yazildi");
    const satir = (i: number) => {
      const g = sheets.hucreler(d, "DURUŞMALAR");
      const al = (ad: string) => String(g[i]?.[(g[0] ?? []).indexOf(ad)] ?? "");
      return { mahkeme: al("MAHKEME"), davaci: al("DAVACI"), davali: al("DAVALI") };
    };
    const eski = satir(1);
    const dosyaDuzenle = await o.komut("dosyaAlanDuzenle", { komutId: "k17", dosya: "D-0118", alan: "merci", deger: "İst. 9. Asliye Hukuk" });
    expect(dosyaDuzenle.yanit.durum).toBe("yazildi");
    expect(satir(1)).toEqual(eski);
    // stored in the one written form (docs/VERITABANI.md §8.2b)
    expect(satir(2).mahkeme).toBe("İstanbul 9. Asliye Hukuk");
    const davalar = sheets.hucreler(SAHTE_DOSYA.dosya as string, "DAVALAR");
    const m = String(davalar[1]?.[(davalar[0] ?? []).indexOf("MÜVEKKİL NO")]);
    expect(m).toMatch(/^M-/);
    const adDuzenle = await o.komut("muvekkilAlanDuzenle", { komutId: "k18", m, alan: "ad", deger: "Yeni Unvan Ltd" });
    expect(adDuzenle.yanit).toMatchObject({ durum: "yazildi" });
    expect(satir(1)).toEqual(eski);
    expect([satir(2).davaci, satir(2).davali]).toContain("Yeni Unvan Ltd.");
  });

  it("someone else entered the result first: the second entry is a conflict, nothing is overwritten and no second next hearing appears", async () => {
    const { o, sheets } = await kur({}, undefined, { simdi: "2026-12-04T07:00:00Z" });
    const d = SAHTE_DOSYA.durusma as string;
    const baslik = sheets.hucreler(d, "DURUŞMALAR")[0] ?? [];
    sheets.elleYaz(d, "DURUŞMALAR", 2, baslik.indexOf("SONUÇ") + 1, "Karar — başkası girdi");
    const y = await o.komut("durusmaSonucGir", { komutId: "k19", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Benimki", sonrakiTarih: "2027-01-14" });
    expect(y.yanit.durum).toBe("cakisma");
    const g = sheets.hucreler(d, "DURUŞMALAR");
    expect(g[1]?.[baslik.indexOf("SONUÇ")]).toBe("Karar — başkası girdi");
    expect(g.slice(2).filter((r) => r.some((h) => h !== ""))).toEqual([]);
  });

  describe("Calendar follows the sheet", () => {
    const KCD = "kcd.durusma@example.test";
    const hucreAdi = (sheets: SahteSheets, ad: string, satir: number) => {
      const g = sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR");
      return g[satir - 1]?.[(g[0] ?? []).indexOf(ad)];
    };

    it("a new hearing makes one event with the marker, and its id is written back to the row", async () => {
      const takvim = takvimSahte();
      const { o, sheets } = await kur({}, undefined, { takvim });
      await o.komut("durusmaEkle", { komutId: "t1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30" });
      const olaylar = takvim.olaylar(KCD);
      expect(olaylar).toHaveLength(1);
      expect(olaylar[0]).toMatchObject({ baslik: "Duruşma · D-0118 · Kurgu Ltd", baslangic: "2026-12-10T10:30:00", bitis: "2026-12-10T11:30:00" });
      expect(olaylar[0]?.aciklama).toContain("/m-durusma");
      expect(hucreAdi(sheets, "TAKVİM KİMLİĞİ", 3)).toBe(olaylar[0]?.id);
      expect(o.al().takvim).toEqual({ durum: "esit" });
    });

    it("moving the hearing updates the same event, cancelling it deletes the event but not a person's own", async () => {
      const takvim = takvimSahte();
      const { o } = await kur({}, undefined, { takvim });
      const kendi = takvim.elleEkle(KCD, { baslik: "Berber", yer: "", baslangic: "2026-12-10T10:30:00", bitis: "2026-12-10T11:00:00", tumGun: false, aciklama: "", katilimcilar: [] });
      await o.komut("durusmaEkle", { komutId: "t1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30" });
      const id = takvim.olaylar(KCD).find((x) => x.id !== kendi)?.id ?? "";
      const durusma = o.al().magaza?.dosyalar.durusma?.tablolar.find((t) => t.sekme.tur === "DURUSMALAR")?.okuma?.kayitlar.find((r) => r.alanlar.takvim?.ham === id)?.kayitNo ?? "";
      expect((await o.komut("durusmaTasi", { komutId: "t2", kayitNo: durusma, saat: "14:00" })).yanit.durum).toBe("yazildi");
      expect(takvim.olaylar(KCD).find((x) => x.id === id)?.baslangic).toBe("2026-12-10T14:00:00");
      expect(takvim.olaylar(KCD)).toHaveLength(2);
      await o.komut("durusmaIptal", { komutId: "t3", kayitNo: durusma, neden: "Hâkim izinli" });
      expect(takvim.olaylar(KCD).map((x) => x.id)).toEqual([kendi]);
    });

    it("Calendar down: the sheet is written, the chip says it is waiting, Onar makes the event later, twice makes one", async () => {
      const takvim = takvimSahte();
      const { o, sheets } = await kur({}, undefined, { takvim });
      takvim.hataVer("baglanti_yok", 3);
      const y = await o.komut("durusmaEkle", { komutId: "t1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30" });
      expect(y.yanit.durum).toBe("yazildi");
      expect(hucreAdi(sheets, "KCD NO", 3)).toMatch(/^E-0502/);
      expect(o.al().takvim).toMatchObject({ durum: "bekliyor", kod: "baglanti_yok" });
      expect(takvim.olaylar(KCD)).toEqual([]);
      await o.takvimiOnar();
      await o.takvimiOnar();
      expect(takvim.olaylar(KCD)).toHaveLength(2);
      expect(o.al().takvim).toEqual({ durum: "esit" });
    });

    it("a hearing that was fixed in the sheet by hand is found by its marker, not made twice", async () => {
      const takvim = takvimSahte();
      const { o, sheets } = await kur({}, undefined, { takvim });
      await o.komut("durusmaEkle", { komutId: "t1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30" });
      const g = sheets.hucreler(SAHTE_DOSYA.durusma as string, "DURUŞMALAR");
      sheets.elleYaz(SAHTE_DOSYA.durusma as string, "DURUŞMALAR", 3, (g[0] ?? []).indexOf("TAKVİM KİMLİĞİ") + 1, "");
      await o.baglan();
      await o.takvimiOnar();
      expect(takvim.olaylar(KCD)).toHaveLength(2);
      expect(hucreAdi(sheets, "TAKVİM KİMLİĞİ", 3)).toBe(takvim.olaylar(KCD).find((x) => x.aciklama.includes("E-0502"))?.id);
    });

    it("another büro's calendar, which the program must not write, is left alone", async () => {
      const takvim = takvimSahte();
      const dava = [{ ...(SABIT.dava[0] ?? {}), buro: "AYH" }, ...SABIT.dava.slice(1)];
      const { o } = await kur({}, undefined, { takvim, dava });
      await o.komut("durusmaEkle", { komutId: "t1", dosya: "D-0118", tarih: "2026-12-10", saat: "10:30" });
      expect(takvim.olaylar("ayh@group.calendar.example.test")).toEqual([]);
      expect(o.al().takvim).toMatchObject({ durum: "bekliyor" });
    });
  });
});

describe("notice names", () => {
  it("no command wrapped by magazali / kayitMagazali shows its raw plan name in a notice", () => {
    for (const ad of [...Object.keys(MAGAZALI), "sureKuraliOnayla"]) {
      const metin = olayAdi(ad);
      expect(metin, ad).not.toBe(ad);
      expect(metin, ad).not.toMatch(/^[a-zçğıöşü]+[A-Z]/);
      expect(metin, ad).toMatch(/^[A-ZÇĞİÖŞÜ]/);
    }
  });
});

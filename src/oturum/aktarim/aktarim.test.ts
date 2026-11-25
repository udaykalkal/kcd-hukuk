import { beforeAll, describe, expect, it } from "vitest";
import type { AktarimSonucu } from "../../alan/aktarim/tip";
import { TUR } from "../../sema/tur";
import { bul, girdi, kos, ofis, tablo } from "./sahteOfis.test";
import { aktarimKur } from "../../alan/aktarim/kur";

let s: AktarimSonucu;
beforeAll(() => {
  s = kos(ofis());
});

const degisiklikler = (kol: string, id: string) => s.rapor.koleksiyonlar[kol]?.degisiklikler.filter((d) => d.id === id) ?? [];
const sorular = (kol: string, id: string) => s.rapor.koleksiyonlar[kol]?.sorular.filter((d) => d.id === id) ?? [];

describe("aktarimKur: ids", () => {
  it("keeps the office's number, the device tag dropped", () => {
    expect(bul(s, "muvekkiller", "M-0005")).toBeDefined();
    expect(bul(s, "muvekkiller", "M-0005-k7z")).toBeUndefined();
    expect(bul(s, "gorevler", "G-0004")).toBeDefined();
  });
  it("keeps both tags when dropping them would make two ids equal, and reports it", () => {
    expect(s.koleksiyonlar.dosyalar?.map((d) => d.id)).toContain("D-0001-k2");
    expect(s.koleksiyonlar.dosyalar?.map((d) => d.id)).toContain("D-0001-k7z");
    expect(s.koleksiyonlar.dosyalar?.map((d) => d.id)).not.toContain("D-0001");
    expect(s.rapor.kimlikCakismalari).toContainEqual({ koleksiyon: "dosyalar", id: "D-0001", yeniler: ["D-0001-k2", "D-0001-k7z"] });
  });
  it("a number written twice is imported once and listed with both rows", () => {
    expect(s.koleksiyonlar.muvekkiller?.filter((m) => m.id === "M-0006")).toHaveLength(1);
    expect(bul(s, "muvekkiller", "M-0006")?.ad).toBe("Çift Bir");
    const y = s.rapor.yinelenenler.find((x) => x.id === "M-0006");
    expect(y?.kaynaklar.map((k) => k.satir)).toEqual([7, 8]);
    expect(y?.ayniIcerik).toBe(false);
  });
  it("a row with no number is still imported, under a number made from its place, and said so", () => {
    const m = s.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Numarasız Kişi");
    expect(m?.id).toBe("muvekkiller-muvekkillerr-5".replace("rr", "r"));
    expect(m?.kaynak).toEqual({ dosya: "muvekkil", sekme: "MÜVEKKİLLER", satir: 5 });
    expect(s.rapor.koleksiyonlar.muvekkiller?.degisiklikler).toContainEqual({ id: m?.id, alan: "id", eski: "", yeni: m?.id, kural: "numaraUretildi" });
    expect(s.rapor.atlananlar.some((a) => a.neden === "Kayıt numarası yok.")).toBe(false);
  });
  it("the skipped duplicate row is also listed as skipped", () => {
    expect(s.rapor.atlananlar.some((a) => a.kaynak.satir === 8 && /M-0006/.test(a.neden))).toBe(true);
  });
  it("records come out sorted by id", () => {
    const idler = s.koleksiyonlar.dosyalar?.map((d) => d.id) ?? [];
    expect(idler).toEqual([...idler].sort());
  });
  it("an append-only log keeps a repeated number under a suffix", () => {
    expect(s.koleksiyonlar.etkinlikler?.map((e) => e.id)).toEqual(["H-0001", "H-0001~2"]);
    expect(s.rapor.kimlikCakismalari.some((c) => c.koleksiyon === "etkinlikler")).toBe(true);
  });
  it("an özet keeps its dosya's number in its own", () => {
    expect(bul(s, "ozetler", "OZ-D-0002")?.dosya).toBe("D-0002");
  });
});

describe("aktarimKur: provenance", () => {
  it("every record says which cell row it came from", () => {
    expect(bul(s, "dosyalar", "D-0002")?.kaynak).toEqual({ dosya: "dosya", sekme: "DAVALAR", satir: 4 });
    expect(bul(s, "dosyalar", "D-0006")?.kaynak).toEqual({ dosya: "dosya", sekme: "İCRA", satir: 2 });
    expect(bul(s, "durusmalar", "E-0006")?.kaynak).toEqual({ dosya: "durusma", sekme: "BİTEN 2026", satir: 2 });
    expect(bul(s, "notlar", "N-0001")?.kaynak).toEqual({ dosya: "uygulama", sekme: "NOTLAR", satir: 3 });
  });
});

describe("aktarimKur: types", () => {
  const d2 = () => bul(s, "dosyalar", "D-0002");
  it("a date written 17/11/2025 is 2025-11-17 and counted as a form conversion", () => {
    expect(d2()?.acilis).toBe("2025-11-17");
    expect(degisiklikler("dosyalar", "D-0002").some((d) => d.alan === "acilis")).toBe(false);
    expect(s.rapor.bicimCevirileri.tarih).toBeGreaterThan(0);
  });
  it("money is whole kuruş with its currency", () => {
    expect(d2()?.teminat).toBe(125050);
    expect(d2()?.paraBirimi).toBe("TRY");
    expect(Number.isInteger(d2()?.teminat)).toBe(true);
  });
  it("an hour is HH:MM", () => {
    expect(bul(s, "durusmalar", "E-0002")?.saat).toBe("09:30");
  });
  it("yes / no is a boolean", () => {
    expect(bul(s, "dosyalar", "D-0007")?.cmk).toBe(true);
    expect(bul(s, "sureler", "E-0014")?.karsi).toBe(true);
  });
  it("a choice is its list value", () => {
    expect(d2()?.durum).toBe("Derdest");
    expect(bul(s, "dosyalar", "D-0007")?.asama).toBe("KYOK");
    expect(bul(s, "gorevler", "G-0003")?.durum).toBe("Tamamlandı");
  });
  it("büro is a list of the office's codes", () => {
    expect(d2()?.buro).toEqual(["KCD", "AYH"]);
  });
  it("labels are a list", () => {
    expect(d2()?.etiketler).toEqual(["acil", "vip"]);
  });
  it("several links are a list, one link is the id", () => {
    expect(d2()?.muvekkiller).toEqual(["M-0001"]);
    expect(d2()?.bagliDosyalar).toEqual(["D-0003", "D-0777"]);
    expect(bul(s, "gorevler", "G-0001")?.dosya).toBe("D-0002");
    expect(bul(s, "muvekkiller", "M-0001")?.farkliKisiler).toEqual(["M-0002", "M-0777"]);
  });
  it("a Drive folder is kept as its id", () => {
    expect(d2()?.drive).toBe("1KurguKlasor0000001");
  });
  it("an empty field is absent, never an empty text", () => {
    for (const l of Object.values(s.koleksiyonlar)) for (const k of l) for (const v of Object.values(k)) expect(v === "" || v === null || v === undefined).toBe(false);
  });
  it("the sheet's own KAYNAK is renamed so it cannot meet the provenance", () => {
    expect(d2()?.koken).toBe("elle");
    expect(typeof d2()?.kaynak).toBe("object");
  });
  it("the update stamp is split into the moment and who", () => {
    expect(d2()?.sonGuncelleme).toBe("2026-11-22T14:05");
    expect(d2()?.sonGuncelleyen).toBe("AY");
  });
  it("the kind of dosya comes from its tab", () => {
    expect(d2()?.tur).toBe("dava");
    expect(bul(s, "dosyalar", "D-0006")?.tur).toBe("icra");
    expect(bul(s, "dosyalar", "D-0007")?.tur).toBe("sorusturma");
  });
  it("counts the usual spellings instead of listing them", () => {
    expect(s.rapor.donusumler.tarih).toBeGreaterThan(5);
    expect(degisiklikler("durusmalar", "E-0001").some((d) => d.kural === "tarih")).toBe(false);
  });
});

describe("aktarimKur: naming rules", () => {
  it("company, court, esas, konu, durum are written the one way", () => {
    expect(bul(s, "muvekkiller", "M-0001")?.ad).toBe("Kurgu Ltd. Şti.");
    const d = bul(s, "dosyalar", "D-0002");
    expect(d?.merci).toBe("İstanbul 23. İş Mahkemesi");
    expect(d?.esas).toBe("2023/1581");
    expect(d?.konu).toBe("Alacak (işçi ile işveren ilişkisinden kaynaklanan)");
    expect(d?.karsi).toBe("Kaçmaz Grup");
  });
  it("every change is a line old → new with its rule", () => {
    expect(degisiklikler("dosyalar", "D-0002")).toContainEqual({ id: "D-0002", alan: "esas", eski: "2023/1581 ESAS", yeni: "2023/1581", kural: "esas" });
    expect(degisiklikler("dosyalar", "D-0002")).toContainEqual({ id: "D-0002", alan: "merci", eski: "ISTANBUL 23 IS MAH.", yeni: "İstanbul 23. İş Mahkemesi", kural: "mahkeme" });
    expect(degisiklikler("muvekkiller", "M-0002")).toContainEqual({ id: "M-0002", alan: "ad", eski: "numan  özbey", yeni: "Numan Özbey", kural: "taraf" });
  });
  it("phone and e-mail follow their rules", () => {
    expect(bul(s, "muvekkiller", "M-0001")?.telefon).toBe("+90 532 111 22 33");
    expect(bul(s, "muvekkiller", "M-0001")?.eposta).toBe("info@kurgu.com");
  });
  it("a sorumlu written as a full name is the short name", () => {
    expect(bul(s, "gorevler", "G-0001")?.sorumlu).toBe("GCB");
    expect(bul(s, "dosyalar", "D-0002")?.sorumlu).toBe("GCB");
    expect(bul(s, "muvekkiller", "M-0001")?.sorumlu).toBe("AY");
    expect(bul(s, "ozetler", "OZ-D-0002")?.duzenleyen).toBe("AY");
  });
  it("a sorumlu outside the team: the assignment stays empty, the text is kept in <alan>Adi, counted not asked", () => {
    expect(bul(s, "gorevler", "G-0006")?.sorumlu).toBeUndefined();
    expect(bul(s, "gorevler", "G-0006")?.sorumluAdi).toBe("Bilinmez Kişi");
    expect(sorular("gorevler", "G-0006")[0]).toMatchObject({ alan: "sorumlu", deger: "Bilinmez Kişi", tur: "Ekipte olmayan kişi" });
  });
  it("a müvekkil whose name is several people stays one record, its name becomes the list", () => {
    expect(bul(s, "muvekkiller", "M-0003")).toMatchObject({ id: "M-0003", ad: "Serhat Yılmaz; Orhan Yılmaz", adListesi: ["Serhat Yılmaz", "Orhan Yılmaz"] });
    expect(sorular("muvekkiller", "M-0003")).toEqual([]);
  });
  it("a görev text is cleaned and its source note goes to its own field", () => {
    const g = bul(s, "gorevler", "G-0004");
    expect(g?.gorev).toBe("11.11.2026 09:35 duruşmasına katılım");
    expect(g?.kaynakNotu).toBe("Drive incelemesi");
    expect(bul(s, "gorevler", "G-0001")?.gorev).toBe("Dilekçe hazırla");
  });
  it("a note starts with a capital and has single spaces", () => {
    expect(bul(s, "notlar", "N-0001")?.not).toBe("İlk not burada");
  });
  it("the other names of a müvekkil are each written by the rule", () => {
    expect(bul(s, "muvekkiller", "M-0001")?.digerAdlar).toEqual(["Kurgu Ltd.", "Kurgu Hukuk"]);
  });
  it("a value outside a closed list is kept under ham and listed, the field left out", () => {
    const d = bul(s, "dosyalar", "D-0005");
    expect(d?.durum).toBeUndefined();
    expect(d?.ham).toEqual({ durum: "belirsiz" });
    expect(sorular("dosyalar", "D-0005").some((q) => q.alan === "durum" && q.deger === "belirsiz")).toBe(true);
  });
});

describe("aktarimKur: names where a number should be", () => {
  it("a dosya whose müvekkil is a name is tied to the müvekkil that carries it", () => {
    expect(bul(s, "dosyalar", "D-0003")?.muvekkiller).toEqual(["M-0002"]);
    expect(bul(s, "dosyalar", "D-0003")).toMatchObject({ muvekkilEtiketi: "Numan Özbey", muvekkilEslesme: "ad" });
    expect(degisiklikler("dosyalar", "D-0003")).toContainEqual({ id: "D-0003", alan: "muvekkiller", eski: "Numan Özbey", yeni: "M-0002", kural: "muvekkilAdindan" });
  });
  it("a name that matches nobody becomes a müvekkil record of its own (§8.2d step 5), the label kept", () => {
    const d = bul(s, "dosyalar", "D-0005");
    expect(d).toMatchObject({ muvekkilEtiketi: "Bilinmeyen Kişi", muvekkilEslesme: "olusturuldu" });
    const m = s.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Bilinmeyen Kişi");
    expect(m).toMatchObject({ eksikBilgi: true, durum: "Aktif" });
    expect(d?.muvekkiller).toEqual([m?.id]);
  });
  it("a name that matches two müvekkiller that are possible duplicates goes to the lowest number (step 4)", () => {
    const r = kos([
      tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Ali Veli" }, { "KCD NO": "M-0002", "AD / UNVAN": "ALİ VELİ" }]),
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL": "Ali Veli" }]),
    ]);
    const d = bul(r, "dosyalar", "D-0001");
    expect(d).toMatchObject({ muvekkiller: ["M-0001"], muvekkilEslesme: "ciftGrup", muvekkilEtiketi: "Ali Veli" });
    expect(r.rapor.olasiCiftMuvekkiller).toMatchObject([{ muvekkiller: ["M-0001", "M-0002"], etiketler: [{ ad: "Ali Veli", sayi: 1 }], kazanan: "M-0001", satirlar: 1 }]);
  });
  it("a row with a number and a name keeps the number and drops the name", () => {
    expect(bul(s, "dosyalar", "D-0002")?.muvekkilEslesme).toBeUndefined();
  });
});

describe("aktarimKur: links that point to nothing", () => {
  const kopuk = (kol: string, id: string) => s.rapor.kopukBaglantilar.filter((k) => k.koleksiyon === kol && k.id === id);
  it("a dosya's müvekkil number with no müvekkil", () => {
    expect(kopuk("dosyalar", "D-0004")).toEqual([{ koleksiyon: "dosyalar", id: "D-0004", alan: "muvekkiller", hedef: "M-0099", hedefKoleksiyonlar: ["muvekkiller"], silinmis: false }]);
  });
  it("a bağlı dosya that does not exist", () => {
    expect(kopuk("dosyalar", "D-0002").map((k) => k.hedef)).toEqual(["D-0777"]);
  });
  it("a hearing of a dosya that does not exist", () => {
    expect(kopuk("durusmalar", "E-0005")[0]?.hedef).toBe("D-0555");
  });
  it("a link to a number of the removal log says so", () => {
    const r = kos([
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "BAĞLI DOSYA": "D-0099" }]),
      tablo("dosya", "SİLİNENLER", TUR.silinen, [{ "KCD NO": "D-0099", SİLEN: "AY" }]),
    ]);
    expect(r.rapor.kopukBaglantilar).toEqual([{ koleksiyon: "dosyalar", id: "D-0001", alan: "bagliDosyalar", hedef: "D-0099", hedefKoleksiyonlar: ["dosyalar"], silinmis: true }]);
  });
  it("an activity line about a removed record is not a broken link", () => {
    expect(s.rapor.kopukBaglantilar.some((k) => k.koleksiyon === "etkinlikler")).toBe(false);
  });
  it("links that do exist are not listed", () => {
    expect(s.rapor.kopukBaglantilar.some((k) => k.id === "G-0001")).toBe(false);
    expect(s.rapor.kopukBaglantilar.some((k) => k.hedef === "D-0002")).toBe(false);
  });
  it("the total counts them", () => {
    expect(s.rapor.toplam.kopukBaglanti).toBe(s.rapor.kopukBaglantilar.length);
    expect(s.rapor.toplam.kopukBaglanti).toBe(4);
  });
});

describe("aktarimKur: counts and report totals", () => {
  it("counts the records of each collection", () => {
    expect(s.rapor.sayilar.muvekkiller).toBe(7);
    expect(s.rapor.sayilar.dosyalar).toBe(8);
    expect(s.rapor.sayilar.durusmalar).toBe(6);
    expect(s.rapor.sayilar.gorevler).toBe(6);
    expect(s.rapor.koleksiyonlar.dosyalar?.sayi).toBe(8);
  });
  it("totals are the sum of the lines", () => {
    let degisiklik = 0;
    let soru = 0;
    for (const k of Object.values(s.rapor.koleksiyonlar)) {
      degisiklik += k.degisiklikler.length;
      soru += k.sorular.length;
    }
    expect(s.rapor.toplam).toMatchObject({ degisiklik, soru, yinelenen: 1, atlanan: 1, kimlikCakismasi: 2 });
  });
  it("defaults the sheet documents for an empty cell are counted, not listed", () => {
    expect(s.rapor.varsayilanlar["gorevler.durum"]).toBe(1);
    expect(s.rapor.varsayilanlar["yazismalar.yon"]).toBe(1);
    expect(bul(s, "yazismalar", "YZ-0001")?.yon).toBe("Giden");
  });
});

describe("aktarimKur: whole run", () => {
  it("gives the same bytes for the same input", () => {
    expect(JSON.stringify(kos(ofis()))).toBe(JSON.stringify(kos(ofis())));
  });
  it("does not change its input", () => {
    const g = girdi(ofis());
    const once = JSON.stringify(g);
    aktarimKur(g);
    expect(JSON.stringify(g)).toBe(once);
  });
  it("the result is plain JSON", () => {
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
  it("an empty office gives the settings collections only", () => {
    const bos = kos([]);
    expect(Object.keys(bos.koleksiyonlar)).toEqual(["burolar", "kisiler"]);
    expect(bos.kisaListeler).toEqual({ sureler: [], gorevler: [], durusmalar: [] });
  });
});

import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, hucreler, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { ayarYaz, buroProfiliKaydet, driveYeriDegistir, ekipDuzenle, ekipEkle, ekipFoto, ekipPasifYap, ofisTalimatiKaydet, uslupOrnegiEkle } from "./komut";

/** The fixed store of */
const S: SahteSecenek = {
  ayar: [{ anahtar: "masrafCanliYaz", deger: "true" }],
  ekip: [
    { kisa: "AY", ad: "Ayşe Örnek", rol: "Avukat", aktif: "E", buro: "KCD" },
    { kisa: "SK", ad: "Selim Kaya", rol: "Ortak", aktif: "E", buro: "KCD" },
  ],
  yabanciKlasorler: ["ayh-kok"],
};
const g = (s: SahteSecenek = {}) => baglam({ ...S, ...s });
const plan = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
};
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });
const deger = (r: KomutSonuc): unknown => {
  const a = plan(r).plan.adimlar[0];
  if (a?.tur === "ekle") return JSON.parse(String(a.degerler.deger));
  if (a?.tur === "yaz") return JSON.parse(String(a.hucreler.find((h) => h.alan === "deger")?.sonra));
  throw new Error("adım yok");
};

describe("ayarYaz: asistanModelleri", () => {
  const yaz = (d: unknown) => kod(ayarYaz(g(), { komutId: "k", anahtar: "asistanModelleri", deger: JSON.stringify(d) })).kod;
  it("takes the two named models, each with its key and model, and nothing else", () => {
    expect(yaz({ hizli: { anahtar: "ofis:1", model: "a" }, ayrintili: { anahtar: "ofis:1", model: "b" } })).toBe("plan");
    expect(yaz({ hizli: { anahtar: "ofis:1", model: "a" } })).toBe("plan");
    expect(yaz({ hizli: { anahtar: "", model: "a" } })).toBe("deger_gecersiz");
    expect(yaz({ orta: { anahtar: "ofis:1", model: "a" } })).toBe("deger_gecersiz");
    expect(yaz("x")).toBe("deger_gecersiz");
    // 19-K-01: the roles form is taken too
    expect(yaz({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "low", adaylar: [{ saglayici: "anthropic", model: "m", ucretli: false }] }] })).toBe("plan");
    expect(yaz({ roller: [{ id: "x y", ad: "Hızlı", varsayilanEfor: "low", adaylar: [] }] })).toBe("deger_gecersiz");
  });
});

describe("ayarYaz", () => {
  it("Y1: a present key has its value replaced", () => {
    expect(hucreler(plan(ayarYaz(g(), { komutId: "k", anahtar: "masrafCanliYaz", deger: "false" })).plan, SEKME.ayar, "masrafCanliYaz")).toEqual({ deger: ["true", "false"] });
  });
  it("Y3: a new key is added", () => {
    expect(eklenen(plan(ayarYaz(g(), { komutId: "k", anahtar: "sabahOzeti", deger: "false" })).plan, SEKME.ayar)).toEqual({ kayitNo: "sabahOzeti", degerler: { anahtar: "sabahOzeti", deger: "false" } });
  });
  it("the key's spelling folds onto the existing row; plain text is stored as a JSON string", () => {
    expect(plan(ayarYaz(g(), { komutId: "k", anahtar: "MASRAFCANLIYAZ", deger: "false" })).plan.adimlar[0]).toMatchObject({ tur: "yaz", ref: { kayitNo: "masrafCanliYaz" } });
    expect(deger(ayarYaz(g(), { komutId: "k", anahtar: "takvimBuro.KCD", deger: "kcd-takvim" }))).toBe("kcd-takvim");
  });
  it.each([
    ["Y2 the same value", { anahtar: "masrafCanliYaz", deger: "true" }, "degisiklik_yok", undefined],
    ["Y4 a blank key", { anahtar: "", deger: "1" }, "zorunlu_alan", ["anahtar"]],
    ["a value too large", { anahtar: "x", deger: "a".repeat(20001) }, "deger_buyuk", ["deger"]],
    ["a switch that is not true or false", { anahtar: "sabahOzeti", deger: "belki" }, "deger_gecersiz", ["deger"]],
    ["the test-records switch that is not true or false", { anahtar: "denemeKayitlariGoster", deger: "\"evet\"" }, "deger_gecersiz", ["deger"]],
  ])("%s is refused", (_a, girdi, beklenen, alanlar) => {
    expect(kod(ayarYaz(g(), { komutId: "k", ...girdi }))).toEqual({ kod: beklenen, alanlar });
  });
  it("the test-records switch is written as true", () => {
    expect(deger(ayarYaz(g(), { komutId: "k", anahtar: "denemeKayitlariGoster", deger: "true" }))).toBe(true);
  });
  it("the clean start date is a real YYYY-AA-GG day, stored as a JSON string; anything else is refused", () => {
    expect(deger(ayarYaz(g(), { komutId: "k", anahtar: "temizBaslangic", deger: "\"2026-11-26\"" }))).toBe("2026-11-26");
    for (const kotu of ["\"26.11.2026\"", "\"2026-02-30\"", "\"yarın\"", "20261126", "true"]) {
      expect(kod(ayarYaz(g(), { komutId: "k", anahtar: "temizBaslangic", deger: kotu }))).toEqual({ kod: "deger_gecersiz", alanlar: ["deger"] });
    }
  });
  it("an unknown key is kept as it is", () => {
    expect(plan(ayarYaz(g(), { komutId: "k", anahtar: "benimAyarim", deger: "{\"a\":1}" })).plan.adimlar[0]).toMatchObject({ tur: "ekle" });
  });
});

describe("ayarYaz: the lists that only grow are merged with what the sheet holds", () => {
  const liste = (anahtar: string, deger: string[]) => ({ ayar: [{ anahtar, deger: JSON.stringify(deger) }] });
  it("a pair another person added meanwhile is kept: the written list is the union, the sheet's order first", () => {
    const r = ayarYaz(g(liste("birlesmeyenCiftler", ["M-0001|M-0002"])), { komutId: "k", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0003|M-0004"]) });
    expect(deger(r)).toEqual(["M-0001|M-0002", "M-0003|M-0004"]);
    expect(deger(ayarYaz(g(liste("eslesmeReddedilen", ["aps|M-0001"])), { komutId: "k", anahtar: "eslesmeReddedilen", deger: JSON.stringify(["borsan|M-0002", "aps|M-0001"]) }))).toEqual(["aps|M-0001", "borsan|M-0002"]);
  });
  it("a pair that is already in the sheet changes nothing", () => {
    expect(kod(ayarYaz(g(liste("birlesmeyenCiftler", ["M-0001|M-0002", "M-0003|M-0004"])), { komutId: "k", anahtar: "birlesmeyenCiftler", deger: JSON.stringify(["M-0003|M-0004"]) })).kod).toBe("degisiklik_yok");
  });
  it("'cikar' is the one way to take an entry out (Geri al): it goes, while a pair someone else added meanwhile stays", () => {
    const r = ayarYaz(g(liste("eslesmeReddedilen", ["aps|M-0001", "borsan|M-0003"])), { komutId: "k", anahtar: "eslesmeReddedilen", deger: "[]", cikar: ["borsan|M-0003"] });
    expect(deger(r)).toEqual(["aps|M-0001"]);
  });
  it("a key that is not such a list is replaced as before", () => {
    expect(deger(ayarYaz(g({ ayar: [{ anahtar: "uslupOrnekleri", deger: '["a"]' }] }), { komutId: "k", anahtar: "uslupOrnekleri", deger: '["b"]' }))).toEqual(["b"]);
  });
});

describe("ekipEkle, ekipDuzenle", () => {
  it("E1: a new person, active, with no PIN", () => {
    expect(eklenen(plan(ekipEkle(g(), { komutId: "k", kisaAd: "MK", ad: "Meriç Korkmaz", rol: "Stajyer", buro: "KCD", eposta: "m@ornek.test" })).plan, SEKME.ekip)?.degerler).toEqual({ kisa: "MK", ad: "Meriç Korkmaz", aktif: "E", rol: "Stajyer", buro: "KCD", eposta: "m@ornek.test" });
  });
  it.each([
    ["E2 a short name already there, any case", { kisaAd: "ay", ad: "Başka" }, "ekip_var"],
    ["E3 an address with no @", { kisaAd: "MK", ad: "Meriç", eposta: "yok" }, "eposta_gecersiz"],
    ["E4 a short name that looks like a PIN", { kisaAd: "1234", ad: "Dört" }, "gizli_alan"],
    ["a büro that is not bound", { kisaAd: "MK", ad: "Meriç", buro: "XYZ" }, "gecersiz_secim"],
    ["an 11-digit number", { kisaAd: "MK", ad: "Meriç 12345678901" }, "tc_kimlik_yasak"],
    ["a blank name", { kisaAd: "MK", ad: " " }, "zorunlu_alan"],
  ])("%s is refused", (_a, girdi, beklenen) => {
    expect(kod(ekipEkle(g(), { komutId: "k", ...girdi })).kod).toBe(beklenen);
  });
  it("D1–D3", () => {
    expect(hucreler(plan(ekipDuzenle(g(), { komutId: "k", kisaAd: "AY", alan: "gelirKisaltmasi", deger: "AY" })).plan, SEKME.ekip, "AY")).toEqual({ gelir: ["", "AY"] });
    expect(kod(ekipDuzenle(g(), { komutId: "k", kisaAd: "YOK", alan: "ad", deger: "X" })).kod).toBe("ekip_yok");
    const pasif = g({ ekip: [{ kisa: "AY", ad: "Ayşe", aktif: "H" }] });
    expect(kod(ekipDuzenle(pasif, { komutId: "k", kisaAd: "AY", alan: "ad", deger: "Yeni" })).kod).toBe("ekip_pasif");
    expect(kod(ekipDuzenle(g(), { komutId: "k", kisaAd: "AY", alan: "ad", deger: "Ayşe Örnek" })).kod).toBe("degisiklik_yok");
  });
});

describe("ekipPasifYap", () => {
  const P1: SahteSecenek = {
    dava: [{ kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "02.03.2026" }, { kayit: "D-0119", buro: "KCD", durum: "Kapandı", sorumlu: "AY", acilis: "02.03.2026" }],
    gorev: [{ kayit: "G-0001", durum: "Açık", sorumlu: "AY" }, { kayit: "G-0002", durum: "Tamamlandı", sorumlu: "AY" }],
  };
  it("P1: open dosya and open görev go to the successor, the closed and completed stay, AKTİF becomes H", () => {
    const r = plan(ekipPasifYap(g(P1), { komutId: "k", kisaAd: "AY", halef: "SK" })).plan;
    expect(hucreler(r, SEKME.dava, "D-0118")).toEqual({ sorumlu: ["AY", "SK"] });
    expect(hucreler(r, SEKME.dava, "D-0119")).toEqual({});
    expect(hucreler(r, SEKME.gorev, "G-0001")).toEqual({ sorumlu: ["AY", "SK"] });
    expect(hucreler(r, SEKME.gorev, "G-0002")).toEqual({});
    expect(hucreler(r, SEKME.ekip, "AY")).toEqual({ aktif: ["E", "H"] });
    expect(r.adimlar.at(-1)).toMatchObject({ ref: { kayitNo: "AY" } });
  });
  it("P2–P4", () => {
    expect(kod(ekipPasifYap(g({ ekip: [{ kisa: "AY", ad: "A", aktif: "E" }, { kisa: "SK", ad: "S", aktif: "H" }] }), { komutId: "k", kisaAd: "AY", halef: "SK" })).kod).toBe("son_aktif_uye");
    expect(kod(ekipPasifYap(g(), { komutId: "k", kisaAd: "AY", halef: "AY" })).kod).toBe("halef_yok");
    expect(kod(ekipPasifYap(g(), { komutId: "k", kisaAd: "AY", halef: "YOK" })).kod).toBe("halef_yok");
    expect(kod(ekipPasifYap(g({ ekip: [{ kisa: "AY", ad: "A", aktif: "H" }, { kisa: "SK", ad: "S", aktif: "E" }] }), { komutId: "k", kisaAd: "AY", halef: "SK" })).kod).toBe("ekip_pasif");
    expect(kod(ekipPasifYap(g(), { komutId: "k", kisaAd: "ZZ", halef: "SK" })).kod).toBe("ekip_yok");
  });
});

describe("buroProfiliKaydet", () => {
  it("B1, B2: a profile, then its logo cleared with the rest kept", () => {
    expect(deger(buroProfiliKaydet(g(), { komutId: "k", kod: "KCD", tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek" }))).toEqual({ tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek" });
    const var_ = g({ ayar: [...S.ayar!, { anahtar: "buroProfili.KCD", deger: JSON.stringify({ tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek", logo: "drv-logo-1" }) }] });
    expect(deger(buroProfiliKaydet(var_, { komutId: "k", kod: "KCD", logo: "" }))).toEqual({ tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek", logo: "" });
  });
  it("B3 and the rest", () => {
    expect(kod(buroProfiliKaydet(g(), { komutId: "k", kod: "YOK" })).kod).toBe("buro_yok");
    expect(kod(buroProfiliKaydet(g(), { komutId: "k", kod: "KCD", logo: "bir yazi" })).kod).toBe("logo_gecersiz");
    expect(kod(buroProfiliKaydet(g(), { komutId: "k", kod: "KCD" })).kod).toBe("degisiklik_yok");
  });
});

describe("driveYeriDegistir", () => {
  it("R1–R3", () => {
    expect(deger(driveYeriDegistir(g(), { komutId: "k", yer: "sablon", klasorId: "kcd-sablon-1" }))).toEqual({ sablon: "kcd-sablon-1" });
    const var_ = g({ ayar: [...S.ayar!, { anahtar: "driveYerleri", deger: "{\"sablon\":\"kcd-sablon-1\"}" }] });
    expect(kod(driveYeriDegistir(var_, { komutId: "k", yer: "sablon", klasorId: "ayh-kok" })).kod).toBe("klasor_disi");
    expect(kod(driveYeriDegistir(var_, { komutId: "k", yer: "sablon", klasorId: "kcd-sablon-1" })).kod).toBe("degisiklik_yok");
    expect(deger(driveYeriDegistir(var_, { komutId: "k", yer: "emsal", klasorId: "kcd-emsal-1" }))).toEqual({ sablon: "kcd-sablon-1", emsal: "kcd-emsal-1" });
    expect(kod(driveYeriDegistir(g(), { komutId: "k", yer: "baska", klasorId: "x" })).kod).toBe("gecersiz_secim");
  });
});

describe("ofisTalimatiKaydet, uslupOrnegiEkle", () => {
  const talimat = (guncel: string, onceki: unknown[] = []): SahteSecenek => ({ ayar: [...S.ayar!, { anahtar: "ofisTalimati", deger: JSON.stringify({ guncel, onceki }) }] });
  it("T1: the first instruction has no earlier version", () => {
    expect(deger(ofisTalimatiKaydet(g(), { komutId: "k", metin: "Kısa cümle." }))).toEqual({ guncel: "Kısa cümle.", onceki: [] });
  });
  it("T2: the sixth distinct text drops the oldest of the earlier versions", () => {
    let s = g();
    let son: { guncel: string; onceki: { metin: string }[] } = { guncel: "", onceki: [] };
    for (let i = 1; i <= 7; i++) {
      son = deger(ofisTalimatiKaydet(s, { komutId: "k", metin: `Metin ${i}` })) as typeof son;
      s = g(talimat(son.guncel, son.onceki));
    }
    expect(son.guncel).toBe("Metin 7");
    expect(son.onceki).toHaveLength(5);
    expect(son.onceki[0]?.metin).toBe("Metin 6");
    expect(son.onceki.some((x) => x.metin === "Metin 1")).toBe(false);
  });
  it("T3 and size", () => {
    expect(kod(ofisTalimatiKaydet(g(talimat("Kısa cümle.")), { komutId: "k", metin: "Kısa cümle." })).kod).toBe("degisiklik_yok");
    expect(kod(ofisTalimatiKaydet(g(), { komutId: "k", metin: "a".repeat(8001) })).kod).toBe("deger_buyuk");
  });
  it("U1–U3", () => {
    const r = deger(uslupOrnegiEkle(g({ dava: [{ kayit: "D-0118", buro: "KCD", durum: "Derdest", acilis: "02.03.2026" }] }), { komutId: "k", tur: "Cevap", metin: "Sayın mahkeme,", kaynak: "D-0118" })) as { tur: string; kim: string }[];
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tur: "Cevap", kim: "AY" });
    const var_ = g({ ayar: [...S.ayar!, { anahtar: "uslupOrnekleri", deger: JSON.stringify(r) }] });
    expect(kod(uslupOrnegiEkle(var_, { komutId: "k", tur: "Cevap", metin: "Sayın mahkeme," })).kod).toBe("ayni_kayit");
    expect(kod(uslupOrnegiEkle(g(), { komutId: "k", tur: "Cevap", metin: "" })).kod).toBe("zorunlu_alan");
    expect(kod(uslupOrnegiEkle(g(), { komutId: "k", tur: "Cevap", metin: "x 12345678901" })).kod).toBe("tc_kimlik_yasak");
    expect(kod(uslupOrnegiEkle(g(), { komutId: "k", tur: "Cevap", metin: "x", kaynak: "D-9999" })).kod).toBe("kayit_yok");
  });
});

describe("ayarYaz: ofisOnay and ofisOnayGecmis", () => {
  const onay = (d: unknown) => ({ ayar: [{ anahtar: "ofisOnay", deger: JSON.stringify(d) }] });
  const K = { kim: "AY", zaman: "2026-11-26T10:00:00Z" };
  it("the first approval is added as a new key", () => {
    expect(deger(ayarYaz(g(), { komutId: "k", anahtar: "ofisOnay", deger: JSON.stringify({ kidem: K }) }))).toEqual({ kidem: K });
  });
  it("an approval another person gave meanwhile stays: the written map is the union", () => {
    const r = ayarYaz(g(onay({ ihbar: { kim: "SK", zaman: "2026-11-25T10:00:00Z" } })), { komutId: "k", anahtar: "ofisOnay", deger: JSON.stringify({ kidem: K }) });
    expect(deger(r)).toEqual({ ihbar: { kim: "SK", zaman: "2026-11-25T10:00:00Z" }, kidem: K });
  });
  it("'cikar' takes one id out (Geri al) and keeps the others", () => {
    const r = ayarYaz(g(onay({ ihbar: K, kidem: K })), { komutId: "k", anahtar: "ofisOnay", deger: "{}", cikar: ["kidem"] });
    expect(deger(r)).toEqual({ ihbar: K });
  });
  it("an entry without a person or a time is refused", () => {
    expect(kod(ayarYaz(g(), { komutId: "k", anahtar: "ofisOnay", deger: JSON.stringify({ kidem: { kim: "" } }) })).kod).toBe("deger_gecersiz");
    expect(kod(ayarYaz(g(), { komutId: "k", anahtar: "ofisOnay", deger: "[1]" })).kod).toBe("deger_gecersiz");
  });
  it("the history keeps the sheet's lines, adds the new one and holds the last 200", () => {
    const eski = Array.from({ length: 200 }, (_, i) => ({ id: `x${i}`, ne: "onay", kim: "AY", zaman: "2026-11-25T10:00:00Z" }));
    const yeni = { id: "kidem", ne: "geri", kim: "SK", zaman: "2026-11-26T10:00:00Z" };
    const r = ayarYaz(g({ ayar: [{ anahtar: "ofisOnayGecmis", deger: JSON.stringify(eski) }] }), { komutId: "k", anahtar: "ofisOnayGecmis", deger: JSON.stringify([yeni]) });
    const d = deger(r) as unknown[];
    expect(d).toHaveLength(200);
    expect(d[199]).toEqual(yeni);
    expect(d[0]).toEqual(eski[1]);
  });
  it("a history line with a wrong kind is refused", () => {
    expect(kod(ayarYaz(g(), { komutId: "k", anahtar: "ofisOnayGecmis", deger: JSON.stringify([{ id: "a", ne: "sil", kim: "AY", zaman: "z" }]) })).kod).toBe("deger_gecersiz");
  });
});

describe("ekipFoto: a person's own photo", () => {
  const FOTO = "data:image/jpeg;base64,QUJDREVGRw==";
  it("the person writes their own photo (the signed-in person is AY)", () => {
    expect(hucreler(plan(ekipFoto(g(), { komutId: "k", kisaAd: "AY", foto: FOTO })).plan, SEKME.ekip, "AY")).toEqual({ foto: ["", FOTO] });
  });
  it("nobody writes another person's photo, not even a yönetici (only clearing it is allowed for a yönetici)", () => {
    expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "SK", foto: FOTO })).kod).toBe("foto_baskasi");
    expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "SK", foto: FOTO, yonetici: true })).kod).toBe("foto_baskasi");
    expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "SK", foto: "", yonetici: false })).kod).toBe("foto_baskasi");
  });
  it("a yönetici clears anyone's photo back to the default", () => {
    const c = g({ ekip: [{ kisa: "AY", ad: "Ayşe Örnek", aktif: "E" }, { kisa: "SK", ad: "Selim Kaya", aktif: "E", foto: FOTO }] });
    expect(hucreler(plan(ekipFoto(c, { komutId: "k", kisaAd: "SK", foto: "", yonetici: true })).plan, SEKME.ekip, "SK")).toEqual({ foto: [FOTO, ""] });
  });
  it("refuses SVG, a script, an address, a too long value; an unknown person; no change; a file with no such column", () => {
    for (const foto of ["data:image/svg+xml;base64,QUJD", "data:text/html;base64,QUJD", "https://x.test/a.png", `data:image/png;base64,${"A".repeat(45000)}`]) expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "AY", foto })).kod).toBe("foto_gecersiz");
    expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "YOK", foto: FOTO })).kod).toBe("ekip_yok");
    expect(kod(ekipFoto(g(), { komutId: "k", kisaAd: "AY", foto: "" })).kod).toBe("degisiklik_yok");
    const eksik = g();
    (eksik.depo.baglantiTablolari?.ekip?.eksik as Set<string> | undefined)?.add("foto");
    expect(kod(ekipFoto(eksik, { komutId: "k", kisaAd: "AY", foto: FOTO })).kod).toBe("foto_sutunu_yok");
  });
});

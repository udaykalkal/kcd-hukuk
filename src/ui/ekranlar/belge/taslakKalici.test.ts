import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Taslak } from "../../../alan/belge/sorgular";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../../../cekirdek/sifreli";
import { dogrulanacakKur, dogrulanacakOku } from "./dogrulanacak";
import { SAKLAMA_ENFAZLA, taslakAnahtar, taslakDepodanSil, taslakOku, taslakSakla, type TaslakKaydi } from "./taslakKalici";
import { OTOMATIK_SAKLAMA_MS, agentTaslagiMi, bosTaslakAc, taslakBul, taslaklarDosya, taslakAc, taslakDeposu, taslakKisiKoy, taslakNotu, taslakSaklamayiSil, taslakYazmaBekle, taslakYuklemeBekle, taslaklarOku, taslaklariTemizle, taslakSil, taslakYaz } from "./taslakDurum";

const GUN = 86_400_000;
const SIMDI = new Date("2026-11-26T10:00:00Z");
const KAGIT = { tur: "dava", kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" } as const;

function depo(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage;
}
const kayit = (id: string, yas = 1, t: Partial<Taslak> = {}): TaslakKaydi => ({
  taslak: { id, dosyaNo: "D-0001", ad: `Cevap ${id}`, sablon: "Şablonsuz", talimat: "", paragraflar: [{ id: "a", rol: "baslik", metin: "Müvekkil metni" }], surumler: [{ no: 1, kim: "A", ne: "İlk", zaman: "" }], ...t },
  acildi: SIMDI.getTime() - yas * GUN,
});

beforeEach(() => anahtarDeposuKoy(bellekAnahtarDeposu()));
afterEach(() => anahtarDeposuKoy(undefined));

describe("taslakKalici (pure)", () => {
  it("the key is per person, lowercased", () => {
    expect(taslakAnahtar(" Ayse@KCD.com ")).toBe("kcd2:taslaklar:ayse@kcd.com");
  });
  it("writes and reads back one person's drafts", async () => {
    const d = depo();
    expect(await taslakSakla(d, "a@k.com", [kayit("b1"), kayit("b2")], SIMDI)).toEqual({ ok: true, atilan: 0 });
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar.map((k) => k.taslak.id)).toEqual(["b1", "b2"]);
  });
  it("never shows another person's drafts", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    expect((await taslakOku(d, "b@k.com", SIMDI)).kayitlar).toEqual([]);
    expect((await taslakOku(d, "", SIMDI)).kayitlar).toEqual([]);
  });
  it("19-K-04: a draft that was saved to Drive and is unchanged is still kept (nothing typed may be lost)", async () => {
    const d = depo();
    const surum = { no: 2, kim: "A", ne: "Drive'a kaydedildi", zaman: "" };
    await taslakSakla(d, "a@k.com", [kayit("b1", 1, { drive: { no: 1, url: "https://drive.example/b1", ad: "b1" }, surumler: [surum] })], SIMDI);
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar.map((k) => k.taslak.id)).toEqual(["b1"]);
  });
  it("drops drafts older than 30 days on load", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("yeni", 3), kayit("eski", 31)], new Date(SIMDI.getTime() - 40 * GUN));
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar.map((k) => k.taslak.id)).toEqual(["yeni"]);
  });
  it("keeps at most 25, the oldest dropped, and says how many", async () => {
    const d = depo();
    const hepsi = Array.from({ length: 28 }, (_, i) => kayit(`b${i}`, i / 10));
    expect(await taslakSakla(d, "a@k.com", hepsi, SIMDI)).toEqual({ ok: true, atilan: 3 });
    const ids = (await taslakOku(d, "a@k.com", SIMDI)).kayitlar.map((k) => k.taslak.id);
    expect(ids).toHaveLength(SAKLAMA_ENFAZLA);
    expect(ids).not.toContain("b27");
    expect(ids).toContain("b0");
  });
  it("keeps only the last 5 versions", async () => {
    const d = depo();
    const surumler = Array.from({ length: 9 }, (_, i) => ({ no: 9 - i, kim: "A", ne: "x", zaman: "" }));
    await taslakSakla(d, "a@k.com", [kayit("b1", 1, { surumler })], SIMDI);
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar[0]?.taslak.surumler.map((s) => s.no)).toEqual([9, 8, 7, 6, 5]);
  });
  it("damaged text gives an empty list, never throws", async () => {
    const d = depo();
    d.setItem(taslakAnahtar("a@k.com"), "{bozuk");
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
    d.setItem(taslakAnahtar("a@k.com"), JSON.stringify({ v: 1, kayitlar: [{ taslak: 5 }, { taslak: { id: "x" }, acildi: 1 }, null] }));
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
    d.setItem(taslakAnahtar("a@k.com"), "kcd2e1:AAAA");
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
  });
  it("a refusing store (quota, private mode) returns ok:false and does not throw", async () => {
    const d = { ...depo(), setItem: () => { throw new Error("QuotaExceededError"); } } as Storage;
    expect((await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI)).ok).toBe(false);
    const g = { ...depo(), getItem: () => { throw new Error("denied"); } } as Storage;
    expect((await taslakOku(g, "a@k.com", SIMDI)).kayitlar).toEqual([]);
  });
  it("an empty list removes the key", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    await taslakSakla(d, "a@k.com", [], SIMDI);
    expect(d.getItem(taslakAnahtar("a@k.com"))).toBeNull();
  });
  it("deleting is only this person's key", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    await taslakSakla(d, "b@k.com", [kayit("b9")], SIMDI);
    expect(await taslakDepodanSil(d, "a@k.com")).toBe(true);
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
    expect((await taslakOku(d, "b@k.com", SIMDI)).kayitlar).toHaveLength(1);
  });
});

describe("drafts at rest are encrypted (audit M-03)", () => {
  it("the stored text is unreadable: no paragraph, no title, no JSON", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1", 1, { ad: "Ahmet Yılmaz boşanma dilekçesi", paragraflar: [{ id: "a", rol: "govde", metin: "TR33 0006 1005 1978 6457 8413 26 hesabına" }] })], SIMDI);
    const ham = d.getItem(taslakAnahtar("a@k.com")) ?? "";
    expect(ham.startsWith("kcd2e1:")).toBe(true);
    for (const parca of ["Ahmet", "boşanma", "TR33", "metin", "paragraflar", "{"]) expect(ham, parca).not.toContain(parca);
  });
  it("another person's key cannot open it, and a copied value moved under another person's name is useless", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    d.setItem(taslakAnahtar("b@k.com"), d.getItem(taslakAnahtar("a@k.com")) ?? "");
    expect((await taslakOku(d, "b@k.com", SIMDI)).kayitlar).toEqual([]);
  });
  it("a copy of the storage folder without the browser's key store is useless: a fresh key store reads nothing", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    anahtarDeposuKoy(bellekAnahtarDeposu());
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
  });
  it("a changed byte is refused (tamper check)", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI);
    const ham = d.getItem(taslakAnahtar("a@k.com")) ?? "";
    d.setItem(taslakAnahtar("a@k.com"), ham.slice(0, -4) + (ham.endsWith("AAAA") ? "BBBB" : "AAAA"));
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
  });
  it("an older plain entry is read once, then written back encrypted (migration)", async () => {
    const d = depo();
    d.setItem(taslakAnahtar("a@k.com"), JSON.stringify({ v: 1, kayitlar: [{ acildi: SIMDI.getTime() - GUN, taslak: kayit("eski").taslak }] }));
    const o = await taslakOku(d, "a@k.com", SIMDI);
    expect(o.kayitlar.map((k) => k.taslak.id)).toEqual(["eski"]);
    expect(d.getItem(taslakAnahtar("a@k.com"))?.startsWith("kcd2e1:")).toBe(true);
    expect(d.getItem(taslakAnahtar("a@k.com"))).not.toContain("Müvekkil");
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar.map((k) => k.taslak.id)).toEqual(["eski"]);
  });
  it("when the browser cannot encrypt, nothing is kept: ok:false, and no plain text is ever written", async () => {
    anahtarDeposuKoy(null);
    const d = depo();
    expect((await taslakSakla(d, "a@k.com", [kayit("b1")], SIMDI)).ok).toBe(false);
    expect(d.length).toBe(0);
  });
  it("when the browser cannot encrypt, an older plain entry is not left lying around: it is dropped", async () => {
    anahtarDeposuKoy(null);
    const d = depo();
    d.setItem(taslakAnahtar("a@k.com"), JSON.stringify({ v: 1, kayitlar: [{ acildi: SIMDI.getTime(), taslak: kayit("eski").taslak }] }));
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
    expect(d.getItem(taslakAnahtar("a@k.com"))).toBeNull();
  });
  it("a tampered draft with an attribute-breaking value is refused on load (audit L-03)", async () => {
    const d = depo();
    const kotu = kayit("b1", 1, { paragraflar: [{ id: "a", rol: "govde", metin: "x", hiza: 'x" onfocus="alert(1)' as never }] });
    await taslakSakla(d, "a@k.com", [kotu], SIMDI);
    expect((await taslakOku(d, "a@k.com", SIMDI)).kayitlar).toEqual([]);
  });
});

describe("drafts follow the person (store + Çıkış)", () => {
  let d: Storage;
  /** The person at the keyboard changes and the drafts of the new person are back in memory. */
  const kisi = async (e: string, simdi: Date = SIMDI) => {
    taslakKisiKoy(e, simdi, d);
    await taslakYuklemeBekle();
  };
  /** Çıkış or a change of person: the drafts are written (encrypted) and the memory is emptied. */
  const cikis = async () => {
    const n = taslakDeposu.temizle();
    await taslakYazmaBekle();
    return n;
  };
  beforeEach(async () => {
    d = depo();
    taslaklariTemizle();
    await kisi("");
  });
  afterEach(async () => {
    taslaklariTemizle();
    await kisi("");
  });

  it("the checker's findings and notes come back with their draft", async () => {
    await kisi("a@k.com");
    const t = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    const p = t.paragraflar[0]!;
    dogrulanacakKur(t, { kontrolNotlari: ["Süreyi doğrulayın."], bulgular: [{ paragraf: 0, seviye: "hata", tur: "tarih", metin: "", aciklama: "Kurgu uyarı" }] } as never, p.metin);
    await cikis();
    expect(dogrulanacakOku(t.id)).toBeUndefined();
    await kisi("");
    await kisi("a@k.com");
    const geri = taslaklarOku()[0]!;
    expect(dogrulanacakOku(geri.id)).toEqual({ bulgular: [{ paragraf: 0, seviye: "hata", tur: "tarih", metin: "", aciklama: "Kurgu uyarı", paragrafId: null }], notlar: ["Süreyi doğrulayın."] });
  });

  it("A signs out, B signs in and sees none of A's, A signs back and sees them", async () => {
    await kisi("a@k.com");
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    expect(taslaklarOku()).toHaveLength(1);
    expect(await cikis()).toBe(1); // Çıkış
    expect(taslaklarOku()).toEqual([]);
    await kisi("b@k.com");
    expect(taslaklarOku()).toEqual([]);
    taslakAc(KAGIT, "Şablonsuz", "", "", "B");
    await cikis(); // a change of person
    await kisi("a@k.com");
    expect(taslaklarOku().map((t) => t.surumler[0]?.kim)).toEqual(["A"]);
    await cikis();
    await kisi("b@k.com");
    expect(taslaklarOku().map((t) => t.surumler[0]?.kim)).toEqual(["B"]);
  });

  it("saved and edited working documents both reopen with the original fields and history", async () => {
    await kisi("a@k.com");
    const t1 = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    const t2 = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakYaz({ ...t1, drive: { no: 1, url: "u", ad: "x" } });
    taslakYaz({ ...t2, drive: { no: 1, url: "u", ad: "y" }, degisti: "10:00" });
    await cikis();
    await kisi("");
    await kisi("a@k.com");
    const geri = taslaklarOku();
    expect(geri.map(t=>t.drive?.ad).sort()).toEqual(["x","y"]);
  });

  it("drafts older than 30 days are dropped when they come back", async () => {
    await kisi("a@k.com");
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    await cikis();
    await kisi("");
    await kisi("a@k.com", new Date(Date.now() + 31 * GUN));
    expect(taslaklarOku()).toEqual([]);
  });

  it("a refused store does not break Çıkış: it says so in one line and goes on", async () => {
    const bozuk = { ...d, setItem: () => { throw new Error("Quota"); } } as Storage;
    taslakKisiKoy("a@k.com", SIMDI, bozuk);
    await taslakYuklemeBekle();
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    expect(() => taslakDeposu.temizle()).not.toThrow();
    await taslakYazmaBekle();
    expect(taslaklarOku()).toEqual([]);
    expect(taslakNotu()).toBe("Taslaklar bu cihazda saklanamadı");
  });

  it("a browser that cannot encrypt keeps nothing and says so in one line", async () => {
    anahtarDeposuKoy(null);
    await kisi("a@k.com");
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakDeposu.temizle();
    await taslakYazmaBekle();
    expect(d.length).toBe(0);
    expect(taslakNotu()).toBe("Taslaklar bu cihazda saklanamadı (bu tarayıcı şifreleyemiyor)");
  });

  it("with nobody known, nothing is written", async () => {
    taslakAc(KAGIT, "Şablonsuz", "", "", "?");
    taslakDeposu.temizle();
    await taslakYazmaBekle();
    expect(d.length).toBe(0);
  });

  it("'Taslaklarımı bu cihazdan sil' removes only this person's copies and the memory ones", async () => {
    await kisi("a@k.com");
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    await cikis();
    await kisi("b@k.com");
    taslakAc(KAGIT, "Şablonsuz", "", "", "B");
    await cikis();
    await kisi("a@k.com");
    expect(taslaklarOku()).toHaveLength(1);
    await taslakSaklamayiSil(d);
    expect(taslaklarOku()).toEqual([]);
    await kisi("");
    await kisi("a@k.com");
    expect(taslaklarOku()).toEqual([]);
    await kisi("b@k.com");
    expect(taslaklarOku()).toHaveLength(1);
  });
});

describe("a shared computer keeps nothing (audit M-03)", () => {
  it("with 'Ortak bilgisayar' on, Çıkış writes no draft and a later sign-in finds none", async () => {
    const d = depo();
    d.setItem("kcd2:ortak", "1");
    taslakKisiKoy("a@k.com", SIMDI, d);
    await taslakYuklemeBekle();
    taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakDeposu.temizle();
    await taslakYazmaBekle();
    expect(d.getItem(taslakAnahtar("a@k.com"))).toBeNull();
    expect(taslaklarOku()).toEqual([]);
    expect(taslakNotu()).toBe("");
    taslakKisiKoy("", SIMDI, d);
    taslakKisiKoy("a@k.com", SIMDI, d);
    await taslakYuklemeBekle();
    expect(taslaklarOku()).toEqual([]);
    taslaklariTemizle();
    taslakKisiKoy("", SIMDI, d);
    await taslakYuklemeBekle();
  });
});

describe("drafts are kept on the device while they are written (N-07)", () => {
  afterEach(() => {
    taslakKisiKoy("");
    taslaklariTemizle();
  });
  const bekle = async () => {
    await new Promise((r) => setTimeout(r, OTOMATIK_SAKLAMA_MS + 100));
    await taslakYazmaBekle();
  };
  const metinler = async (d: Storage) => (await taslakOku(d, "a@k.com", new Date())).kayitlar.map((k) => k.taslak.paragraflar.map((p) => p.metin).join(" "));

  it("typed text is on the device a moment later, with no Çıkış; deleting the draft takes it off", async () => {
    const d = depo();
    taslakKisiKoy("a@k.com", new Date(), d);
    await taslakYuklemeBekle();
    const t = taslakAc(KAGIT, "Şablonsuz", "", "2026-11-26", "A");
    taslakYaz({ ...t, paragraflar: [{ id: "a", rol: "govde", metin: "Yarım kalan cümle" }] });
    await bekle();
    expect(await metinler(d)).toEqual(["Yarım kalan cümle"]);
    taslakSil(t.id);
    await bekle();
    expect(await metinler(d)).toEqual([]);
  });

  it("a draft started before the stored ones arrived does not wipe them", async () => {
    const d = depo();
    await taslakSakla(d, "a@k.com", [kayit("eski", 1)], new Date(SIMDI));
    taslakKisiKoy("a@k.com", SIMDI, d);
    taslakAc(KAGIT, "Şablonsuz", "", "2026-11-26", "A");
    await bekle();
    expect((await taslakOku(d, "a@k.com", new Date())).kayitlar).toHaveLength(2);
  });

  it("Çıkış keeps what it wrote: a late automatic save does not replace it with nothing", async () => {
    const d = depo();
    taslakKisiKoy("a@k.com", new Date(), d);
    await taslakYuklemeBekle();
    taslakAc(KAGIT, "Şablonsuz", "", "2026-11-26", "A");
    taslakDeposu.temizle();
    await bekle();
    expect((await taslakOku(d, "a@k.com", new Date())).kayitlar).toHaveLength(1);
  });
});


describe("a draft exists from the first typed character (18-B-01, contract C-A5)", () => {
  let d: Storage;
  const kisi = async (e: string) => {
    taslakKisiKoy(e, SIMDI, d);
    await taslakYuklemeBekle();
  };
  const cikis = async () => {
    const n = taslakDeposu.temizle();
    await taslakYazmaBekle();
    return n;
  };
  const yazilmis = (t: Taslak, metin: string): Taslak => ({ ...t, paragraflar: [{ id: "p1", rol: "govde", metin }] });
  beforeEach(async () => {
    d = depo();
    taslaklariTemizle();
    await kisi("");
    await kisi("a@k.com");
  });
  afterEach(async () => {
    taslaklariTemizle();
    await kisi("");
    vi.useRealTimers();
  });

  it("opening the editor alone stores nothing: not listed, not in the store after Çıkış", async () => {
    const t = bosTaslakAc("D-0001");
    expect(t.dosyaNo).toBe("D-0001");
    expect(taslaklarOku()).toEqual([]);
    expect(taslaklarDosya("D-0001")).toEqual([]);
    expect(taslakBul(t.id)?.id).toBe(t.id); // the window can still find it
    expect(await cikis()).toBe(0);
    expect(d.getItem(taslakAnahtar("a@k.com"))).toBeNull();
  });

  it("a change that leaves the page empty (a role, an empty paragraph) still stores nothing", async () => {
    const t = bosTaslakAc("D-0001");
    taslakYaz({ ...t, paragraflar: [{ id: "p1", rol: "baslik", metin: "" }, { id: "p2", rol: "govde", metin: "  " }] });
    expect(taslaklarOku()).toEqual([]);
    expect(await cikis()).toBe(0);
  });

  it("the first typed character makes exactly one entry, which is stored and comes back", async () => {
    const t = bosTaslakAc("D-0001");
    taslakYaz(yazilmis(t, "S"));
    expect(taslaklarOku().map((x) => x.id)).toEqual([t.id]);
    taslakYaz(yazilmis(t, "Sa"));
    expect(taslaklarOku()).toHaveLength(1);
    expect(await cikis()).toBe(1);
    await kisi("");
    await kisi("a@k.com");
    expect(taslaklarOku().map((x) => x.paragraflar[0]?.metin)).toEqual(["Sa"]);
  });

  it("text inserted into a blank page (the Asistan's Uygula) stores it the same way", async () => {
    const t = bosTaslakAc("D-0001");
    taslakYaz(yazilmis(t, "Sayın Mahkeme,\n\nÖzet."));
    expect(await cikis()).toBe(1);
  });

  it("an unnamed draft is listed as 'Adsız taslak · GG.AA SS:DD' and starts in body style", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:05:00Z")); // 13:05 in Istanbul
    const t = bosTaslakAc("D-0001");
    expect(t.ad).toBe("Adsız taslak · 01.12 13:05");
    expect(t.paragraflar).toHaveLength(1);
    expect(t.paragraflar[0]).toMatchObject({ rol: "govde", metin: "" });
  });

  it("the first version is labelled by what made it: an empty page, never the Asistan's answer", () => {
    const t = bosTaslakAc("D-0001");
    expect(t.surumler).toHaveLength(1);
    expect(t.surumler[0]?.ne).toBe("Boş sayfadan başlandı");
    expect(agentTaslagiMi(t)).toBe(false);
    taslakYaz(yazilmis(t, "x"));
    expect(taslaklarOku()[0]?.surumler[0]?.ne).toBe("Boş sayfadan başlandı");
  });

  it("an existing draft is never overwritten or dropped, and a new blank page is a new draft", async () => {
    const eski = taslakAc(KAGIT, "Şablonsuz", "", "", "A");
    taslakYaz({ ...eski, paragraflar: [{ id: "a", rol: "govde", metin: "Eski yazı" }] });
    const once = taslaklarOku().map((x) => x.id);
    const t1 = bosTaslakAc("D-0001");
    const t2 = bosTaslakAc("D-0001");
    expect(t1.id).not.toBe(t2.id);
    expect(once).not.toContain(t1.id);
    expect(taslaklarOku().map((x) => x.id)).toEqual(once);
    taslakYaz(yazilmis(t1, "Yeni"));
    expect(taslaklarOku().map((x) => x.id).sort()).toEqual([...once, t1.id].sort());
    expect(taslaklarOku().find((x) => x.id === eski.id)?.paragraflar[0]?.metin).toBe("Eski yazı");
    expect(await cikis()).toBe(2);
  });

  it("a blank page that is deleted before anything was typed is simply gone", () => {
    const t = bosTaslakAc("D-0001");
    expect(taslakSil(t.id)).toBe(true);
    expect(taslakBul(t.id)).toBeUndefined();
    expect(taslaklarOku()).toEqual([]);
  });
});

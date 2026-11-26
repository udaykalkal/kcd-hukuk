import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { iceAktar } from "./ice-aktar.mjs";
import { BILGI_ALANLARI } from "./sheetsKopyasi.mjs";
import { tabloDeposu } from "../hizmet/aktarici/tabloDeposu.mjs";
import { veritabaniKapisi } from "../hizmet/aktarici/veritabani.mjs";
import { firestoreSahte } from "../hizmet/aktarici/firestoreSahte.mjs";

const GUN = new Date("2026-11-26T10:00:00Z");
const ENV = { KCD_GOOGLE_JETON: "g-jeton-GIZLI", KCD_DB_JETON: "d-jeton-GIZLI", KCD_PROJE: "kcd-proje", KCD_TABLOLAR: "dosya-a,dosya-b" };
const KITAPLAR = {
  "dosya-a": { liste: [["no", "AD"], ["D-0001", "Müvekkil Adı GİZLİ"]], "Ali'nin": [["x"]] },
  "dosya-b": { EKİP: [["KISA", "E-POSTA"], ["AY", "a@ornek.test"]] },
};

/** Google (read only) and the fake database behind one `getir`; every request is recorded. */
function dunya({ kitaplar = KITAPLAR, f = firestoreSahte(), bozuk = {} } = {}) {
  const google = [];
  const db = [];
  const getir = async (adres, init = {}) => {
    if (!adres.startsWith("https://sheets.googleapis.com/")) {
      db.push({ adres, yetki: init.headers?.authorization });
      return f.getir(adres, init);
    }
    google.push({ adres, yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    const u = new URL(adres);
    const kimlik = decodeURIComponent(u.pathname.split("/")[3]);
    const cevap = (d, g) => ({ status: d, json: async () => g });
    const k = kitaplar[kimlik];
    if (bozuk[kimlik] || !k) return cevap(bozuk[kimlik] ?? 404, {});
    const adlar = Object.keys(k);
    if (u.pathname.endsWith("/values:batchGet")) return cevap(200, { valueRanges: u.searchParams.getAll("ranges").map((r) => ({ values: k[r.slice(1, -1).replace(/''/g, "'")] })) });
    if (u.searchParams.get("includeGridData")) return cevap(200, { sheets: adlar.map((_, i) => ({ properties: { sheetId: 10 + i, gridProperties: { frozenRowCount: 1 } } })) });
    return cevap(200, { properties: { title: `Kitap ${kimlik}`, locale: "tr_TR", timeZone: "Europe/Istanbul" }, sheets: adlar.map((ad, i) => ({ properties: { sheetId: 10 + i, title: ad, gridProperties: { rowCount: 1000, columnCount: 26 } } })) });
  };
  const satirlar = [];
  const calis = (argv = [], env = ENV) => iceAktar({ argv, env, getir, yaz: (s) => satirlar.push(s), saat: () => GUN });
  const depo = (canli = false) => tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN, canliAcik: () => canli }), canliAcik: () => canli });
  return { f, google, db, getir, calis, depo, cikti: () => satirlar.join("\n") };
}

describe("ice-aktar (one-time import)", () => {
  it("old accounts and key tabs never reach the database, and a file of only such tabs is left out", async () => {
    const d = dunya({ kitaplar: { "dosya-a": { liste: [["no"]], Anahtarlar: [["sk-ant-GIZLI"]] }, "dosya-b": { HESAPLAR: [["sifre-GIZLI"]], ANAHTARLAR: [["x"]] } } });
    expect(await d.calis(["--yaz"])).toBe(0);
    expect((await d.depo().bilgi("deneme", "dosya-a")).bilgi.sekmeler.map((s) => s.ad)).toEqual(["liste"]);
    expect((await d.depo().bilgi("deneme", "dosya-b")).kod).toBe("dosya_yok");
    expect(JSON.stringify([...d.f.belgeler])).not.toMatch(/sk-ant-GIZLI|sifre-GIZLI/);
    expect(d.cikti()).toMatch(/Anahtarlar · aktarılmaz/);
    expect(d.cikti()).not.toMatch(/GIZLI/);
  });

  it("without --yaz it only reads: nothing reaches the database's writes, and it prints counts but no cell", async () => {
    const d = dunya();
    expect(await d.calis()).toBe(0);
    expect(d.f.commitler()).toHaveLength(0);
    expect(d.cikti()).toContain("DENEME ÇALIŞMASI");
    expect(d.cikti()).toMatch(/liste · 2 dolu satır/);
    expect(d.cikti()).toContain("EKİP · 2 dolu satır");
    expect(d.cikti()).not.toMatch(/GİZLİ|GIZLI|ornek\.test|D-0001/);
    expect(d.google.every((i) => i.yontem === "GET" && i.yetki === "Bearer g-jeton-GIZLI")).toBe(true);
  });

  it("asks Google with the page's former read settings (the formatted text the lawyer sees)", async () => {
    const d = dunya();
    await d.calis();
    expect(d.google[0].adres).toBe(`https://sheets.googleapis.com/v4/spreadsheets/dosya-a?fields=${encodeURIComponent(BILGI_ALANLARI)}`);
    expect(d.google.some((i) => /valueRenderOption|dateTimeRenderOption|majorDimension/.test(i.adres))).toBe(false);
  });

  it("with --yaz it writes the trial environment, reads it back and compares every tab", async () => {
    const d = dunya();
    expect(await d.calis(["--yaz"])).toBe(0);
    expect((await d.depo().oku("deneme", "dosya-a", "'liste'")).degerler[0]).toEqual(KITAPLAR["dosya-a"].liste);
    expect((await d.depo().oku("deneme", "dosya-b", "'EKİP'")).degerler[0]).toEqual(KITAPLAR["dosya-b"].EKİP);
    expect(d.cikti()).toContain("karşılaştırıldı: aynı");
    expect(d.db.filter((i) => i.yetki).every((i) => i.yetki === "Bearer d-jeton-GIZLI")).toBe(true);
    expect(d.cikti()).not.toMatch(/GİZLİ|GIZLI/);
  });

  it("refuses to overwrite what the database already holds, and then writes none of the files", async () => {
    const f = firestoreSahte();
    const ilk = dunya({ f });
    expect(await ilk.calis(["--yaz", "--dosyalar", "dosya-b"])).toBe(0);
    await ilk.depo().yaz("deneme", "dosya-b", "avukat", "'EKİP'!A3", [["YENİ"]]);
    const onceki = f.commitler().length;
    const d = dunya({ f });
    expect(await d.calis(["--yaz"])).toBe(1);
    expect(d.cikti()).toContain("--uzerine-yaz");
    expect(f.commitler()).toHaveLength(onceki);
    expect((await d.depo().oku("deneme", "dosya-b", "'EKİP'!A3")).degerler[0]).toEqual([["YENİ"]]);
    expect(await d.calis(["--yaz", "--uzerine-yaz"])).toBe(0);
    expect((await d.depo().oku("deneme", "dosya-b", "'EKİP'!A3")).degerler[0]).toEqual([]);
  });

  it("one unreadable file stops everything before the first write", async () => {
    const d = dunya({ bozuk: { "dosya-b": 403 } });
    expect(await d.calis(["--yaz"])).toBe(1);
    expect(d.f.commitler()).toHaveLength(0);
    expect(d.cikti()).toContain("dosya-b");
    expect(d.cikti()).toContain("kopya_okunamadi");
  });

  it("the real environment needs its own second flag", async () => {
    const d = dunya();
    expect(await d.calis(["--yaz", "--ortam", "canli"])).toBe(2);
    expect(d.google).toHaveLength(0);
    expect(d.f.commitler()).toHaveLength(0);
    expect(await d.calis(["--yaz", "--ortam", "canli", "--canli-yaz"])).toBe(0);
    expect((await d.depo(true).oku("canli", "dosya-a", "'liste'")).ok).toBe(true);
    expect((await d.depo().oku("deneme", "dosya-a", "'liste'")).ok).toBe(false);
  });

  it("missing tokens, an unknown flag or no file list: explains and touches nothing", async () => {
    for (const [argv, env] of [[[], { ...ENV, KCD_GOOGLE_JETON: "" }], [["--yaz"], { ...ENV, KCD_DB_JETON: "" }], [["--yaz"], { ...ENV, KCD_PROJE: "" }], [["--yazz"], ENV], [[], { ...ENV, KCD_TABLOLAR: "" }], [["--ortam", "uretim"], ENV]]) {
      const d = dunya();
      expect(await d.calis(argv, env), JSON.stringify(argv)).toBe(2);
      expect(d.google).toHaveLength(0);
      expect(d.db).toHaveLength(0);
      expect(d.cikti()).toContain("Kullanım");
    }
  });

  it("has no way to delete or to write to Google", () => {
    const kaynak = ["./ice-aktar.mjs", "./sheetsKopyasi.mjs"].map((a) => readFileSync(new URL(a, import.meta.url), "utf8").replace(/\/\/.*$/gm, "")).join("\n");
    expect(kaynak).not.toMatch(/DELETE|\.delete\(|\bdelete\s+[\w$]|method:\s*"(POST|PUT|PATCH)"|trashed/);
  });
});

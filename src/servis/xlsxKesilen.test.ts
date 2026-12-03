// Platform lane 2.22: R-29, a note over the Excel cell limit is named, not silently cut.
import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import type { Hucre } from "./xlsx";
import { metinH } from "./xlsx";
import { dosyaYap, BOS_SECIM, tabloListesi } from "./veriDisaAktar";
import { hucreleriOku, sayfalariOku, zipOku } from "./xlsxOku.testYardim";

describe("R-29: Excel export", () => {
  it("R-29: a 33,000-character note is either whole in the file or named as cut", async () => {
    const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici: true } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const m = t.oturum.al().magaza;
    if (!m) throw new Error("no store");
    const SON = "BU CÜMLE NOTUN SONUDUR.";
    const uzun = `${"x".repeat(33_000)} ${SON}`;
    const r = await dosyaYap({ magaza: m, secim: { ...BOS_SECIM, tablolar: new Set(tabloListesi(m).slice(0, 1).map((x) => x.anahtar)) }, kim: "t", simdi: new Date("2026-11-26T11:30:00Z"), surum: "t", oku: () => ({ satirlar: [[metinH("Not")], [metinH(uzun)]] as Hucre[][], sutunlar: [], sayi: 1, baslikSatiri: true }) });
    if (!r.ok) throw new Error("export failed");
    const sayfalar = sayfalariOku(zipOku(r.bayt));
    const hepsi = sayfalar.map((s) => [...hucreleriOku(s.xml).values()].map((h) => h.deger).join("\n")).join("\n");
    const okunus = [...hucreleriOku(sayfalar[0]?.xml ?? "").values()].map((h) => h.deger).join("\n");
    const tamam = hepsi.includes(SON);
    const bildirildi = /kesil|kısaltıl|32\.?767|sığ/i.test(okunus) || r.hatali.length > 0;
    expect(tamam || bildirildi, "the note's last sentence is gone and nothing says so").toBe(true);
  });
});

// Platform lane 2.22: R-23, R-27, R-29.
import { describe, expect, it } from "vitest";
import type { Hucre } from "../servis/xlsx";
import { metinH } from "../servis/xlsx";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";
import { sahteOturum, type SahteOturum } from "./sahteOturum";
import { kirliAnahtari, takipKur } from "./takip";
import { A, baglam, hucreAl, kur, plan, yaz } from "../veri/yurutucu.yardim";
import { yurut } from "../veri/yurutucu";
import { dosyaYap, BOS_SECIM, tabloListesi } from "../servis/veriDisaAktar";
import { hucreleriOku, sayfalariOku, zipOku } from "../servis/xlsxOku.testYardim";

describe("R-23: a retried save must not rewind SON GÜNCELLEME", () => {
  it("R-23: lawyer A's retry (its other cells already applied) leaves lawyer B's newer stamp alone", async () => {
    const f = kur();
    // A saved; the answer was lost; the plan waits. The status cell already holds A's target value.
    f.elleYaz(A, "DAVALAR", 2, 3, "İstinaf");
    // B saved a different field afterwards and stamped the row later.
    f.elleYaz(A, "DAVALAR", 2, 5, "23.11.2026 11:00 · BK");
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"], ["guncelleme", "", "23.11.2026 10:00 · AY"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 2, 5), "the older stamp of A replaced B's newer one").toBe("23.11.2026 11:00 · BK");
  });
});

const UYG = SAHTE_DOSYA.uygulama as string;
const KCD_GOREV = "kcdgorev@group.calendar.example.test";

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("R-27: two browsers reconcile the same record", () => {
  it("R-27: two reconcilers over one calendar make one event, not two", async () => {
    const t = await hazir();
    const y = await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25", takvim: "ekle" });
    expect(y.yanit.durum).toBe("yazildi");
    const g = t.sheets.hucreler(UYG, "GÖREVLER") as string[][];
    const baslik = g.findIndex((r) => r.includes("KCD NO"));
    const no = g[baslik + 1]?.[(g[baslik] ?? []).indexOf("KCD NO")] ?? "";
    const [olay] = t.takvim.olaylar(KCD_GOREV);
    expect(olay).toBeTruthy();
    // somebody removed the event by hand in Calendar: both open pages now want to bring it back
    t.takvim.elleSil(KCD_GOREV, olay!.id);
    expect(t.takvim.olaylar(KCD_GOREV)).toHaveLength(0);
    const yeni = () => takipKur({ takvim: async () => t.takvim, magaza: () => t.oturum.al().magaza, kimlikYaz: async () => undefined, bugun: () => "2026-11-23" });
    await Promise.all([yeni().isle([kirliAnahtari("gorev", no)]), yeni().isle([kirliAnahtari("gorev", no)])]);
    expect(t.takvim.olaylar(KCD_GOREV), "each browser searched, found nothing, and created").toHaveLength(1);
  });
});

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

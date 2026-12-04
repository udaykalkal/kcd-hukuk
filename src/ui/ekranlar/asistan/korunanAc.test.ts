// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { taslakBul, taslaklariTemizle } from "../belge/taslakDurum";
import { korunanSablonuAc } from "./korunanAc";

afterEach(() => taslaklariTemizle());

/** A made-up UYAP paper (.udf): a zip with one stored entry, content.xml, its text in CDATA. No real names. */
function udfYap(metin: string): Uint8Array {
  const xml = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[${metin}]]></content><properties/></template>`, "utf8");
  const ad = Buffer.from("content.xml", "utf8");
  const yerel = Buffer.alloc(30);
  yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt32LE(xml.length, 18); yerel.writeUInt32LE(xml.length, 22); yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46);
  merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt32LE(xml.length, 20); merkez.writeUInt32LE(xml.length, 24); merkez.writeUInt16LE(ad.length, 28);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + ad.length, 12); son.writeUInt32LE(30 + ad.length + xml.length, 16);
  return new Uint8Array(Buffer.concat([yerel, ad, xml, merkez, ad, son]));
}

/** Adds one row to a tab of the made-up office by heading, before the office is read. */
function satirEkle(t: ReturnType<typeof sahteOturum>, dosya: string, sekme: string, kayit: Record<string, string>) {
  const g = t.sheets.hucreler(dosya, sekme);
  const baslik = (g.find((r) => r.includes("KCD NO")) ?? g[0] ?? []).map(String);
  const satir = g.length + 1;
  baslik.forEach((b, i) => {
    if (kayit[b] !== undefined) t.sheets.elleYaz(dosya, sekme, satir, i + 1, kayit[b]);
  });
}

describe("a protected template opens with what the program already knows", () => {
  it("fills the open deadline's last day, the last service and the office name; what it does not know stays blank", async () => {
    const t = sahteOturum({ drive: { oku: async () => ({ ok: true, deger: udfYap("Büro: {{Büro}} Son gün: {{Son gün}} Tebliğ: {{Teblig tarihi}} Sicil: {{Baro sicil}}") }) } as never });
    satirEkle(t, SAHTE_DOSYA.uygulama ?? "", "SÜRELER", { "KCD NO": "S-0901", "DOSYA NO": "D-0001", "SÜRE TÜRÜ": "Cevap dilekçesi", "SON GÜN": "04.12.2026", "GÜVENLİ SON GÜN": "04.12.2026", DURUM: "Onaylandı" });
    satirEkle(t, SAHTE_DOSYA.uygulama ?? "", "TEBLİGAT", { "KCD NO": "T-0901", "DOSYA NO": "D-0001", "TEBLİĞ TARİHİ": "23.11.2026", KONU: "Dava dilekçesi tebliği", DURUM: "Süre açıldı" });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("ayarYaz", { komutId: "bp1", anahtar: "buroProfili.KCD", deger: JSON.stringify({ tamAd: "Kurgu Hukuk Bürosu" }) });
    const id = await korunanSablonuAc({ islem: t.oturum, magaza: t.oturum.al().magaza, sablon: { id: "dosyaKira00001", ad: "Kira.udf" }, tur: "udf", dosyaNo: "D-0001", simdi: "2026-11-26", kim: "AY", soru: "", okunacaklar: [], ekler: [], yazilacak: false });
    expect(taslakBul(id ?? "")?.paragraflar.map((p) => p.metin)).toEqual(["Kurgu Hukuk Bürosu", "04.12.2026", "23.11.2026", ""]);
  });
});

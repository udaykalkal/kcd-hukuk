import { describe, expect, it } from "vitest";
import type { BelgeKoku } from "../google/aktarici";
import { belgeAgaciSahte, DOCX_MIME } from "../oturum/sahteBelgeAgaci";
import { sahteOturum } from "../oturum/sahteOturum";
import { sablonKlasoruBak, sablonlariOku } from "./sablonKlasoru";

const KOK: BelgeKoku = { id: "kokKcd000000001", ad: "KCD", rol: "müvekkil kökü", buro: "KCD", yazma: true };
const AGAC = belgeAgaciSahte([KOK], [
  { id: "ofisKlasoru0001", ad: "Ofis", ust: "kokKcd000000001" },
  { id: "sablonKlasoru01", ad: "Şablonlar", ust: "ofisKlasoru0001" },
  { id: "dosyaCevap00001", ad: "Cevap dilekçesi.docx", ust: "sablonKlasoru01", mime: DOCX_MIME, boyut: 20480, degisti: "2026-11-02T10:00:00Z" },
  { id: "dosyaGdoc000001", ad: "İhtarname", ust: "sablonKlasoru01", mime: "application/vnd.google-apps.document" },
  { id: "dosyaUdf0000001", ad: "Vekalet.udf", ust: "sablonKlasoru01", mime: "application/octet-stream" },
  { id: "dosyaTxt0000001", ad: "Not.txt", ust: "sablonKlasoru01", mime: "text/plain" },
  { id: "dosyaPdf0000001", ad: "Tarama.pdf", ust: "sablonKlasoru01", mime: "application/pdf" },
  { id: "altKlasor000001", ad: "Eski", ust: "sablonKlasoru01" },
  { id: "bosKlasor000001", ad: "Boş", ust: "ofisKlasoru0001" },
]);

describe("sablonKlasoruBak", () => {
  const t = sahteOturum({ belgeler: AGAC });
  it("accepts a Drive folder link or a bare id and says the name and how many templates of which kind", async () => {
    for (const girdi of ["https://drive.google.com/drive/folders/sablonKlasoru01?usp=sharing", "  sablonKlasoru01 "]) {
      const s = await sablonKlasoruBak(t.oturum, girdi);
      expect(s).toEqual({ ok: true, deger: { id: "sablonKlasoru01", ad: "Şablonlar", ust: "ofisKlasoru0001", dosyaSayisi: 5, sayi: 4, turler: { docx: 1, gdoc: 1, udf: 1, txt: 1 } } });
    }
  });
  it("a file link or text that is no id is 'not a folder'", async () => {
    expect(await sablonKlasoruBak(t.oturum, "https://docs.google.com/document/d/abcdefghijk123/edit")).toEqual({ ok: false, kod: "sablon_klasor_degil" });
    expect(await sablonKlasoruBak(t.oturum, "merhaba")).toEqual({ ok: false, kod: "sablon_klasor_degil" });
  });
  it("a folder outside the office's folders is a permission message", async () => {
    expect(await sablonKlasoruBak(t.oturum, "baskaKlasor00001")).toEqual({ ok: false, kod: "sablon_erisim_yok" });
  });
});

describe("sablonlariOku", () => {
  it("lists the files only (no folders) with kind, date and size; unsupported ones have no kind", async () => {
    const s = await sablonlariOku(sahteOturum({ belgeler: AGAC }).oturum, "sablonKlasoru01");
    expect(s.ok && s.deger.dosyalar.map((d) => [d.ad, d.tur])).toEqual([
      ["Cevap dilekçesi", "docx"], ["İhtarname", "gdoc"], ["Not", "txt"], ["Tarama.pdf", null], ["Vekalet", "udf"],
    ]);
    expect(s.ok && s.deger.dosyalar[0]).toMatchObject({ id: "dosyaCevap00001", dosyaAdi: "Cevap dilekçesi.docx", boyut: 20480, degisti: "2026-11-02T10:00:00Z" });
  });
});

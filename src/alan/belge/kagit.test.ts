import { describe, expect, it } from "vitest";
import { gorunenTaraf } from "../yazim";
import { alanUygula, alanlar, gonderildiIsaretle, kagitKur, oneriKoy, uygula, type KagitDosya } from "./kagit";

const DAVA: KagitDosya = {
  tur: "dava",
  kayitNo: "D-0118",
  merci: "İst. 3. Asliye Hukuk",
  esas: "2026/41",
  konu: "Alacak",
  muvekkil: "Taraf Bir",
  sifat: "Davacı",
  karsi: "Taraf İki",
  sorumlu: "Avukat",
};

function metin(dosya: KagitDosya, sablon: "Dava dilekçesi" | "Beyan dilekçesi" | "İtiraz dilekçesi" | "Boş sayfa" = "Dava dilekçesi", talimat = "") {
  return kagitKur("b1", dosya, sablon, talimat, "2026-11-23", "oturum").paragraflar.map((p) => p.metin).join("\n");
}

describe("kagitKur", () => {
  it("builds the petition skeleton from the case", () => {
    const yazi = metin(DAVA);
    // 16-K1-08 (D9): the suffix follows the last vowel of the name: "HUKUK" ends on a back vowel, so "’NA" (replaces "HUKUK’NE")
    expect(yazi).toContain("İST. 3. ASLİYE HUKUK’NA");
    expect(yazi).toContain("DOSYA NO: 2026/41 E.");
    expect(yazi).toContain("DAVACI: Taraf Bir");
    expect(yazi).toContain("DAVALI: Taraf İki");
    expect(yazi).toContain("KONU: Alacak");
    expect(yazi).toContain("AÇIKLAMALAR");
    expect(yazi).toContain("1. [DOLDURULACAK: açıklama]");
    expect(yazi).toContain("SONUÇ VE İSTEM");
    expect(yazi).toContain("[DOLDURULACAK: sonuç ve istem]");
    expect(yazi).toContain("Davacı vekili");
    expect(yazi).toContain("Avukat");
  });

  it("writes parties and the esas in their display form, not as typed in capitals", () => {
    const yazi = metin({ ...DAVA, muvekkil: "KURGU LİMİTED ŞİRKETİ", karsi: "AYŞE ÖZER", esas: "2026/41 ESAS" });
    expect(yazi).toContain(`DAVACI: ${gorunenTaraf("KURGU LİMİTED ŞİRKETİ")}`);
    expect(yazi).toContain("DAVALI: Ayşe Özer");
    expect(yazi).not.toContain("KURGU LİMİTED");
    expect(yazi).toContain("DOSYA NO: 2026/41 E.");
  });

  it("names icra parties and swaps when the client is the defendant", () => {
    const icra = metin({ ...DAVA, tur: "icra", sifat: "Alacaklı" }, "İtiraz dilekçesi");
    expect(icra).toContain("ALACAKLI: Taraf Bir");
    expect(icra).toContain("BORÇLU: Taraf İki");
    const davalı = metin({ ...DAVA, sifat: "Davalı" });
    expect(davalı).toContain("DAVACI: Taraf İki");
    expect(davalı).toContain("DAVALI: Taraf Bir");
    expect(davalı).toContain("Davalı vekili");
  });

  it("leaves a gap marker when a fact is missing and invents no name", () => {
    const yazi = metin({ ...DAVA, merci: "", esas: " ", konu: "", muvekkil: "", karsi: "", sorumlu: "", sifat: "" });
    expect(yazi).toContain("[DOLDURULACAK: mahkeme]");
    expect(yazi).toContain("[DOLDURULACAK: dosya no]");
    expect(yazi).toContain("[DOLDURULACAK: müvekkil]");
    expect(yazi).toContain("[DOLDURULACAK: karşı taraf]");
    expect(yazi).toContain("[DOLDURULACAK: vekil]");
    expect(yazi).not.toContain("Ltd");
  });

  it("offers the instruction as a suggestion and Uygula adds a version", () => {
    const taslak = kagitKur("b1", DAVA, "İhtarname", "Kısa talimat", "2026-11-23", "oturum");
    expect(taslak.oneri?.yeni).toBe("Kısa talimat");
    expect(taslak.paragraflar.find((p) => p.id === "a1")?.metin).toContain("[DOLDURULACAK: açıklama]");
    const sonraki = uygula(taslak, "oturum", "2026-11-23");
    expect(sonraki.oneri).toBeUndefined();
    expect(sonraki.paragraflar.find((p) => p.id === "a1")?.metin).toBe("Kısa talimat");
    expect(sonraki.surumler[0]).toMatchObject({ no: 2, ne: "Madde değişti" });
  });

  it("points a later suggestion at the named paragraph", () => {
    const taslak = oneriKoy(kagitKur("b1", DAVA, "Dava dilekçesi", "", "2026-11-23", "oturum"), "Sonuç cümlesi değişsin");
    expect(taslak.oneri?.paragrafId).toBe("sonuc");
    expect(alanlar(kagitKur("b1", DAVA, "Dava dilekçesi", "", "2026-11-23", "oturum"))).toEqual(["açıklama", "ilgili tarih", "hukuki sebepler", "deliller", "sonuç ve istem"]);
  });

  it("filling a gap keeps the marks around it; applying an Agent proposal drops the marks of that paragraph only", () => {
    const bas = { id: "x", rol: "govde" as const, metin: "Tarih [DOLDURULACAK: t] sonra", parcalar: [{ metin: "Tarih ", k: true as const }, { metin: "[DOLDURULACAK: t] sonra" }] };
    const diger = { id: "y", rol: "govde" as const, metin: "kalın", parcalar: [{ metin: "kalın", k: true as const }] };
    const t = { ...kagitKur("b1", DAVA, "Boş sayfa", "", "2026-11-23", "oturum"), paragraflar: [bas, diger] };
    const dolu = alanUygula(t, { t: "01.01.2026" }, "oturum", "2026-11-23");
    expect(dolu.paragraflar[0]).toMatchObject({ metin: "Tarih 01.01.2026 sonra", parcalar: [{ metin: "Tarih ", k: true }, { metin: "01.01.2026 sonra" }] });
    expect(dolu.paragraflar[1]).toBe(diger);
    const onerili = { ...t, oneri: { paragrafId: "x", eski: bas.metin, yeni: "Yeni metin", talimat: "" } };
    const son = uygula(onerili, "oturum", "2026-11-23");
    expect(son.paragraflar[0]).toEqual({ id: "x", rol: "govde", metin: "Yeni metin" });
    expect(son.paragraflar[1]).toBe(diger);
  });

  it("fills a gap in memory and records a send mark without filing", () => {
    const taslak = kagitKur("b1", DAVA, "Dava dilekçesi", "", "2026-11-23", "oturum");
    const dolu = alanUygula(taslak, { "ilgili tarih": "01.01.2026" }, "oturum", "2026-11-23");
    expect(dolu.paragraflar.find((p) => p.id === "a3")?.metin).toBe("3. 01.01.2026");
    expect(dolu.surumler[0]?.ne).toBe("1 alan dolduruldu");
    const isaret = gonderildiIsaretle(dolu, "UYAP", "2026-11-23", "2026-11-23", "oturum");
    expect(isaret.ok).toBe(true);
    if (!isaret.ok) return;
    expect(isaret.deger.gonderim).toEqual({ kanal: "UYAP", tarih: "2026-11-23" });
    expect(isaret.deger.surumler[0]?.ne).toContain("İşaret");
    expect(isaret.deger.surumler[0]?.ne).not.toContain("başvuru");
    expect(gonderildiIsaretle(dolu, "Posta", "2026-11-23", "2026-11-23", "oturum").ok).toBe(false);
  });
});

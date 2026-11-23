import { describe, expect, it } from "vitest";
import { driveSahte } from "../google/drive.sahte";
import { SAHTE_DOSYA } from "../oturum/sahteOfis";
import { kur } from "../oturum/sahteKur";
import { belgeKlasoru, belgeyiDriveKaydet } from "./belgeDrive";

const P = [{ metin: "DAVACI : Kurgu Ltd" }, { metin: "Dava haksızdır." }];
const satirlar = (s: { hucreler(d: string, t: string): unknown }) => (s.hucreler(SAHTE_DOSYA.uygulama ?? "", "BELGE KAYITLARI") as string[][]).slice(1);

describe("belgeyiDriveKaydet", () => {
  it("the file goes to Drive first, then one row records it; the file name follows the rules", async () => {
    const { o, sheets } = await kur();
    const drive = driveSahte();
    drive.klasorKur("klasor-1");
    await o.komut("ayarYaz", { komutId: "a1", anahtar: "driveYerleri", deger: JSON.stringify({ dosyasiz: "klasor-1" }) });
    const r = await belgeyiDriveKaydet({ drive, oturum: o, paragraflar: P, bicim: "docx", baslik: "Cevap dilekçesi", surum: 1, tarih: "2026-11-23", tur: "dilekçe" });
    expect(r.ok).toBe(true);
    expect(r.ok && r.deger.ad).toBe("2026-11-23 Cevap dilekçesi v1.docx");
    expect(drive.ogeler().filter((x) => x.mime !== "application/vnd.google-apps.folder")).toHaveLength(1);
    const s = satirlar(sheets);
    expect(s).toHaveLength(1);
    expect(s[0]?.join("|")).toContain("2026-11-23 Cevap dilekçesi v1.docx");
    expect(r.ok && r.deger.kayitNo).toMatch(/^BK-/);
  });

  it("no folder: nothing is uploaded and nothing is recorded", async () => {
    const { o, sheets } = await kur();
    const drive = driveSahte();
    const r = await belgeyiDriveKaydet({ drive, oturum: o, paragraflar: P, bicim: "docx", baslik: "x", surum: 1, tarih: "2026-11-23" });
    expect(r).toMatchObject({ ok: false, kod: "klasor_yok" });
    expect(satirlar(sheets)).toHaveLength(0);
  });

  it("Drive unreachable: the draft is not recorded as saved", async () => {
    const { o, sheets } = await kur();
    const drive = driveSahte();
    drive.klasorKur("k");
    await o.komut("ayarYaz", { komutId: "a1", anahtar: "driveYerleri", deger: JSON.stringify({ dosyasiz: "k" }) });
    drive.hataVer("baglanti_yok");
    expect(await belgeyiDriveKaydet({ drive, oturum: o, paragraflar: P, bicim: "udf", baslik: "x", surum: 1, tarih: "2026-11-23" })).toMatchObject({ ok: false, kod: "baglanti_yok" });
    expect(satirlar(sheets)).toHaveLength(0);
  });

  it("PDF is refused before any upload", async () => {
    const { o } = await kur();
    const drive = driveSahte();
    expect(await belgeyiDriveKaydet({ drive, oturum: o, paragraflar: P, bicim: "pdf", baslik: "x", surum: 1, tarih: "2026-11-23" })).toMatchObject({ ok: false, kod: "bicim_yok" });
    expect(drive.ogeler()).toHaveLength(0);
  });

  it("belgeKlasoru: the dosya's own folder, empty for an unknown dosya", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    expect(m && belgeKlasoru(m, "D-9999")).toBe("");
  });
});

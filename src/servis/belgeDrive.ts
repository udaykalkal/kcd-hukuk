import { belgeOzu } from "./belgeOzu";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { DrivePlug } from "../google/drive";
import { driveDosyaAdi } from "../alan/belge/liste";
import type { Paragraf } from "../alan/belge/rol";
import type { Magaza } from "../oturum/baglan";
import type { Oturum } from "../oturum/oturum";
import { TUR } from "../sema/tur";
import { disaAktar, type Antet, type Bicim } from "./disaAktar";

const MIME: Record<string, string> = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", udf: "application/octet-stream", pdf: "application/pdf" };

/** The Drive folder a document goes to: the dosya's own folder, else the "dosyasız" place of the office (K-190, Q-40). */
export function belgeKlasoru(m: Magaza, dosya?: string): string {
  if (dosya) {
    for (const t of Object.values(m.dosyalar.dosya?.tablolar ?? [])) {
      if (!t.okuma) continue;
      const k = t.okuma.kayitlar.find((x) => x.kayitNo.toUpperCase() === dosya.toUpperCase());
      if (k) return (k.alanlar.drive?.ham ?? "").trim();
    }
    return "";
  }
  const y = m.baglanti?.ayarlar.driveYerleri;
  return y && typeof y === "object" && typeof (y as Record<string, unknown>).dosyasiz === "string" ? String((y as Record<string, unknown>).dosyasiz) : "";
}

export interface BelgeKaydetIstegi {
  drive: DrivePlug;
  oturum: Pick<Oturum, "komut" | "komutNo" | "al">;
  paragraflar: readonly Paragraf[];
  bicim: Bicim;
  baslik: string;
  surum: number;
  tarih: string;
  muvekkil?: string;
  esas?: string;
  dosya?: string;
  tur?: string;
  antet?: Antet;
  /** Already rendered and validated native template bytes. */
  asilBayt?: Uint8Array;
}

/**
 * "Drive'a kaydet": the file is made and uploaded FIRST; only a successful upload is recorded in BELGE KAYITLARI. A
 * failed upload runs no command and the draft stays where it is (K-188). The Drive file is never deleted here (K-195).
 */
export async function belgeyiDriveKaydet(g: BelgeKaydetIstegi): Promise<Sonuc<{ id:string; oz:string; url: string; ad: string; kayitNo: string | null }>> {
  const m = g.oturum.al().magaza;
  if (!m) return red("bagli_degil");
  const bayt = g.asilBayt ? tamam(g.asilBayt) : disaAktar(g.paragraflar, g.bicim, g.antet);
  if (!bayt.ok) return bayt;
  const ad = driveDosyaAdi({ tarih: g.tarih, ...(g.muvekkil ? { muvekkil: g.muvekkil } : {}), ...(g.esas ? { esas: g.esas } : {}), baslik: g.baslik, surum: g.surum, uzanti: g.bicim });
  const oz = await belgeOzu(bayt.deger);
  const y = await g.drive.yukle({ ad, ust: belgeKlasoru(m, g.dosya), bayt: bayt.deger, mime: MIME[g.bicim] ?? "application/octet-stream" });
  if (!y.ok) return y;
  const k = await g.oturum.komut("belgeKaydet", { komutId: g.oturum.komutNo(), ad, driveId: y.deger.id, ...(g.dosya ? { dosya: g.dosya } : {}), ...(g.tur ? { tur: g.tur } : {}) });
  if (k.yanit.durum === "reddedildi") return red(k.yanit.kod, k.yanit.p);
  const kayit = g.oturum.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === TUR.belge)?.okuma?.kayitlar.find((x) => (x.alanlar.belge?.ham ?? "") === y.deger.id);
  return tamam({ id:y.deger.id, oz, url: y.deger.url, ad, kayitNo: kayit?.kayitNo ?? null });
}

import { driveDosyaAdi } from "../alan/belge/liste";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Magaza } from "../oturum/baglan";
import type { Oturum } from "../oturum/oturum";
import { belgeKlasoru } from "./belgeDrive";

/** The folder of the receipts inside a case's (or a client's) Drive folder. */
export const MAKBUZ_KLASORU = "Makbuzlar";

/** Where the receipt of an expense goes: the case's own folder, else the client's (no case, or a case without a folder); "" when neither has one. */
export function makbuzYeri(m: Magaza, muvekkil: string, dosya?: string): string {
  const dosyaninki = dosya ? belgeKlasoru(m, dosya) : "";
  if (dosyaninki) return dosyaninki;
  for (const t of Object.values(m.dosyalar.muvekkil?.tablolar ?? [])) {
    const k = t.okuma?.kayitlar.find((x) => x.kayitNo.toUpperCase() === muvekkil.toUpperCase());
    if (k) return (k.alanlar.drive?.ham ?? "").trim();
  }
  return "";
}

const MIME: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", udf: "application/octet-stream" };

/**
 * The receipt of an expense put into "Makbuzlar" as a NEW file, named by the day and what the lawyer's file was called.
 * Nothing in Drive is replaced or removed; the answer is the address the expense row keeps.
 */
export async function makbuzuSakla(g: { oturum: Pick<Oturum, "belgeKlasorAc" | "drive">; ust: string; gun: string; dosyaAdi: string; bayt: Uint8Array }): Promise<Sonuc<{ ad: string; adres: string }>> {
  if (g.bayt.length === 0) return red("belge_bos");
  const drive = await g.oturum.drive();
  if (!drive) return red("bagli_degil");
  const klasor = await g.oturum.belgeKlasorAc({ ust: g.ust, ad: MAKBUZ_KLASORU });
  if (!klasor.ok) return klasor;
  const uzanti = /\.([a-z0-9]{1,5})$/i.exec(g.dosyaAdi)?.[1]?.toLowerCase() ?? "pdf";
  const ad = driveDosyaAdi({ tarih: g.gun, baslik: `Makbuz ${g.dosyaAdi.replace(/\.[a-z0-9]{1,5}$/i, "")}`, surum: 1, uzanti });
  const y = await drive.yukle({ ad, ust: klasor.deger.id, bayt: g.bayt, mime: MIME[uzanti] ?? "application/octet-stream" });
  return y.ok ? tamam({ ad: y.deger.ad, adres: y.deger.url }) : y;
}

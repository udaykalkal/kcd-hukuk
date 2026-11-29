import { kayitAnahtari } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { uygulamaDiliVar } from "../gizlilik/denet";
import type { IstekDosya } from "../gizlilik/hazirla";
import { kapaliDurum } from "../alan/sure/is";
import { dosyaBul, metin, type DosyaDeposu, type Tablo } from "../alan/dosya/depo";
import type { GmailPlug } from "../google/gmail";

const SURE_AZAMI = 8;
const DURUSMA_AZAMI = 5;

const tarihi = (v: unknown): string => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

/**
 * What the model may know of a dosya: a whitelist. No money field of the record and no identity
 * number is ever copied; open süreler dated today or later (nearest 8) and hearings dated today or later with no result
 * (nearest 5). An unknown dosya, or none, is the office-wide request `{}`.
 */
export function asistanBaglami(depo: DosyaDeposu, sureler: Pick<Tablo, "kayitlar"> | undefined, bugun: string, dosya?: string): { dosya?: IstekDosya } {
  if (!dosya) return {};
  const b = dosyaBul(depo, dosya);
  if (!b) return {};
  const no = b.kayit.kayitNo;
  const ad = (alan: string): string => metin(b.kayit, alan).trim();
  const s = (sureler?.kayitlar ?? [])
    .filter((k) => kayitAnahtari(metin(k, "dosyaNo")) === kayitAnahtari(no) && !kapaliDurum(metin(k, "durum")) && tarihi(k.alanlar.son?.deger) >= bugun)
    .map((k) => ({ baslik: metin(k, "tur").trim(), tarih: tarihi(k.alanlar.son?.deger) }))
    .sort((x, y) => x.tarih.localeCompare(y.tarih))
    .slice(0, SURE_AZAMI);
  const gecikmis = (sureler?.kayitlar ?? []).filter(k=>kayitAnahtari(metin(k,"dosyaNo"))===kayitAnahtari(no) && !kapaliDurum(metin(k,"durum")) && tarihi(k.alanlar.son?.deger) && tarihi(k.alanlar.son?.deger)<bugun).map(k=>({baslik:metin(k,"tur").trim(),tarih:tarihi(k.alanlar.son?.deger)})).sort((a,b)=>b.tarih.localeCompare(a.tarih));
  const d = (depo.durusma?.kayitlar ?? [])
    .filter((k) => kayitAnahtari(metin(k, "dosya")) === kayitAnahtari(no) && tarihi(k.alanlar.tarih?.deger) >= bugun && metin(k, "sonuc").trim() === "")
    .map((k) => {
      const saat = metin(k, "saat").trim();
      const konu = metin(k, "konu").trim();
      return { tarih: tarihi(k.alanlar.tarih?.deger), ...(saat ? { saat } : {}), ...(konu ? { konu } : {}) };
    })
    .sort((x, y) => x.tarih.localeCompare(y.tarih))
    .slice(0, DURUSMA_AZAMI);
  const alan: IstekDosya = { kayitNo: no, muvekkil: ad("muvekkil"), tur: b.tur, sureler: s, durusmalar: d,...(gecikmis.length ? {gecikmis} : {}) };
  for (const [anahtar, a] of [["sifat", "sifat"], ["karsi", "karsi"], ["mahkeme", "merci"], ["esas", "esas"], ["konu", "konu"], ["durum", "durum"]] as const) if (ad(a)) alan[anahtar] = ad(a);
  return { dosya: alan };
}

/**
 * A draft for a client: refused before the plug when the text carries the program's own words (kayıt nos, "Onay
 * bekliyor" …, K-228). The plug can only make a draft; nothing here sends.
 */
export async function musteriTaslagi(gmail: GmailPlug, g: { kime?: string; konu: string; metin: string }): Promise<Sonuc<{ taslakId: string }>> {
  const liste = uygulamaDiliVar(`${g.konu}\n${g.metin}`);
  if (liste.length > 0) return red("uygulama_dili", { liste: liste.join(", ") });
  const r = await gmail.taslakOlustur(g);
  return r.ok ? tamam(r.deger) : r;
}

import { kayitAnahtari } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { uygulamaDiliVar } from "../gizlilik/denet";
import type { IstekDosya } from "../gizlilik/hazirla";
import { kapaliDurum } from "../alan/sure/is";
import { durumKat } from "../alan/kayit/kural";
import type { OkunanKayit } from "../veri/oku";
import { baglantilar, dosyaBul, metin, muvekkilBul, type DosyaDeposu, type Tablo } from "../alan/dosya/depo";
import type { GmailPlug } from "../google/gmail";

const SURE_AZAMI = 8;
const DURUSMA_AZAMI = 5;
const GECMIS_DURUSMA_AZAMI = 3;
// client-facing jobs get shorter lists (02-ASISTAN.md section 8)
const DIS_SURE_AZAMI = 5;
const DIS_DURUSMA_AZAMI = 3;
const DIS_GECMIS_DURUSMA_AZAMI = 2;
const OZET_AZAMI = 2_000;
const NOT_SAYISI = 5;
const NOT_AZAMI = 300;
const GOREV_SAYISI = 5;
const GOREV_AZAMI = 200;
const KLASOR_AZAMI = 25;

const tarihi = (v: unknown): string => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const trGun = (iso: string): string => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso.trim());

/** What the caller adds to the picture of a file: the folder list is read by the caller, never here; the notes may come from the office's notes tab. */
export interface BaglamSecenek {
  /** A client-facing job (client e-mail, status report, client report): no summary, notes, tasks, folder list or internal code, shorter lists. */
  disMetin?: boolean;
  /** Names (and dates) of the files in the dosya's folder, two levels deep, as the caller found them. Content is never part of it. */
  klasor?: readonly { ad: string; tarih?: string }[];
  /** The latest notes of the office on this dosya, oldest first. Absent: the lines of the record's own NOTLAR field. */
  notlar?: readonly string[];
}

/**
 * What the model may know of a dosya: a whitelist (02-ASISTAN.md section 8). No money field of the record and no identity number
 * is ever copied. Always: the record's identity (kind, court, number, client, side, other side, case type, subject, status, stage),
 * open süreler (every overdue one and the nearest 8; a client-facing job the nearest 5) and hearings (the next 5 and the last 3 with
 * their result; client-facing 3 and 2). An internal job also gets the saved summary (2,000 characters), the last five notes (300
 * each), five open tasks and the folder list (25 names with dates). Nothing of another file. An unknown dosya, or none, is `{}`.
 */
export function asistanBaglami(depo: DosyaDeposu, sureler: Pick<Tablo, "kayitlar"> | undefined, bugun: string, dosya?: string, secenek: BaglamSecenek = {}): { dosya?: IstekDosya } {
  if (!dosya) return {};
  const b = dosyaBul(depo, dosya);
  if (!b) return {};
  const dis = secenek.disMetin === true;
  const no = b.kayit.kayitNo;
  const benim = (deger: string): boolean => kayitAnahtari(deger) === kayitAnahtari(no);
  const ad = (alan: string): string => metin(b.kayit, alan).trim();
  const sureSatiri = (k: OkunanKayit) => ({ baslik: metin(k, "tur").trim(), tarih: tarihi(k.alanlar.son?.deger) });
  const acikSureler = (sureler?.kayitlar ?? []).filter((k) => benim(metin(k, "dosyaNo")) && !kapaliDurum(metin(k, "durum")));
  const s = acikSureler
    .filter((k) => tarihi(k.alanlar.son?.deger) >= bugun)
    .map(sureSatiri)
    .sort((x, y) => x.tarih.localeCompare(y.tarih))
    .slice(0, dis ? DIS_SURE_AZAMI : SURE_AZAMI);
  const gecikmis = dis ? [] : acikSureler.filter((k) => tarihi(k.alanlar.son?.deger) !== "" && tarihi(k.alanlar.son?.deger) < bugun).map(sureSatiri).sort((x, y) => y.tarih.localeCompare(x.tarih));
  const durusmaSatirlari = [...(depo.durusma?.kayitlar ?? []), ...depo.biten.flatMap((t) => t.tablo.kayitlar)].filter((k) => benim(metin(k, "dosya")));
  const d = durusmaSatirlari
    .filter((k) => tarihi(k.alanlar.tarih?.deger) >= bugun && metin(k, "sonuc").trim() === "")
    .map((k) => {
      const saat = metin(k, "saat").trim();
      const konu = metin(k, "konu").trim();
      return { tarih: tarihi(k.alanlar.tarih?.deger), ...(saat ? { saat } : {}), ...(konu ? { konu } : {}) };
    })
    .sort((x, y) => x.tarih.localeCompare(y.tarih))
    .slice(0, dis ? DIS_DURUSMA_AZAMI : DURUSMA_AZAMI);
  const gecmis = durusmaSatirlari
    .filter((k) => tarihi(k.alanlar.tarih?.deger) !== "" && tarihi(k.alanlar.tarih?.deger) < bugun && metin(k, "sonuc").trim() !== "")
    .map((k) => ({ tarih: tarihi(k.alanlar.tarih?.deger), sonuc: metin(k, "sonuc").trim() }))
    .sort((x, y) => y.tarih.localeCompare(x.tarih))
    .slice(0, dis ? DIS_GECMIS_DURUSMA_AZAMI : GECMIS_DURUSMA_AZAMI);
  const alan: IstekDosya = { muvekkil: ad("muvekkil"), tur: b.tur, sureler: s, durusmalar: d, ...(gecikmis.length ? { gecikmis } : {}), ...(gecmis.length ? { gecmisDurusmalar: gecmis } : {}) };
  // the client's contact person: only so that "Adları gizle" knows the name (the gate never writes it into a request)
  const muvekkilKaydi = muvekkilBul(depo, baglantilar(b.kayit, "muvekkilNo")[0] ?? "");
  const yetkili = muvekkilKaydi ? metin(muvekkilKaydi, "yetkili") : "";
  if (yetkili) alan.yetkili = yetkili;
  if (!dis) alan.kayitNo = no;
  // the case type and the subject text are two fields: a dava has both (DAVA TÜRÜ, DAVA KONUSU), a soruşturma only the subject, the others only a type
  const konu = ad("konu");
  const tur = b.tur === "dava" ? ad("davaTuru") : b.tur === "sorusturma" ? "" : konu;
  const konuMetni = b.tur === "dava" || b.tur === "sorusturma" ? konu : "";
  for (const [anahtar, deger] of [["sifat", ad("sifat")], ["karsi", ad("karsi")], ["mahkeme", ad("merci")], ["esas", ad("esas")], ["konu", tur], ["konuMetni", konuMetni], ["durum", ad("durum")], ["asama", ad("asama")]] as const) if (deger) alan[anahtar] = deger;
  if (dis) return { dosya: alan };

  const ozetSatiri = (depo.kayitTablolari.ozet?.kayitlar ?? []).find((k) => benim(metin(k, "dosyaNo")));
  const ozet = ozetSatiri ? metin(ozetSatiri, "ozet").trim().slice(0, OZET_AZAMI) : "";
  if (ozet) alan.ozet = ozet;
  // the record's own note field and the file's notes list, the newest last (2.22.4: the list used to be left out or to replace the field)
  const notHam = [...new Set([...ad("not").split(/\r?\n/), ...(secenek.notlar ?? [])])];
  const notlar = notHam.map((n) => n.trim()).filter(Boolean).slice(-NOT_SAYISI).map((n) => n.slice(0, NOT_AZAMI));
  if (notlar.length) alan.notlar = notlar;
  const gorevler = (depo.kayitTablolari.gorev?.kayitlar ?? [])
    .filter((k) => benim(metin(k, "dosyaNo")) && durumKat(metin(k, "durum")) === "acik" && metin(k, "gorev").trim() !== "")
    .map((k) => ({ metin: metin(k, "gorev").trim().slice(0, GOREV_AZAMI), son: tarihi(k.alanlar.son?.deger) }))
    .sort((x, y) => (x.son || "9999").localeCompare(y.son || "9999"))
    .slice(0, GOREV_SAYISI)
    .map((g) => (g.son ? `${g.metin} · son gün ${trGun(g.son)}` : g.metin));
  if (gorevler.length) alan.gorevler = gorevler;
  const klasor = (secenek.klasor ?? []).filter((k) => k.ad.trim() !== "").slice(0, KLASOR_AZAMI).map((k) => (k.tarih?.trim() ? `${k.ad.trim()} · ${trGun(k.tarih)}` : k.ad.trim()));
  if (klasor.length) alan.klasorEnvanteri = klasor;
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

/**
 * "yarına görev ekle: müvekkili ara", "15 Aralık duruşma ekle", "2500 TL harç masrafı ekle": a sentence that asks for a record.
 * The program only opens that record's form with what the sentence says; nothing is written until the lawyer saves it, and no
 * deadline is ever computed from a sentence. Pure.
 */
import { katla } from "../../cekirdek/katla";
import { saatOku, tarihOku } from "../../cekirdek/tarih";
import { tebligGunuMu } from "./tebligGunu";

export type KayitKalemi = "Duruşma" | "Süre" | "Görev" | "Toplantı" | "Masraf" | "Tahsilat" | "Not" | "Müvekkil" | "Dosya";

export interface KayitIstegi {
  kalem: KayitKalemi;
  /** What follows the colon, as typed. */
  metin?: string;
  /** "2026-12-15". */
  tarih?: string;
  saat?: string;
  tutar?: string;
  aciklama?: string;
}

/** A command longer than this is a text, not a command. */
const KOMUT_AZAMI = 160;

const AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
const GUNLER = ["pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi", "pazar"];
const EKI = "(?: ?['’]?(?:da|de|ta|te|ya|ye|a|e)(?![a-z]))?";

const SAAT = [new RegExp(`(?<![a-z])saat (\\d{1,2})(?:[:.](\\d{2}))?${EKI}`), new RegExp(`(?<![\\d.])(\\d{1,2}):(\\d{2})${EKI}`)];
const SAYILI_GUN = new RegExp(`(?<![\\d.,])(\\d{1,2})[./](\\d{1,2})[./](\\d{4}|\\d{2})(?!\\d)${EKI}`);
const AY_ADLI_GUN = new RegExp(`(?<!\\d)(\\d{1,2}) (${AYLAR.join("|")})(?:['’]?(?:ta|te|da|de|a|e)(?![a-z]))?(?: (\\d{4}))?`);
const YAKIN_GUN = /(?<![a-z])(bugun|yarin)(?:a|e|ki)?(?![a-z])/;
const DUN = /(?<![a-z])dun(?:ku)?(?![a-z])/;
const HAFTA_GUNU = /(?<![a-z])(?:(?:haftaya|gelecek hafta|onumuzdeki) )?(pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)(?:ye|ya| gunune| gunu)?(?![a-z])/;
const GUN_SONRA = /(?<!\d)(\d{1,3}) gun sonra(?:ya|ki)?(?![a-z])/;
const HAFTAYA = /(?<![a-z])haftaya(?![a-z])/;
const TUTAR = /(?:(?<![\d.,])(\d[\d.]*(?:,\d{1,2})?) ?(?:tl|₺|lira)(?:lik)?|(?:tl|₺) ?(\d[\d.]*(?:,\d{1,2})?))(?![a-z])/;

/** The command must end the sentence: "ekleyelim mi", "eklenir" and "ekleme" are not commands. */
const FIIL = "(?:ekle(?:yin|yiniz|yelim|sene|r misin(?:iz)?|yebilir misin(?:iz)?)?|kaydet(?:in|elim|sene)?|kaydeder misin(?:iz)?|olustur(?:un|alim|ur musun(?:uz)?)?|girin|gir|girer misin(?:iz)?|ac(?:in|alim|ar misin(?:iz)?)?|al(?:in|ir misin(?:iz)?)?)(?: lutfen)?$";
const SONDA_FIIL = new RegExp(`(?<![a-z])${FIIL}`);

/** Words of a paper: a sentence that has one asks for a change of a text, not for a record. */
const KAGIT = /(?<![a-z])(?:dilekce|belge(?!ler)|taslag|taslak|metn|metin|paragraf|bolum|cumle|madde|baslig|baslik|sozlesme|ihtar|protokol|tutanak|tutanag|zapt|zabit|karar|talebi|talep|sonuc|layiha|itiraz|savunma|defi(?![a-z])|iddia)/;
/** Narrow 2.35 Y3 exception: ends with "takvime ekle/kaydet" for a calendar item, and names no paper as the target. */
const TAKVIME_SON = /(?<![a-z])takvime (?:ekle(?:yin|yiniz|yelim|sene|r misin(?:iz)?|yebilir misin(?:iz)?)?|kaydet(?:in|elim|sene)?|kaydeder misin(?:iz)?)(?: lutfen)?$/;
const KAGIT_HEDEF = /(?<![a-z])(?:dilekce(?:si|mi|yi)?[ny]?[ae]|bolum(?:u)?ne|metne|metnine|ihtarname(?:si)?[ny]?e|taslaga|taslagina|belge(?:si)?[ny]?e|sozlesme(?:si)?[ny]?e|paragrafa|paragrafina|madde(?:si)?[ny]?e|kismina)(?![a-z])/;
const TAKVIM_KALEMI = new Set<KayitKalemi>(["Süre", "Duruşma", "Toplantı", "Görev"]);

const KALEMLER: readonly [KayitKalemi, RegExp][] = [
  ["Duruşma", /(?<![a-z])durusma(?!li)[a-z]*/g],
  ["Görev", /(?<![a-z])gorev(?!li)[a-z]*/g],
  ["Toplantı", /(?<![a-z])toplanti[a-z]*/g],
  // "yargılama giderleri", "masraflar": the words of a petition, not one expense
  ["Masraf", /(?<![a-z])(?:masraf(?!lar)|gider(?!im|ler)|harcama(?!lar))[a-z]*/g],
  ["Tahsilat", /(?<![a-z])tahsilat[a-z]*/g],
  ["Not", /(?<![a-z])not(?:u|um|umu|unu)?(?![a-z])/g],
  ["Müvekkil", /(?<![a-z])muvekkili?(?![a-z])/g],
  // "7 günlük süre", "ek süre": a term written into a text
  ["Süre", /(?<![a-z])(?<!(?:gunluk|haftalik|aylik|yillik|(?<![a-z])ek) )sure(?:si|sini|yi)?(?![a-z])/g],
  ["Dosya", /(?<![a-z])yeni(?: bir)? dosya(?![a-z])/g],
];

const MASRAF_TURU = /(harç|posta|tebligat|yol|bilirkişi|keşif|vekalet|vekâlet|noter|fotokopi|tercüme|ulaşım|konaklama)\s+(?:masraf|gider)/iu;

function gunEkle(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Monday. */
const haftaninGunu = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Nearest valid occurrence (last year, this year, or next year) to `bugun` (2.35 Y3, for Masraf and Tahsilat). */
function enYakinGun(gun: string, ayNo: number, bugun: string): string | undefined {
  const yil = Number(bugun.slice(0, 4));
  const hedef = Date.parse(`${bugun}T00:00:00Z`);
  let enIyi: { iso: string; fark: number } | undefined;
  for (const y of [yil - 1, yil, yil + 1]) {
    const t = tarihOku(`${gun}.${ayNo}.${y}`);
    if (!t.ok) continue;
    const iso = t.deger as string;
    const fark = Math.abs(Date.parse(`${iso}T00:00:00Z`) - hedef);
    if (!enIyi || fark < enIyi.fark) enIyi = { iso, fark };
  }
  return enIyi?.iso;
}

/** The day a command names, and the command without those words. A day that cannot be is left out. */
function gunOku(s: string, bugun: string, gecmisOlur = false): { tarih?: string; kalan: string } {
  const sil = (m: RegExpExecArray) => `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
  const say = SAYILI_GUN.exec(s);
  if (say) {
    const t = tarihOku(`${say[1]}.${say[2]}.${say[3]}`);
    return { ...(t.ok ? { tarih: t.deger as string } : {}), kalan: sil(say) };
  }
  const ay = AY_ADLI_GUN.exec(s);
  if (ay) {
    const ayNo = AYLAR.indexOf(ay[2] as string) + 1;
    if (!ay[3] && bugun && gecmisOlur) {
      const yakin = enYakinGun(ay[1] as string, ayNo, bugun);
      return { ...(yakin ? { tarih: yakin } : {}), kalan: sil(ay) };
    }
    const yaz = (yil: number) => tarihOku(`${ay[1]}.${ayNo}.${yil}`);
    let t = yaz(ay[3] ? Number(ay[3]) : Number(bugun.slice(0, 4)));
    // a day and a month without a year mean the next time that day comes
    if (!ay[3] && t.ok && (t.deger as string) < bugun) t = yaz(Number(bugun.slice(0, 4)) + 1);
    return { ...(t.ok && bugun ? { tarih: t.deger as string } : {}), kalan: sil(ay) };
  }
  if (!bugun) return { kalan: s };
  if (gecmisOlur) {
    const dun = DUN.exec(s);
    if (dun) return { tarih: gunEkle(bugun, -1), kalan: sil(dun) };
  }
  const yakin = YAKIN_GUN.exec(s);
  if (yakin) return { tarih: gunEkle(bugun, yakin[1] === "yarin" ? 1 : 0), kalan: sil(yakin) };
  const gun = HAFTA_GUNU.exec(s);
  if (gun) {
    const fark = (GUNLER.indexOf(gun[1] as string) - haftaninGunu(bugun) + 7) % 7;
    return { tarih: gunEkle(bugun, fark || 7), kalan: sil(gun) };
  }
  const sonra = GUN_SONRA.exec(s);
  if (sonra) return { tarih: gunEkle(bugun, Number(sonra[1])), kalan: sil(sonra) };
  const hafta = HAFTAYA.exec(s);
  if (hafta) return { tarih: gunEkle(bugun, 7), kalan: sil(hafta) };
  return { kalan: s };
}

function saatBul(s: string): { saat?: string; kalan: string } {
  for (const r of SAAT) {
    const m = r.exec(s);
    if (!m) continue;
    const t = saatOku(`${m[1]}:${m[2] ?? "00"}`);
    if (t.ok) return { saat: t.deger, kalan: `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}` };
  }
  return { kalan: s };
}

export function kayitAnla(yazi: string, bugun = ""): KayitIstegi | null {
  // "saat 10:00" is not the colon that starts the content
  const iki = /:(?!\d)/.exec(yazi);
  const komut = (iki ? yazi.slice(0, iki.index) : yazi).trim();
  const icerik = iki ? yazi.slice(iki.index + 1).trim() : "";
  if (!komut || komut.length > KOMUT_AZAMI || komut.includes("\n") || komut.split(/[.!?]+(?=\s)/).filter((c) => c.trim()).length > 1) return null;
  const katli = katla(komut);
  const tutarli = TUTAR.exec(katli);
  const tutarsiz = tutarli ? `${katli.slice(0, tutarli.index)} ${katli.slice(tutarli.index + tutarli[0].length)}` : katli;
  const zaman = saatBul(tutarsiz);
  const gun = gunOku(zaman.kalan, bugun);
  const s = gun.kalan.replace(/[^a-z0-9]+/g, " ").trim();
  const fiil = SONDA_FIIL.exec(s);
  if (!fiil || /(?:alim|elim) m[iu](?![a-z])/.test(s)) return null;
  // the record named nearest the command is the one asked for ("duruşma notu ekle" is a note)
  let bulunan: { kalem: KayitKalemi; son: number } | null = null;
  for (const [kalem, r] of KALEMLER) {
    for (const m of s.matchAll(r)) {
      const son = m.index + m[0].length;
      if (son <= fiil.index + 1 && (!bulunan || son > bulunan.son)) bulunan = { kalem, son };
    }
  }
  if (!bulunan) return null;
  if (KAGIT.test(s) && !(TAKVIME_SON.test(s) && TAKVIM_KALEMI.has(bulunan.kalem) && !KAGIT_HEDEF.test(s))) return null;
  const arada = s.slice(bulunan.son, fiil.index).split(" ").filter(Boolean);
  if (arada.length > 3 || arada.includes("icin")) return null;
  // "müvekkil bilgilerini ekle" adds something about the client, not a client; the same for a note
  if ((bulunan.kalem === "Müvekkil" || bulunan.kalem === "Not") && arada.some((x) => x !== "olarak")) return null;
  // "al" is a command only in "not al"
  if (/^al/.test(fiil[0]) && bulunan.kalem !== "Not") return null;
  const kalem = bulunan.kalem;
  // money was spent or taken, and a paper was served, on a day near today; everything else is ahead
  const olmus = kalem === "Masraf" || kalem === "Tahsilat" || (kalem === "Süre" && tebligGunuMu(yazi));
  const tarih = olmus ? gunOku(zaman.kalan, bugun, true).tarih : gun.tarih;
  const turu = kalem === "Masraf" ? MASRAF_TURU.exec(komut)?.[1]?.toLocaleLowerCase("tr") : undefined;
  const aciklama = turu ? `${turu} masrafı` : kalem === "Masraf" ? icerik : "";
  const tutar = kalem === "Masraf" || kalem === "Tahsilat" ? (tutarli?.[1] ?? tutarli?.[2]) : undefined;
  return {
    kalem,
    ...(icerik && kalem !== "Masraf" ? { metin: icerik } : {}),
    ...(tarih ? { tarih } : {}),
    ...(zaman.saat ? { saat: zaman.saat } : {}),
    ...(tutar ? { tutar } : {}),
    ...(aciklama ? { aciklama } : {}),
  };
}

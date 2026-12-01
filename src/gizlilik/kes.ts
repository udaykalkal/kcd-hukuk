import { katla } from "../cekirdek/katla";

/**
 * The budget of document text in one request and the cut of a text that does not fit (02-ASISTAN.md section 7).
 * No ticked document is dropped: short ones go whole, the long ones share what is left by legal weight, and a long text keeps
 * its beginning, the middle paragraphs that matter and its end (the ruling of a judgment is at the end). Pure.
 */

const ARA_BOLUM = (n: number): string => `[… orta bölümden ${n} karakter kısaltıldı …]`;
const PARCA_AZAMI = 2_500;
const TARIH = /\d{1,2}[./]\d{1,2}[./]\d{4}/;
const YAPI_BASLIGI = /^(?:GEREKÇE|HÜKÜM|SONUÇ|DELİLLER|DEĞERLENDİRME|TESPİT|MADDE\s+\d+|KARAR)/iu;
/** Words of a question that say nothing about what to look for. */
const DURAK = new Set(["nedir", "midir", "hangi", "nasil", "neden", "icin", "olan", "olarak", "gibi", "kadar", "sonra", "onceki", "hakkinda", "ilgili", "bana", "bunu", "soyle", "yazin", "bulun", "nerede", "gecer", "geciyor", "varmi", "belge", "belgede", "belgeler", "dosya", "dosyada"]);

/** What the job needs the cut to protect: every date for "Tarih ve süreleri çıkar", the paragraphs with the question's words for "Belgelerde ara". */
export function kesSecenegi(is: string): KesSecenek {
  return { tarihleriKoru: is === "takvim", kelimeleriKoru: is === "arastir" };
}

export interface KesSecenek {
  /** Paragraphs that carry a date are kept first ("Tarih ve süreleri çıkar"). */
  tarihleriKoru?: boolean;
  /** Paragraphs that carry a word of the question are kept first ("Belgelerde ara"). */
  kelimeleriKoru?: boolean;
}

const BOS_DEGIL_AZ = 20;
const harfSayisi = (t: string): number => t.replace(/\s/g, "").length;

/**
 * The beginning or the end of a text is cut at a character, not at a paragraph. When the cut falls inside a paragraph and the
 * piece left on this side is a fragment (under 20 characters that are not blank, a lone full stop after the cut), it is dropped.
 */
function kesikUcuTemizle(parca: string, ortadanKesildi: boolean, taraf: "bas" | "son"): string {
  if (!ortadanKesildi) return parca;
  const ayir = parca.split(/\n{2,}/);
  if (ayir.length < 2) return parca;
  const parcacik = taraf === "bas" ? ayir[0]! : ayir[ayir.length - 1]!;
  if (harfSayisi(parcacik) >= BOS_DEGIL_AZ) return parca;
  return (taraf === "bas" ? ayir.slice(1) : ayir.slice(0, -1)).join("\n\n");
}

/** A middle part cut into pieces no longer than `PARCA_AZAMI`: blank-line paragraphs, then lines, then sentences, then plain windows. */
function parcala(orta: string): string[] {
  const cikti: string[] = [];
  for (const p of orta.split(/\n{2,}/)) {
    if (p.length <= PARCA_AZAMI) {
      cikti.push(p);
      continue;
    }
    for (const satir of p.split(/\n/)) {
      if (satir.length <= PARCA_AZAMI) {
        cikti.push(satir);
        continue;
      }
      let birikim = "";
      for (const cumle of satir.split(/(?<=[.!?;])\s+/)) {
        if (birikim && birikim.length + cumle.length + 1 > PARCA_AZAMI) {
          cikti.push(birikim);
          birikim = "";
        }
        if (cumle.length > PARCA_AZAMI) {
          for (let i = 0; i < cumle.length; i += PARCA_AZAMI) cikti.push(cumle.slice(i, i + PARCA_AZAMI));
        } else birikim = birikim ? `${birikim} ${cumle}` : cumle;
      }
      if (birikim) cikti.push(birikim);
    }
  }
  return cikti;
}

/** Keeps the beginning, the middle paragraphs that matter (structure, the question's words, dates when asked) and the end. The result never exceeds `pay`. */
export function akilliKes(metin: string, pay: number, soru = "", secenek: KesSecenek = {}): string {
  if (metin.length <= pay) return metin;
  if (pay < 1_200) return metin.slice(0, pay);
  const basPay = Math.max(Math.min(3_000, Math.floor(pay * 0.35)), Math.floor(pay * 0.3));
  const sonPay = Math.max(pay >= 15_000 ? 6_000 : Math.floor(pay * 0.4), Math.floor(pay * 0.4));
  const bas = kesikUcuTemizle(metin.slice(0, basPay), metin[basPay] !== "\n", "son");
  const son = kesikUcuTemizle(metin.slice(metin.length - sonPay), metin[metin.length - sonPay - 1] !== "\n", "bas");
  const ortaButce = pay - basPay - sonPay - 90;
  const parcalar = parcala(metin.slice(basPay, metin.length - sonPay));
  const kokler = [...new Set((katla(soru).match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !DURAK.has(w)).map((w) => w.slice(0, 5)))];
  const puanli = parcalar.map((p, i) => {
    const t = p.trim();
    const kat = katla(t);
    let puan = 0;
    if (YAPI_BASLIGI.test(t)) puan += 5;
    const tarihli = TARIH.test(t);
    if (tarihli || /\bTL\b|₺/.test(t)) puan += 1;
    if (tarihli && secenek.tarihleriKoru) puan += 20;
    for (const k of kokler) if (kat.includes(k)) puan += secenek.kelimeleriKoru ? 12 : 3;
    return { i, p, puan };
  });
  // a kept middle paragraph has at least 20 non-space characters, unless it holds what was asked for (a date, a word of the question)
  const adaylar = puanli.filter((x) => x.puan > 0 && (harfSayisi(x.p) >= BOS_DEGIL_AZ || x.puan >= 12)).sort((a, b) => b.puan - a.puan || a.i - b.i);
  const secilen: number[] = [];
  let kullanilan = 0;
  for (const a of adaylar) {
    if (kullanilan + a.p.length + 2 > ortaButce) continue;
    secilen.push(a.i);
    kullanilan += a.p.length + 2;
  }
  const kur = (): string => {
    const ayar = new Set(secilen);
    const orta: string[] = [];
    let atlanan = 0;
    parcalar.forEach((p, i) => {
      if (ayar.has(i)) {
        if (atlanan > 0) orta.push(ARA_BOLUM(atlanan));
        atlanan = 0;
        orta.push(p);
      } else atlanan += p.length + 2;
    });
    if (atlanan > 0) orta.push(ARA_BOLUM(atlanan));
    return [bas, ...orta, son].join("\n\n");
  };
  let sonuc = kur();
  // the gap notes and joins take room of their own: let go of the weakest chosen piece until it fits
  while (sonuc.length > pay && secilen.length > 0) {
    secilen.pop();
    sonuc = kur();
  }
  return sonuc.length > pay ? `${bas}\n\n${ARA_BOLUM(metin.length - basPay - sonPay)}\n\n${son}`.slice(0, pay) : sonuc;
}

/** How much a kind of paper weighs when documents share a short budget. */
export function belgeAgirligi(ad: string): number {
  const k = katla(ad);
  if (/karar|ilam|hukum|tutanak/.test(k)) return 1.4;
  if (/dilekce|bilirkisi|rapor|sozlesme|ihtar|odeme emri|iddianame/.test(k)) return 1.2;
  return 0.9;
}

/**
 * Fair water-filling budget (replaces the first-come-first-served `belgeButcesi` of `hazirla` for the gate; callers move over one by one). Short documents go whole when they fit below the fair share; the rest share what is left by legal
 * weight and are cut with `akilliKes`. A document whose share is under 500 characters (and shorter than itself) is not read: it is
 * listed in `atlanan` so the request can name it. The order of `alinan` is the order of the input.
 */
export function belgeButcesiAdil(
  belgeler: readonly { id: string; ad?: string; metin: string }[],
  toplam = 360_000,
  her = 200_000,
  soru = "",
  secenek: KesSecenek = {},
): { alinan: { id: string; metin: string; kisaltildi: boolean }[]; atlanan: string[] } {
  if (belgeler.length === 0) return { alinan: [], atlanan: [] };
  const paylar = new Map<string, number>();
  const atlanan: string[] = [];
  let kalan = toplam;
  const kucukten = [...belgeler].sort((a, b) => a.metin.length - b.metin.length);
  const buyukler: typeof kucukten = [];
  // sorted from the shortest: once one does not fit its fair share, no longer one will, so the rest all wait for the second pass
  let tasti = false;
  kucukten.forEach((b, i) => {
    const adilPay = Math.floor(kalan / Math.max(1, kucukten.length - i));
    const tavan = Math.min(her, b.metin.length);
    if (!tasti && tavan <= adilPay) {
      paylar.set(b.id, tavan);
      kalan -= tavan;
    } else {
      tasti = true;
      buyukler.push(b);
    }
  });
  const toplamAgirlik = buyukler.reduce((t, b) => t + belgeAgirligi(b.ad ?? b.id), 0) || 1;
  for (const b of buyukler) {
    const pay = Math.min(her, b.metin.length, Math.max(0, Math.floor((kalan * belgeAgirligi(b.ad ?? b.id)) / toplamAgirlik)));
    if (pay < 501 && pay < b.metin.length) atlanan.push(b.id);
    else paylar.set(b.id, pay);
  }
  const alinan = belgeler.flatMap((b) => {
    const pay = paylar.get(b.id);
    return pay === undefined ? [] : [{ id: b.id, metin: akilliKes(b.metin, pay, soru, secenek), kisaltildi: pay < b.metin.length }];
  });
  return { alinan, atlanan };
}

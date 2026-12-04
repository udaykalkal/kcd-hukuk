import { baslikNorm as kisaMetin } from "../../../cekirdek/metin";

/** What a draft says about the case it belongs to, as far as it can be read without guessing. */
export interface TaslakBilgisi {
  mahkeme?: string;
  esas?: string;
  /** The client's record, when exactly one party of the draft is a client of the office. */
  muvekkil?: string;
  karsi?: string;
  /** A name for "Yeni müvekkil": the matched party, else the first one. The person checks it. */
  ad?: string;
}

const TARAF = /^\s*(DAVACI|DAVALI|ALACAKLI|BORÇLU|MÜŞTEKİ|ŞÜPHELİ|KATILAN|SANIK|HÜKÜMLÜ|SUÇA SÜRÜKLENEN ÇOCUK|BAŞVURUCU|BAŞVURAN|KARŞI TARAF|İHTAR EDEN|MUHATAP)(?:LAR|LER)?\s*:\s*(.+)$/iu;
const MAHKEME = /(MAHKEMESİ|MÜDÜRLÜĞÜ|DAİRESİ|BAŞSAVCILIĞI|HÂKİMLİĞİ|HAKİMLİĞİ|BÜROSU)\s*(?:['’]?\s*(?:NE|NA|YE|YA))?\s*$/u;

/** "DAVACI : Ayşe Örnek (T.C. …), adres" → the name alone. */
export function taslaktanBilgi(paragraflar: readonly { rol: string; metin: string }[], muvekkiller: readonly { kayit?: string | undefined; ad?: string | undefined }[]): TaslakBilgisi {
  const dolu = (s: string) => s !== "" && !s.includes("[DOLDURULACAK");
  const cikti: TaslakBilgisi = {};
  const basliklar = paragraflar.filter((x) => x.rol === "baslik").map((x) => x.metin.trim());
  const m = basliklar.find((x) => dolu(x) && MAHKEME.test(x));
  if (m) cikti.mahkeme = m.replace(MAHKEME, "$1").trim();
  const ust = paragraflar.filter((x) => x.rol === "taraf" || x.rol === "baslik").flatMap((x) => x.metin.split("\n"));
  const esas = ust.map((x) => /ESAS(?:\s*NO)?\s*:\s*(\d{4}\/\d+)/iu.exec(x)?.[1]).find(Boolean);
  if (esas) cikti.esas = esas;
  const taraflar = ust.map((x) => TARAF.exec(x)?.[2]).map((x) => (x ?? "").split(/[,(;]|\s+T\.?C\.?\s/u)[0]?.trim() ?? "").filter(dolu);
  const eslesen = taraflar.map((ad) => ({ ad, kayit: muvekkiller.find((k) => kisaMetin(k.ad ?? "") === kisaMetin(ad))?.kayit })).filter((x) => x.kayit);
  if (eslesen.length === 1) {
    const [x] = eslesen as [{ ad: string; kayit: string }];
    cikti.muvekkil = x.kayit;
    const diger = taraflar.find((ad) => ad !== x.ad);
    if (diger) cikti.karsi = diger;
    cikti.ad = x.ad;
  } else if (taraflar[0]) cikti.ad = taraflar[0];
  return cikti;
}

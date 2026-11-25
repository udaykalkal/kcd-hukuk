import { basHarf, bosluk, buyuk, govde, kucuk, tamBuyuk, tamKucuk } from "./harf";
import { BUYUK_KALANLAR, KISALTMA, KUCUK_SOZLER, bilinenKelime, romaMi } from "./yer";
import { birak, sonuc, type Yazim } from "./tip";

/** Court: "İl N. Mahkeme adı", capitals by rule, number with a dot, known short forms written out. */
export function mahkemeAdi(girdi: string): Yazim {
  const s = bosluk(girdi)
    .replace(/(\d)\.(?=\p{L})/gu, "$1. ")
    .replace(/(\p{L}{2,})\.(?=\p{L}{2,})/gu, "$1. ");
  if (!s) return sonuc(girdi, "");
  const cikti = s.split(" ").map((jeton, i) => {
    const { cekirdek, son } = govde(jeton);
    const on = /^[("]+/.exec(cekirdek)?.[0] ?? "";
    const w = cekirdek.slice(on.length);
    const k = kucuk(w);
    if (/^\d+$/.test(w)) return `${on}${w}${son === "" ? "." : son}`;
    if (w === buyuk(w) && romaMi(w)) return `${on}${w}${son}`;
    if (BUYUK_KALANLAR.includes(k)) return `${on}${buyuk(w)}${son}`;
    const acik = KISALTMA[k];
    if (acik && (son.startsWith(".") || k === "mah" || k === "asl" || k === "huk")) {
      const yaz = bilinenKelime(acik) ?? acik;
      return `${on}${basHarf(yaz)}${son.replace(/^\./, "")}`;
    }
    const bilinen = bilinenKelime(w);
    if (bilinen) return `${on}${basHarf(bilinen)}${son}`;
    if (i > 0 && KUCUK_SOZLER.includes(k)) return `${on}${k}${son}`;
    return `${on}${tamBuyuk(w) || tamKucuk(w) ? basHarf(w) : w}${son}`;
  });
  return sonuc(girdi, cikti.join(" "));
}

const ESAS_TURLERI: readonly (readonly [RegExp, string, string])[] = [
  [/değişik\s*iş|d\.?\s*iş/gu, "@di", "Değişik iş"],
  [/soruşturma|sor\.?(?:\s*no)?/gu, "@sor", "Soruşturma"],
  [/iflas/gu, "@ifl", "İflas"],
];

/**
 * Esas / karar no: "YYYY/N". The word beside the number gives its kind ("Sor No", "Soruşturma" → Soruşturma, "D.İş", "Değişik İş" →
 * Değişik iş, "İflas" → İflas); "Esas", "E.", "Karar", "K." and "No" are dropped; "2013/26205 Eski 2025/18866 ESAS" is esas 2025/18866 and
 * former esas 2013/26205. What is not a court number ("3015/250151001988", "385") or has more than it can place is kept as typed.
 */
export function esasNo(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const ciftler = [...s.matchAll(/(?<!\d)(\d{4})\s*[/\-–]\s*(\d{1,7})(?!\d)/g)];
  if (ciftler.length === 0) return birak(girdi, "esasDegil");
  let kalan = kucuk(ciftler.reduceRight((t, c) => `${t.slice(0, c.index)} # ${t.slice(c.index + c[0].length)}`, s));
  const turler: string[] = [];
  for (const [desen, isaret, ad] of ESAS_TURLERI) {
    if (desen.test(kalan)) turler.push(ad);
    kalan = kalan.replace(desen, ` ${isaret} `);
  }
  const eskiVar = /(?<![\p{L}])eski(?![\p{L}])/u.test(kalan);
  kalan = kalan.replace(/(?<![\p{L}])eski(?![\p{L}])/gu, " ").replace(/(?<![\p{L}])(?:esas|karar|no|e|k)(?![\p{L}])\.?/gu, " ");
  kalan = kalan.replace(/[#.:,()\s]|@(?:di|sor|ifl)/gu, "");
  if (kalan !== "") return birak(girdi, "esasYazi");
  const no = (c: RegExpMatchArray | undefined): string => `${c?.[1] ?? ""}/${c?.[2] ?? ""}`;
  let deger: string;
  let eski: string | undefined;
  if (ciftler.length === 1) deger = no(ciftler[0]);
  else if (ciftler.length === 2 && eskiVar) {
    eski = no(ciftler[0]);
    deger = no(ciftler[1]);
  } else return birak(girdi, "cokluEsas");
  const tur = turler[0];
  return { ...sonuc(girdi, deger), ...(tur ? { tur } : {}), ...(eski ? { eski } : {}) };
}

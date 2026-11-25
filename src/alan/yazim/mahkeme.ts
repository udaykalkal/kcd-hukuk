import { basHarf, bosluk, buyuk, govde, kucuk, tamBuyuk, tamKucuk } from "./harf";
import { BUYUK_KALANLAR, KISALTMA, KUCUK_SOZLER, bilinenKelime, romaMi } from "./yer";
import { soruVer, sonuc, type Yazim } from "./tip";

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

/** Esas / karar no: "YYYY/N", no spaces, no "E." / "K.". More than one number, or no year/number pair, is a question. */
export function esasNo(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const ciftler = [...s.matchAll(/(?<!\d)(\d{4})\s*[/\-–]\s*(\d{1,7})(?!\d)/g)];
  if (ciftler.length > 1) return soruVer(girdi, "Birden çok numara var; esas ve karar ayrı alanlara yazılmalı.");
  const c = ciftler[0];
  if (!c) return soruVer(girdi, "Numara YYYY/N biçiminde değil.");
  const kalan = kucuk(`${s.slice(0, c.index)} ${s.slice(c.index + c[0].length)}`).replace(/\s+/g, " ").trim();
  if (kalan === "" || /^(e|k|esas|karar)\.?( no\.?)?:?$/.test(kalan)) {
    return sonuc(girdi, `${c[1]}/${c[2]}`);
  }
  return soruVer(girdi, "Numaranın yanında başka yazı var; yalnız YYYY/N yazılmalı.");
}

/**
 * The pattern masks of the privacy gate (security audit M-04). Before anything leaves for a model, IBANs, phone numbers, tax and
 * T.C. identity numbers, e-mail addresses, card numbers (and, when asked, plate numbers) are replaced by stable placeholders such
 * as `[IBAN-1]`; the same value gets the same placeholder in the whole request. The model's answer gets the real values back
 * before it reaches the screen (`geri`). Names stay: they are needed to draft. Pure.
 */
export const MASKE_TURLERI = ["IBAN", "EPOSTA", "KART", "TELEFON", "TCKN", "VKN", "PLAKA", "TARAF"] as const; // katman: baslik-degil
export type MaskeTuru = (typeof MASKE_TURLERI)[number];
// two more labels that come back the same way but are not personal data, so no masked count names them: a figure equal to
// one of the office's fees, and an 11-digit run that is no identity number (05.12.2026; before, both were lost for good)
type SakliTur = "TUTAR" | "NUMARA"; // katman: baslik-degil
const ETIKET_TURLERI: readonly string[] = [...MASKE_TURLERI, "TUTAR", "NUMARA"]; // katman: baslik-degil
export type MaskeSayilari = Partial<Record<MaskeTuru, number>>;

// a placeholder as a model may write it back: any case, spaces, "-", "_" or nothing before the number, the variant of a second spelling
// ("[TARAF-1.2]") and a Turkish suffix inside the brackets ("[TARAF-1'in]"); the suffix is put after the restored value
const ESNEK_SAYAC = new RegExp(`\\[\\s*(${ETIKET_TURLERI.join("|")})[\\s_-]*(\\d{1,4})(?:\\s*\\.\\s*(\\d{1,3}))?((?:\\s*['’]\\s*\\p{L}{1,8})?)\\s*\\]`, "giu");

/** The checksum of a T.C. identity number (11 digits, first not 0). */
export function tcknGecerli(s: string): boolean {
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const d = [...s].map(Number);
  const tek = (d[0]! + d[2]! + d[4]! + d[6]! + d[8]!) * 7;
  const cift = d[1]! + d[3]! + d[5]! + d[7]!;
  if ((((tek - cift) % 10) + 10) % 10 !== d[9]) return false;
  return d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

/** The check digit of a Turkish tax number (VKN, ten digits). */
export function vknGecerli(s: string): boolean {
  if (!/^\d{10}$/.test(s)) return false;
  const d = [...s].map(Number);
  let toplam = 0;
  for (let i = 0; i < 9; i++) {
    const x = (d[i]! + (9 - i)) % 10;
    let p = (x * 2 ** (9 - i)) % 9;
    if (x !== 0 && p === 0) p = 9;
    toplam += p;
  }
  return (10 - (toplam % 10)) % 10 === d[9];
}

/** The mod-97 check of an IBAN of any country (15 to 34 characters, no spaces). */
export function ibanGecerli(s: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  let kalan = 0;
  for (const c of s.slice(4) + s.slice(0, 4)) kalan = Number(String(kalan) + (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))) % 97;
  return kalan === 1;
}

/** An IBAN that opens the text of a candidate (groups of four, then a short tail): its length and whether it is a real one. */
export function ibanBasi(aday: string): number {
  const m = /^[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?/.exec(aday);
  if (!m) return 0;
  let parca = m[0];
  while (parca.length >= 15) {
    if (ibanGecerli(parca.replace(/ /g, ""))) return parca.length;
    const kes = Math.max(parca.lastIndexOf(" "), parca.length - 4);
    parca = parca.slice(0, kes);
  }
  return 0;
}

/** The Luhn checksum of a card number. */
export function luhnGecerli(s: string): boolean {
  let toplam = 0;
  let cift = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let n = Number(s[i]);
    if (cift) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    toplam += n;
    cift = !cift;
  }
  return s.length >= 13 && s.length <= 19 && toplam % 10 === 0;
}

const IBAN = /(?<![\p{L}\d])TR\s?\d{2}(?:[\s.-]?\d{4}){5}[\s.-]?\d{2}(?!\d)/giu;
// letters of any alphabet: Turkish names and domains are masked whole (N-14)
// any other country's IBAN: capital letters only; it is masked when the mod-97 check holds (ibanBasi)
const IBAN_DIGER = /(?<![\p{L}\d])[A-Z]{2}\d{2}[ ]?[A-Z0-9]{4}[ A-Z0-9]{7,38}/gu;
const EPOSTA = /(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{M}\p{N}._%+-]+@[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)*\.\p{L}{2,}/gu;
const KART = /(?<![\d])\d(?:[ -]?\d){12,18}(?![\d])/g;
// a phone with its 0 or +90 in front, however it is spaced (not when five or more digits follow it: that is a longer number, such as a 16-digit MERSİS number); and one written without it (ten digits starting 2 to 5, publish 1.1)
/** A spaced Turkish phone number followed by one more five-digit group is not a card, even when the digits happen to pass the check. */
const TELEFON_VE_GRUP = /^0[\s-]?[2-5]\d{2}[\s-]\d{3}[\s-]\d{2}[\s-]\d{2}[\s-]\d{5}$/;
const TELEFON_ONEKLI = /(?<![\d])(?:\+\s?90|0090|90|\(?0)[\s.\-–/]*\(?[2-5]\d{2}\)?[\s.\-–/]*\d{3}[\s.\-–/]*\d{2}[\s.\-–/]*\d{2}(?!\d)(?!(?:[\s\-–/]?\d){5})/g;
const TELEFON_ONEKSIZ = /(?<!\d)(?<!\d[.,])\(?[2-5]\d{2}\)?[\s.\-–/]*\d{3}[\s.\-–/]*\d{2}[\s.\-–/]*\d{2}(?!\d)(?![.,]\d)/g;
// a phone with a foreign country code: "+" straight before the digits (not +90), six to twelve digits after the code; no "." so "+1.250.000" stays an amount
const TELEFON_YABANCI = /(?<![\p{L}\d_])\+(?!\s?90)[1-9]\d{0,2}(?:[\s\-()]*\d){6,12}(?!\d)(?![.,]\d)/gu;
// unusual grouping (audit 04.12.2026). With the 0 or +90 in front, the ten digits may be split anywhere by a space, "-" or brackets (never
// "." or "/", so a date or an amount is not taken); without it only a mobile number (50, 53, 54, 55 …); and a foreign number written "00 …"
const TELEFON_ARALIKLI = /(?<![\d.,/\-–])(?<!\d )(?:\+\s?90|0090|\(?0)[ \-–()]{0,2}[2-5](?:[ \-–()]{0,2}\d){9}(?!\d)(?![.,]\d)(?!(?:[\s\-–/]?\d){5})/g;
const TELEFON_CEP_ARALIKLI = /(?<![\p{L}\d.,/\-–])(?<!\d )5[ \-–]?[0345](?:[ \-–]?\d){8}(?![ \-–]?\d)(?![.,]\d)/gu;
const TELEFON_SIFIRSIFIR = /(?<![\p{L}\d.,/\-–])(?<!\d )00[ \-]?(?!90)[1-9](?:[ \-()]{0,2}\d){7,12}(?!\d)(?![.,]\d)/gu;
// ten digits that pass the tax-number check digit, on their own (a labelled one is taken by VKN above)
const VKN_ACIK = /(?<![\p{L}\d_])(?<!\d[.,/])\d{10}(?![\p{L}\d_])(?![.,/]\d)/gu;
const TCKN_ETIKETLI = /((?:T\.?\s?C\.?(?:\s+Kimlik)?(?:\s+(?:No|Numaras[ıi]))?|TCKN)\s*[:.]?\s*)(\d(?:[\s.-]?\d){10})(?!\d)/giu;
// eleven digits with a right checksum, together or spaced in any way
const TCKN_SERBEST = /(?<!\d)(?<!\d[.,])[1-9](?:[\s.\-–]?\d){10}(?!\d)(?![.,]\d)/g;
const VKN = /((?:vergi(?:\s+(?:kimlik|sicil))?(?:\s+(?:no|numaras[ıi]))?|VKN|V\.K\.N\.?)\s*[:.,-]?\s*(?:no\s*[:.]?\s*)?)(\d{10}|\d{3} \d{3} \d{4})(?!\d)/giu;
const PLAKA = /(?<![\p{L}\d])(?:0[1-9]|[1-7]\d|8[01])\s?[A-ZÇĞİÖŞÜ]{1,3}\s?\d{2,4}(?![\p{L}\d])/gu;

const YER_TUTUCU = new RegExp(`(\\[(?:${ETIKET_TURLERI.join("|")})-\\d{1,4}(?:\\.\\d{1,3})?\\])`);

/** The Turkish letter pairs: i and İ, ı and I are one letter each, the others fold as usual. */
function trHarf(c: string): string {
  if (c === "i" || c === "İ") return "[iİ]";
  if (c === "ı") return "[ıI]";
  if (c === "I") return "[Iıi]";
  return c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A name as a pattern: letter boundaries on the sides that are letters, Turkish case rules; null for a name of no letters. */
function adKalibi(ad: string): RegExp | null {
  const t = ad.trim();
  const harfler = [...t];
  if (!harfler.some((c) => /\p{L}/u.test(c))) return null;
  const on = /^\p{L}/u.test(t) ? "(?<!\\p{L})" : "";
  const son = /\p{L}$/u.test(t) ? "(?!\\p{L})" : "";
  return new RegExp(`${on}${harfler.map(trHarf).join("")}${son}`, "giu");
}

/** True when the first letter of a word is a capital (Turkish rules: İ and I are capitals, i and ı are not). */
const buyukIlkHarf = (kelime: string): boolean => {
  const c = [...kelime][0] ?? "";
  return c !== "" && c !== c.toLocaleLowerCase("tr");
};

/** Words that make a company name and never stand for a person: they are not masked on their own. */
const KURUM_EKI = new Set(["a.ş", "a.ş.", "anonim", "şirketi", "ltd", "ltd.", "şti", "şti.", "limited", "san", "san.", "tic", "tic.", "ve", "holding", "grup"]);

/**
 * The names to hide for a file: `tam` are the full names as written (masked wherever they stand, as before), `tek` the single
 * words of the multi-word ones (three letters or more, no company words); `maskele` masks an occurrence of a single word only when
 * it is written with a capital first letter (D3).
 */
export function adAdaylari(adlar: readonly string[]): { tam: string[]; tek: string[] } {
  const uzunluk = (a: string, b: string) => b.length - a.length;
  const tam = [...new Set(adlar.map((a) => a.trim()).filter(Boolean))].sort(uzunluk);
  const tamKucuk = new Set(tam.map((a) => a.toLocaleLowerCase("tr")));
  const tek: string[] = [];
  for (const ad of tam) {
    const kelimeler = ad.split(/\s+/);
    if (kelimeler.length < 2) continue;
    for (const k of kelimeler) {
      const temiz = k.replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, "");
      const kucuk = temiz.toLocaleLowerCase("tr");
      if (temiz.replace(/\./g, "").length >= 3 && !KURUM_EKI.has(kucuk) && !tamKucuk.has(kucuk)) tek.push(temiz);
    }
  }
  return { tam, tek: [...new Set(tek)].sort(uzunluk) };
}

/** One request's table: value ↔ placeholder, and how many different values of each kind were masked. */
export class MaskeTablosu {
  private readonly degerler = new Map<string, string>();
  private readonly ters = new Map<string, string>();
  private readonly adet: Record<string, number> = {};
  /** A name in any case → its number and how many spellings of it have been seen. */
  private readonly adlar = new Map<string, { no: number; yazim: number }>();

  /**
   * A name written another way ("AHMET YILMAZ", "Ahmet Yılmaz") keeps its number, with a variant after a point, so the model
   * reads one person and every place still gets its own spelling back.
   */
  private adYeri(deger: string): string {
    const var_ = this.ters.get(`TARAF|${deger}`);
    if (var_) return var_;
    const ortak = deger.toLocaleLowerCase("tr");
    let k = this.adlar.get(ortak);
    if (!k) {
      k = { no: (this.adet.TARAF ?? 0) + 1, yazim: 0 };
      this.adet.TARAF = k.no;
      this.adlar.set(ortak, k);
    }
    k.yazim += 1;
    const yer = k.yazim === 1 ? `[TARAF-${k.no}]` : `[TARAF-${k.no}.${k.yazim}]`;
    this.ters.set(`TARAF|${deger}`, yer);
    this.degerler.set(yer, deger);
    return yer;
  }

  private yer(tur: MaskeTuru, deger: string): string {
    if (tur === "TARAF") return this.adYeri(deger); // katman: baslik-degil
    const anahtar = `${tur}|${deger.replace(/[\s.-]+/g, "").toLocaleLowerCase("tr")}`; // katman: baslik-degil
    const var_ = this.ters.get(anahtar);
    if (var_) return var_;
    const n = (this.adet[tur] ?? 0) + 1;
    this.adet[tur] = n;
    const yer = `[${tur}-${n}]`;
    this.ters.set(anahtar, yer);
    this.degerler.set(yer, deger);
    return yer;
  }

  /** The text with every kind masked, in the order that keeps the kinds apart (IBAN before the digit kinds, phones before 11-digit runs). */
  maskele(metin: string, secenek: { plaka?: boolean; adlar?: readonly string[]; tekAdlar?: readonly string[] } = {}): string {
    let m = metin.replace(IBAN, (d) => this.yer("IBAN", d)); // katman: baslik-degil
    m = m.replace(IBAN_DIGER, (d) => { // katman: baslik-degil
      const n = ibanBasi(d);
      return n ? this.yer("IBAN", d.slice(0, n)) + d.slice(n) : d; // katman: baslik-degil
    });
    m = m.replace(EPOSTA, (d) => this.yer("EPOSTA", d)); // katman: baslik-degil
    m = m.replace(KART, (d) => (!TELEFON_VE_GRUP.test(d) && luhnGecerli(d.replace(/\D/g, "")) ? this.yer("KART", d) : d)); // katman: baslik-degil
    m = m.replace(TELEFON_ONEKLI, (d) => this.yer("TELEFON", d)); // katman: baslik-degil
    m = m.replace(TCKN_ETIKETLI, (_t, onek: string, sayi: string) => (/^\d{11}$/.test(sayi.replace(/\D/g, "")) ? `${onek}${this.yer("TCKN", sayi)}` : _t)); // katman: baslik-degil
    // a labelled tax number is taken before the ten-digit phone, which would otherwise claim it
    m = m.replace(VKN, (_t, onek: string, sayi: string) => `${onek}${this.yer("VKN", sayi)}`); // katman: baslik-degil
    m = m.replace(TCKN_SERBEST, (d) => (tcknGecerli(d.replace(/\D/g, "")) ? this.yer("TCKN", d) : d)); // katman: baslik-degil
    m = m.replace(TELEFON_ONEKSIZ, (d) => this.yer("TELEFON", d)); // katman: baslik-degil
    m = m.replace(TELEFON_YABANCI, (d) => this.yer("TELEFON", d)); // katman: baslik-degil
    for (const k of [TELEFON_ARALIKLI, TELEFON_CEP_ARALIKLI, TELEFON_SIFIRSIFIR]) m = m.replace(k, (d) => this.yer("TELEFON", d)); // katman: baslik-degil
    m = m.replace(VKN_ACIK, (d) => (vknGecerli(d) ? this.yer("VKN", d) : d)); // katman: baslik-degil
    if (secenek.plaka) m = m.replace(PLAKA, (d) => this.yer("PLAKA", d)); // katman: baslik-degil
    for (const ad of [...new Set(secenek.adlar ?? [])].filter((a) => a.trim()).sort((a, b) => b.length - a.length)) {
      const kalip = adKalibi(ad);
      if (!kalip) continue;
      // placeholders already in the text are cut out first, so a name never changes one
      m = m.split(YER_TUTUCU).map((parca, i) => (i % 2 === 1 ? parca : parca.replace(kalip, (d) => this.yer("TARAF", d)))).join(""); // katman: baslik-degil
    }
    // single words of a name (D3): an occurrence is masked only when it is a whole word written with a capital first letter, so
    // "Demir Bey" is masked and "demir kapı" is not
    for (const sozcuk of [...new Set(secenek.tekAdlar ?? [])].filter((a) => a.trim())) {
      const kalip = adKalibi(sozcuk);
      if (!kalip) continue;
      m = m.split(YER_TUTUCU).map((parca, i) => (i % 2 === 1 ? parca : parca.replace(kalip, (d) => (buyukIlkHarf(d) ? this.yer("TARAF", d) : d)))).join(""); // katman: baslik-degil
    }
    return m;
  }

  /**
   * Every match gets a numbered label, never inside a label already there. A label stands for one exact spelling ("50000.00"
   * and "5.000.000" differ only in their dots), so each place gets back what was written. Returns the number of places.
   */
  sakla(metin: string, kalip: RegExp, tur: SakliTur): { metin: string; n: number } {
    let n = 0;
    const degistir = (deger: string): string => {
      n += 1;
      const anahtar = `${tur}|${deger}`;
      let yer = this.ters.get(anahtar);
      if (!yer) {
        const sira = (this.adet[tur] ?? 0) + 1;
        this.adet[tur] = sira;
        yer = `[${tur}-${sira}]`;
        this.ters.set(anahtar, yer);
        this.degerler.set(yer, deger);
      }
      return yer;
    };
    return { metin: metin.split(YER_TUTUCU).map((parca, i) => (i % 2 === 1 ? parca : parca.replace(kalip, degistir))).join(""), n };
  }

  sayilar(): MaskeSayilari {
    return Object.fromEntries(Object.entries(this.adet).filter(([tur]) => (MASKE_TURLERI as readonly string[]).includes(tur))) as MaskeSayilari;
  }

  /**
   * The real values back into text that has the placeholders; a placeholder this request never made stays as written.
   * Tolerant: case, spaces and a suffix inside the brackets ("[TARAF-1'in]" gives the name and "'in") are read.
   */
  geri = (metin: string): string =>
    metin.replace(ESNEK_SAYAC, (hepsi, tur: string, no: string, yazim: string | undefined, ek: string) => {
      const gercek = this.degerler.get(`[${tur.toLocaleUpperCase("en")}-${Number(no)}${yazim ? `.${Number(yazim)}` : ""}]`);
      return gercek === undefined ? hepsi : `${gercek}${(ek ?? "").replace(/\s+/g, "")}`;
    });

  /**
   * The same for an answer that arrives in pieces: a piece that ends inside an open `[` is held back until the rest comes
   * (or `bitir` is called, which hands over whatever is left as written).
   */
  geriAkis(ver: (parca: string) => void): { ver: (parca: string) => void; bitir: () => void } {
    let tampon = "";
    return {
      ver: (parca) => {
        // an empty piece means "thinking": it goes on as it is
        if (parca === "") return ver("");
        tampon += parca;
        const acik = tampon.lastIndexOf("[");
        const kapali = tampon.indexOf("]", acik < 0 ? 0 : acik);
        const kes = acik >= 0 && kapali < 0 && tampon.length - acik <= 24 ? acik : tampon.length;
        const hazir = tampon.slice(0, kes);
        tampon = tampon.slice(kes);
        if (hazir) ver(this.geri(hazir));
      },
      bitir: () => {
        if (tampon) ver(this.geri(tampon));
        tampon = "";
      },
    };
  }
}

/** "IBAN 2, TELEFON 1" for the trace line; empty when nothing was masked. */
export function maskeMetni(s: MaskeSayilari): string {
  return MASKE_TURLERI.filter((t) => (s[t] ?? 0) > 0).map((t) => `${t} ${s[t]}`).join(", ");
}

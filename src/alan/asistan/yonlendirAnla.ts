/**
 * A plain question the program has a safer place for (2.34): a decision asked for belongs to İçtihat, a sum or a last day to
 * the calculators. The question still goes to the model; the place is only offered under the answer. The program reads the
 * sentence itself, so nothing is sent anywhere to find this out. When in doubt it offers nothing. Pure.
 */
import { katla } from "../../cekirdek/katla";
import { EMSAL, EMSAL_SOZU, MAHKEMELER } from "./istekAnla";

export type Yonlendirme =
  | { tur: "ictihat"; konu: string }
  /** A calculator of the catalogue. */
  | { tur: "hesap"; id: string }
  /** Hukuk › Süre hesabı. */
  | { tur: "sure" };

/** A longer text is a case told, not a short thing asked. */
const SORU_AZAMI = 240;

const NASIL = /(?<![a-z])(?:nasil|neden(?![a-z])|ne demek)/;
const KARAR_VAR_MI = new RegExp(`(?<![a-z])(?:emsal[a-z]*|ictihat[a-z]*|(?:${MAHKEMELER})[a-z]*(?: [a-z]+){0,3}? karar[a-z]*)(?: [a-z]+){0,2}? var m[iu]`);
const VAR_MI = /^(?:var|yok|m[iu](?:d[iu]r)?)$/;

// "hesapla", "hesaplar mısın"; not "hesaplanır", "hesaplamada"
const HESAPLA = /(?<![a-z])(?:hesapla(?:r(?: ?m[iu]s[iu]n(?:[iu]z)?)?|yin|yiniz|yalim|yabilir ?m[iu]s[iu]n(?:[iu]z)?|sana)?(?![a-z])|hesab?[iı](?:ni)? yap)/;
const RAKAM = /ne kadar(?: (?:eder|tutar|olur))?$|ne kadar (?:tl|lira|eder|tutar|olur|oden|odey|oderiz|yatir)|kac (?:tl|lira|para)|(?:orani|tutari) (?:ne(?:dir)?|kac(?:tir)?)(?![a-z])/;
const SON_GUN = /son gun(?:u|unu)? (?:ne(?![a-z])|ne zaman|ne olur|hangi|kac)|sure(?:si|miz|m)? (?:[a-z]+ ){0,2}?(?:ne zaman|hangi gun)(?: [a-z]+)? (?:bit|dol|son)|\d+ (?:gun|hafta|ay) sonra(?:si)? (?:son gun|hangi gun|hangi tarih)/;

/** The calculator a sum is asked of; the first that fits wins, so the narrower name stands first. */
const KONULAR: readonly (readonly [string, RegExp])[] = [
  ["icra-vekalet", /icra vekalet/],
  ["karsi-vekalet", /karsi (?:taraf )?vekalet/],
  ["vekalet", /vekalet ucret/],
  ["tahsil-harci", /tahsil harc/],
  ["tapuharci", /tapu harc/],
  ["iscilik-paketi", /iscilik alaca|kidem.*(?<![a-z])ihbar|(?<![a-z])ihbar.*kidem/],
  ["kidem", /kidem/],
  ["ihbar", /ihbar tazminat/],
  ["fazlamesai", /fazla (?:mesai|calisma)/],
  ["haftatatili", /hafta tatili/],
  ["ubgt", /genel tatil|(?<![a-z])ubgt/],
  ["yillikizin", /yillik izin/],
  ["giydirilmis", /giydirilmis/],
  ["nettenbrute", /netten brute/],
  ["bruttennete", /brutten nete/],
  ["asgari", /asgari ucret(?! tarife)/],
  ["gider", /gider avans/],
  ["tanik", /tanik ucret/],
  ["bilirkisi", /bilirkisi ucret/],
  ["arabuluculuk-dilimli", /arabuluculuk ucret/],
  ["damga", /damga vergi/],
  ["harc", /(?<![a-z])harc(?:i|lar[a-z]*|in[a-z]*)?(?![a-z])/],
  ["kamu-gecikme", /kamu alaca[a-z]* (?:[a-z]+ )?gecikme/],
  ["vergigecikme", /vergi gecikme/],
  ["kiraartisi", /kira artis/],
  ["kirafarki", /kira fark/],
  ["kiratespiti", /kira tespit/],
  ["ecrimisil", /ecrimisil/],
  ["veraset", /veraset/],
  ["saklipay", /sakli pay|tenkis/],
  ["miras", /miras pay/],
  ["nafaka", /nafaka artis/],
  ["kdv", /(?<![a-z])kdv/],
  ["gelirvergisi", /gelir vergisi/],
  ["degerkaybi", /deger kayb/],
  ["infaztarihleri", /kosullu saliverilme|(?<![a-z])infaz/],
  ["davazamanasimi", /(?<![a-z])ceza.*dava zamanasim|dava zamanasim.*(?<![a-z])ceza/],
  ["cezazamanasimi", /ceza zamanasim/],
  ["idaridava", /idari dava/],
  ["tahliye", /tahliye sure/],
  ["konkordato", /konkordato sure/],
  ["cagri", /genel kurul cagri/],
  ["faiz-kismi", /(?<![a-z])faiz/],
];

/** Every calculator this file can name. */
export const HESAP_YERLERI: readonly string[] = KONULAR.map(([id]) => id);

/** The topic of a decision search: the lawyer's own words without the ones that only ask for the search. */
function kararKonusu(yazi: string): string {
  return yazi
    .split(/\s+/)
    .map((s) => s.replace(/^[("“]+|[)"”?!.,:;]+$/g, ""))
    .filter((s) => {
      const k = katla(s).replace(/[^a-z0-9]+/g, "");
      return k !== "" && !EMSAL_SOZU.test(k) && !VAR_MI.test(k);
    })
    .join(" ");
}

export function yonlendirAnla(yazi: string): Yonlendirme | null {
  if (yazi.length > SORU_AZAMI) return null;
  const c = katla(yazi).replace(/[^a-z0-9]+/g, " ").trim();
  if (NASIL.test(c)) return null;
  if (EMSAL.test(c) || KARAR_VAR_MI.test(c)) return { tur: "ictihat", konu: kararKonusu(yazi) };
  const sonGun = SON_GUN.test(c);
  if (!sonGun && !HESAPLA.test(c) && !RAKAM.test(c)) return null;
  const id = KONULAR.find(([, r]) => r.test(c))?.[0];
  if (id) return { tur: "hesap", id };
  return sonGun || (HESAPLA.test(c) && /(?<![a-z])sure(?:si|sini|yi|ler|leri|lerini)?(?![a-z])/.test(c)) ? { tur: "sure" } : null;
}

import { anahtar } from "./harf";

/** Words whose Turkish spelling is not guessed from case (ı/İ, ş, ğ, ö, ü, ç): found by their A–Z key, written as listed. Lower case here on purpose. */
const BILINEN = [
  // provinces and districts that carry a Turkish letter
  "istanbul", "izmir", "izmit", "ığdır", "ağrı", "adıyaman", "aydın", "bartın", "çanakkale", "çankırı", "çorum", "diyarbakır",
  "elazığ", "eskişehir", "gümüşhane", "ısparta", "kahramanmaraş", "karabük", "kırıkkale", "kırklareli", "kırşehir", "kütahya",
  "muğla", "muş", "nevşehir", "niğde", "şanlıurfa", "şırnak", "tekirdağ", "uşak", "düzce", "bakırköy", "kadıköy", "şişli",
  "beşiktaş", "üsküdar", "bağcılar", "bahçelievler", "büyükçekmece", "küçükçekmece", "çağlayan", "gaziosmanpaşa", "ümraniye",
  "ataşehir", "sarıyer", "beyoğlu", "başakşehir", "çankaya", "keçiören", "karşıyaka", "çiğli", "gölbaşı", "eyüpsultan",
];

/** Words of court names. */
const MAHKEME_SOZLERI = [
  "iş", "icra", "idare", "idari", "tüketici", "ağır", "ceza", "hukuk", "asliye", "ticaret", "sulh", "aile", "çocuk", "fikri",
  "sınai", "haklar", "kadastro", "infaz", "hakimliği", "mahkemesi", "mahkeme", "mahkemeleri", "dairesi", "daire",
  "cumhuriyet", "başsavcılığı", "başsavcılık", "müdürlüğü", "yargıtay", "danıştay", "bölge", "adliye", "genel", "kurulu",
  "başkanlığı", "noterliği", "vergi", "ıslah", "komisyonu", "heyeti", "uyuşmazlık", "hakem", "ilk", "derece", "anadolu",
];

/** Words of company names that carry a Turkish letter. */
const FIRMA_SOZLERI = [
  "holding", "inşaat", "gıda", "otomotiv", "nakliyat", "sigorta", "yatırım", "mühendislik", "mimarlık", "danışmanlık", "yazılım",
  "lojistik", "ithalat", "ihracat", "elektronik", "tekstil", "turizm", "enerji", "mermer", "grup", "büyükşehir", "belediyesi",
  "üniversitesi", "bankası", "derneği", "vakfı", "kooperatifi", "sendikası", "şirketi", "işletmeleri", "ürünleri",
];

const YERLER = new Map<string, string>(BILINEN.map((w) => [anahtar(w), w]));
const HARITA = new Map<string, string>([...BILINEN, ...MAHKEME_SOZLERI, ...FIRMA_SOZLERI].map((w) => [anahtar(w), w]));

/** The listed spelling of a known word, or null. */
export const bilinenKelime = (w: string): string | null => HARITA.get(anahtar(w)) ?? null;

/** The listed spelling of a place name, or null. */
export const yerAdi = (w: string): string | null => YERLER.get(anahtar(w)) ?? null;

/** Short forms of court names and what they stand for (the key is the lower-case word without its dot). */
export const KISALTMA: Readonly<Record<string, string>> = {
  mah: "mahkemesi", mahk: "mahkemesi", mhk: "mahkemesi", mhkm: "mahkemesi",
  asl: "asliye", huk: "hukuk", dai: "dairesi", müd: "müdürlüğü", ist: "istanbul", tic: "ticaret",
};

/** Abbreviations that keep capitals in court names and in subject lines (lower case here, written in capitals). */
export const BUYUK_KALANLAR: readonly string[] = ["bam", "shm", "aihm", "uyap", "sgk", "ttk", "tck", "hmk", "cmk", "iik", "tbk", "tmk", "kdv", "tbmm"];

export const KUCUK_SOZLER: readonly string[] = ["ve", "ile", "için"];

const ROMA = /^(?=[IVXLC]{2})L?X{0,3}(?:IX|IV|V?I{0,3})$/;
/** A Roman numeral written in capitals, two letters or more ("XII", "IV"). */
export const romaMi = (k: string): boolean => ROMA.test(k);

/** Ordinary short Turkish words, first names and surnames of two or three letters: written with a capital, not kept as capitals like an acronym. */
const SIRADAN_KISA = [
  "ve", "ile", "et", "su", "un", "taş", "can", "ali", "nur", "ece", "gül", "cem", "efe", "ege", "eda", "ata", "oya", "ela", "ada", "aya", "asu",
  "şen", "tan", "ay", "öz", "ak", "kaş", "kuş", "dal", "dağ", "yol", "yer", "göz", "el", "ev", "ot", "at", "az", "çok", "bir", "iki", "üç", "on",
  "kız", "gün", "ben", "sen", "biz", "var", "yok", "bay", "her", "ana", "koç", "aka", "ala", "bal", "baş", "beş", "dem", "dik", "dur", "fer",
  "han", "hoş", "kal", "kan", "kor", "nar", "ova", "pak", "çam", "çay", "gök", "kök", "ün", "ur", "us", "ulu", "uz", "iz", "naz", "ner", "sel",
  "dön", "iş", "üst", "bük", "çal", "çil", "çöl", "der", "dil", "diş", "kır", "kıl", "mor", "pek", "sağ", "tür", "yaş", "yüz", "zor", "gür", "ger", "göl", "kol", "kul", "tek", "ter", "tez", "tok", "tol", "yel", "sır", "tat", "tay", "toy", "tuz", "tül", "yağ", "yıl", "yön", "zer", "ona", "ilk", "ina",
];
const SIRADANLAR = new Set(SIRADAN_KISA);
export const siradanKisaMi = (kucukSoz: string): boolean => SIRADANLAR.has(kucukSoz);

/** Words that mark a place (a village, a quarter): a subject line with one keeps its capitals. */
export const YER_ISARETLERI: readonly string[] = ["köyü", "mahallesi", "ilçesi", "mevkii", "mevki", "belediyesi", "beldesi"];

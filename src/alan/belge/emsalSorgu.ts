/**
 * The case-law search words for a claim in a draft. The İçtihat service (hizmet/ictihat/ictihat.py) folds Turkish letters,
 * takes every word of 3+ letters as a stem (the last 3 letters of a long word are dropped), joins the words with AND and
 * understands "quoted phrases". So a good query is SHORT: two or three legal concepts and one article, never a sentence.
 * This is pure and deterministic: no model, no network. The lawyer sees the result in an editable box and may type any
 * other words instead; when nothing usable is found the query is empty and the screen asks the lawyer to type.
 */

/** What the draft says around the selected words. Everything is optional; an absent part simply adds nothing. */
export interface EmsalBaglami {
  /** The paper type ("Dilekçe", "İhtarname"…). */
  tur?: string;
  /** The draft's name. */
  baslik?: string;
  /** The court the paper is addressed to, or the dosya's court. */
  mahkeme?: string;
  /** What the dosya is about (the konu field, the dava türü). */
  konu?: string;
  davaTuru?: string;
  /** The headings of the paper (title lines, section headings). */
  basliklar?: readonly string[];
  /** The paragraphs around the selection. */
  cevre?: readonly string[];
  /** Names of the parties: no word of them ever goes into a query. */
  taraflar?: readonly string[];
}

export interface EmsalSorgusu {
  /** The words to search with; "" when nothing usable was found. */
  sorgu: string;
  /** The parts the query is made of (each is also inside `sorgu`), for the removable chips. */
  terimler: string[];
  /** The court or chamber the paper implies; absent when it implies none. */
  mahkeme?: string;
  /** The source the search should start with: "yargitay" or "danistay"; "" (every source, AYM included) when the paragraph is about the constitution. */
  kaynak: string;
  /** A wider second try for when the first finds too little: the two strongest terms. */
  genis: string;
}

const TR = new Map<string, string>(Object.entries({ ı: "i", İ: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", Â: "a", î: "i", Î: "i", û: "u", Û: "u" }));

/** The way the service folds: Turkish letters flattened, lower case, same length. */
export function katla(t: string): string {
  let s = "";
  for (const c of t) s += TR.get(c) ?? c;
  return s.toLowerCase();
}

const HD9 = "Yargıtay 9. Hukuk Dairesi";
const HD2 = "Yargıtay 2. Hukuk Dairesi";
const HD12 = "Yargıtay 12. Hukuk Dairesi";
const HD3 = "Yargıtay 3. Hukuk Dairesi";

interface Kavram {
  /** On the folded text. */
  desen: RegExp;
  terim: string;
  daire?: string;
  /** The law number the concept's bare article references ("m.17") belong to. */
  kanun?: string;
  /** The article a lawyer would cite for this concept when the text names none ("fahiş kira" → TBK 344). */
  madde?: string;
}

const KAVRAMLAR: readonly Kavram[] = [
  // labour
  { desen: /kidem\s+tazminat/, terim: "kıdem tazminatı", daire: HD9, kanun: "1475" },
  { desen: /ihbar\s+(tazminat|onel)/, terim: "ihbar tazminatı", daire: HD9, kanun: "4857" },
  { desen: /haks[a-z]*\s+(yere\s+|sekilde\s+)?fesih|fesih\w*\s+haks|derhal\s+fesih/, terim: "haksız fesih", daire: HD9, kanun: "4857" },
  { desen: /ise\s+iade|gecerli\s+(bir\s+)?neden/, terim: "işe iade", daire: HD9, kanun: "4857" },
  { desen: /fazla\s+(mesai|calisma)/, terim: "fazla çalışma ücreti", daire: HD9, kanun: "4857" },
  { desen: /yillik\s+(ucretli\s+)?izin/, terim: "yıllık izin ücreti", daire: HD9, kanun: "4857" },
  { desen: /\bubgt\b|genel\s+tatil/, terim: "genel tatil ücreti", daire: HD9, kanun: "4857" },
  { desen: /(ucret|maas)\s+alacag|(ucret|maas)\s+alacak|odenmeyen\s+(ucret|maas)/, terim: "ücret alacağı", daire: HD9, kanun: "4857" },
  { desen: /mobbing|psikolojik\s+taciz/, terim: "mobbing", daire: HD9 },
  { desen: /is\s+kazasi|meslek\s+hastaligi/, terim: "iş kazası", daire: HD9 },
  { desen: /sgk|sigortasiz\s+calis|hizmet\s+tespit/, terim: "hizmet tespiti", daire: HD9 },
  // family
  { desen: /bosan/, terim: "boşanma", daire: HD2, kanun: "4721" },
  { desen: /evlilik\s+birligi\w*\s+(temelinden\s+)?sarsil/, terim: "evlilik birliğinin sarsılması", daire: HD2, kanun: "4721" },
  { desen: /yoksulluk\s+nafaka/, terim: "yoksulluk nafakası", daire: HD2, kanun: "4721" },
  { desen: /istirak\s+nafaka/, terim: "iştirak nafakası", daire: HD2, kanun: "4721" },
  { desen: /nafaka/, terim: "nafaka", daire: HD2, kanun: "4721" },
  { desen: /velayet/, terim: "velayet", daire: HD2, kanun: "4721" },
  { desen: /katilma\s+alacag|mal\s+rejim/, terim: "katılma alacağı", daire: HD2, kanun: "4721" },
  { desen: /ziynet/, terim: "ziynet eşyası", daire: HD2 },
  { desen: /(?:^|\W)kusur/, terim: "kusur", daire: HD2 },
  // enforcement
  { desen: /itirazin\s+iptal/, terim: "itirazın iptali", daire: HD12, kanun: "2004" },
  { desen: /icra\s+inkar\s+tazminat/, terim: "icra inkar tazminatı", daire: HD12, kanun: "2004" },
  { desen: /menfi\s+tespit/, terim: "menfi tespit", daire: HD12, kanun: "2004" },
  { desen: /istihkak/, terim: "istihkak davası", daire: HD12, kanun: "2004" },
  { desen: /ihtiyati\s+haciz/, terim: "ihtiyati haciz", kanun: "2004" },
  { desen: /odeme\s+emri/, terim: "ödeme emri", daire: HD12, kanun: "2004" },
  { desen: /kambiyo|\bbono\b|\bsenet\b/, terim: "kambiyo senedi", daire: HD12, kanun: "2004" },
  { desen: /borca\s+itiraz|itirazin\s+kaldirilmasi/, terim: "borca itiraz", daire: HD12, kanun: "2004" },
  { desen: /haciz/, terim: "haciz", daire: HD12, kanun: "2004" },
  { desen: /icra\s+takib|takibin\s+(iptal|durdur)/, terim: "icra takibi", daire: HD12, kanun: "2004" },
  // criminal
  { desen: /haksiz\s+tahrik/, terim: "haksız tahrik", kanun: "5237" },
  { desen: /mesru\s+mudafaa/, terim: "meşru müdafaa", kanun: "5237" },
  { desen: /kasten\s+yaralama|\byaralama/, terim: "kasten yaralama", kanun: "5237" },
  { desen: /hakaret/, terim: "hakaret", kanun: "5237" },
  { desen: /dolandiricilik/, terim: "dolandırıcılık", kanun: "5237" },
  { desen: /guveni\s+kotuye/, terim: "güveni kötüye kullanma", kanun: "5237" },
  { desen: /hirsizlik/, terim: "hırsızlık", kanun: "5237" },
  { desen: /tehdit/, terim: "tehdit", kanun: "5237" },
  { desen: /hukuka\s+aykiri\s+delil/, terim: "hukuka aykırı delil", kanun: "5271" },
  { desen: /\bberaat/, terim: "beraat", kanun: "5271" },
  { desen: /yeterli\s+(kesin\s+)?delil|supheden\s+sanik/, terim: "şüpheden sanık yararlanır", kanun: "5271" },
  // contract, tort, property, rent
  { desen: /emsal\s+kira|emsal\s+(isyeri|konut|tasinmaz)/, terim: "emsal kira", daire: HD3, kanun: "6098", madde: "344" },
  { desen: /fahis\w*\s+kira|kira\w*\s+fahis|fahis\w*\s+(art|bedel)/, terim: "fahiş kira", daire: HD3, kanun: "6098", madde: "344" },
  { desen: /kira\s+(art[ıi]s|zam|uyarlama)|kira\s+bedelinin\s+(art|uyarla)|uyarlama|yeni\s+kira\s+donem/, terim: "kira artışı", daire: HD3, kanun: "6098", madde: "344" },
  { desen: /kira\s+bedel|kira\s+tespit|kira\s+bedelinin\s+tespit/, terim: "kira bedeli", daire: HD3, kanun: "6098", madde: "344" },
  { desen: /tespit\s+davasi|kira\s+bedelinin\s+tespit|bedel\s+tespit/, terim: "tespit davası", kanun: "6098" },
  { desen: /(is\s*yeri|ticari|cat[ıi]li)\s+kira|kira\w*\s+(is\s*yeri|cati)/, terim: "çatılı işyeri kirası", daire: HD3, kanun: "6098" },
  { desen: /konut\s+kira|kira\s+sozlesmesi/, terim: "kira sözleşmesi", daire: HD3, kanun: "6098" },
  { desen: /kira\s+bedelini\s+odemed|kira\s+borcu|kira\s+temerrut/, terim: "kira borcu temerrüdü", daire: HD3, kanun: "6098", madde: "315" },
  { desen: /ihtiyac\s+(nedeniyle|sebebiyle)\s+tahliye|tahliye\w*\s+ihtiyac|yeni\s+malik|konut\s+ihtiyac/, terim: "ihtiyaç nedeniyle tahliye", daire: HD3, kanun: "6098", madde: "350" },
  { desen: /on\s+yillik\s+(uzama|kira)|uzama\s+sure|kira\s+sozlesmesinin\s+(uzama|yenilen)/, terim: "kira sözleşmesinin uzaması", daire: HD3, kanun: "6098", madde: "347" },
  { desen: /tahliye/, terim: "tahliye", daire: HD3, kanun: "6098" },
  { desen: /tuketici\s+(hakem|mahkeme|islem)|ayipli\s+hizmet|6502/, terim: "tüketici hakem heyeti", daire: HD3, kanun: "6502" },
  { desen: /isci\s+alacag|iscilik\s+alacag/, terim: "işçilik alacakları", daire: HD9, kanun: "4857" },
  { desen: /kotu\s*niyet\s+tazminat/, terim: "kötüniyet tazminatı", daire: HD9, kanun: "4857" },
  { desen: /fesih\s+bildirim|bildirim\s+sure/, terim: "fesih bildirimi", daire: HD9, kanun: "4857" },
  { desen: /ticari\s+defter|bilirkisi\s+rapor/, terim: "bilirkişi raporu", kanun: "6100" },
  { desen: /ortakligin\s+giderilmesi|izale[i]?\s+suyu|ortaklik\s+gider/, terim: "ortaklığın giderilmesi", kanun: "4721" },
  { desen: /haksiz\s+fiil/, terim: "haksız fiil", kanun: "6098" },
  { desen: /sebepsiz\s+zenginles/, terim: "sebepsiz zenginleşme", kanun: "6098" },
  { desen: /cezai\s+sart/, terim: "cezai şart", kanun: "6098" },
  { desen: /temerrut/, terim: "temerrüt", kanun: "6098" },
  { desen: /manevi\s+tazminat/, terim: "manevi tazminat", kanun: "6098" },
  { desen: /destekten\s+yoksun/, terim: "destekten yoksun kalma", kanun: "6098" },
  { desen: /deger\s+kayb/, terim: "araç değer kaybı", kanun: "6098" },
  { desen: /ayipli\s+(mal|arac|ev|konut)/, terim: "ayıplı mal", kanun: "6098" },
  { desen: /muris\s+muvazaa|muvazaa/, terim: "muvazaa", kanun: "4721" },
  { desen: /tapu\s+iptal/, terim: "tapu iptali", kanun: "4721" },
  { desen: /ecrimisil/, terim: "ecrimisil", kanun: "4721" },
  { desen: /tenkis/, terim: "tenkis", kanun: "4721" },
  { desen: /zamanasim/, terim: "zamanaşımı" },
  { desen: /vekalet\s+ucret/, terim: "vekalet ücreti", kanun: "6100" },
  { desen: /ihtiyati\s+tedbir/, terim: "ihtiyati tedbir", kanun: "6100" },
  { desen: /arabuluculuk/, terim: "arabuluculuk dava şartı", kanun: "6325" },
];

const KANUN_ADI: Record<string, string> = {
  "4857": "İş Kanunu",
  "1475": "İş Kanunu",
  "6098": "Borçlar Kanunu",
  "4721": "Medeni Kanun",
  "6100": "Hukuk Muhakemeleri Kanunu",
  "2004": "İcra İflas Kanunu",
  "5237": "Ceza Kanunu",
  "5271": "Ceza Muhakemesi Kanunu",
  "6102": "Ticaret Kanunu",
  "5510": "Sosyal Sigortalar Kanunu",
  "7036": "İş Mahkemeleri Kanunu",
  "6325": "Arabuluculuk Kanunu",
  "2577": "İdari Yargılama Usulü Kanunu",
  "6502": "Tüketicinin Korunması Hakkında Kanun",
};

const KISALTMA: Record<string, string> = { tbk: "6098", tmk: "4721", hmk: "6100", iik: "2004", tck: "5237", cmk: "5271", ttk: "6102", ik: "4857" };

function kanunTerimi(no: string, madde: string): string {
  return `${no} sayılı ${KANUN_ADI[no] ?? "Kanun"} ${madde}`;
}

/** Law references written in full ("4857 sayılı İş Kanunu'nun 17. maddesi") or short ("TBK m.344"), in order of appearance. */
function kanunAtiflari(folded: string): { no: string; madde: string; yer: number }[] {
  const sonuc: { no: string; madde: string; yer: number }[] = [];
  for (const m of folded.matchAll(/\b(\d{4})\s+sayili\b[^\d]{0,50}?\b(\d{1,3})(?:\s*\/\s*\d+)?\s*\.?\s*(?:inci\s+|nci\s+)?(?:madde|md\b)/g)) sonuc.push({ no: m[1] ?? "", madde: m[2] ?? "", yer: m.index ?? 0 });
  for (const m of folded.matchAll(/\b(tbk|tmk|hmk|iik|tck|cmk|ttk|ik)\b\s*(?:m\.?|md\.?|madde)?\s*(\d{1,3})\b/g)) {
    const kisa = m[1] ?? "";
    // "İK" alone is too common a pair of letters: it needs the m. sign
    if (kisa === "ik" && !/m\.|md|madde/.test(m[0])) continue;
    const no = KISALTMA[kisa];
    if (no) sonuc.push({ no, madde: m[2] ?? "", yer: m.index ?? 0 });
  }
  return sonuc.sort((a, b) => a.yer - b.yer);
}

/** A bare article reference ("m.17", "17. maddesi") with no law named. */
function yalinMadde(folded: string): string | null {
  const m = /(?:\bm\.?\s*|\bmd\.?\s*)(\d{1,3})\b|\b(\d{1,3})\s*\.?\s*(?:inci\s+|nci\s+)?madde/.exec(folded);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

const DURAK = new Set(
  (
    "ve veya ile ama fakat ancak ayrıca oysa nitekim zira çünkü yani ise için gibi kadar daha çok pek her hiç bütün bazı bir bu şu o bunlar şunlar onlar " +
    "olan olarak olduğu olduğunu olması olmuştur olmaktadır olup olsa oldu olur bulunan bulunmaktadır bulunduğu etmek etmiş etmektedir edilmiş edilmesi edilen edilmiştir " +
    "davacı davalı müvekkil müvekkilim müvekkilimiz vekili vekilim sayın mahkeme mahkemesi mahkemenin yargıtay dairesi dilekçe dilekçemiz talep talebi talebimiz " +
    "esas karar sonuç netice açıklamalar hukuki nedenler deliller işbu zaten dolayısıyla nedenle bakımından hususu husus konusu konusunda göre sonra önce halde " +
    "ilgili ilişkin yönünden yönelik mevcut mümkün gerekir gerekmektedir gerekçe gerekçesiyle belirtilen belirtmek ifade ettiği etmesi beri üzere kendisi kendisine " +
    "tarafından tarafından tarafına tarafımızca taraf tarih tarihli tarihinde tarihinden itibaren sayılı madde maddesi maddesinde maddesine kanun kanunu kanunun " +
    "evet hayır tamam değil var yok vardır yoktur tüm sadece yalnızca aynı diğer başka kendi bunun bunu bunda bunlar şunu onun onu ona dahi hâlâ henüz artık zaman süre"
  ).split(" "),
);

const BIR_HARF = /[\p{L}]/u;

/** The content words of a text that are neither filler, names, figures nor dates, most frequent first. */
function icerikKelimeleri(metin: string, adlar: ReadonlySet<string>): string[] {
  const temiz = metin
    .replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, " ")
    .replace(/\d[\d.,]*\s*(?:TL|₺|lira|USD|EUR|€|\$)/gi, " ")
    .replace(/\d+\s*\/\s*\d+/g, " ")
    .replace(/\d+/g, " ")
    .replace(/\b(?:A\.\s?Ş\.|Ltd\.?\s*Şti\.?|San\.|Tic\.)/g, " ");
  const sayac = new Map<string, number>();
  const sira: string[] = [];
  let cumleBasi = true;
  for (const ham of temiz.split(/(\s+)/)) {
    if (!ham.trim()) continue;
    const sonu = /[.!?:;]$/.test(ham);
    const govde = ham.split(/['’]/)[0] ?? "";
    const kelime = govde.replace(/[^\p{L}]/gu, "");
    const buyuk = BIR_HARF.test(kelime[0] ?? "") && kelime[0] === kelime[0]?.toLocaleUpperCase("tr") && kelime[0] !== kelime[0]?.toLocaleLowerCase("tr");
    const ozel = buyuk && (!cumleBasi || /['’]/.test(ham)) ? true : false;
    cumleBasi = sonu;
    if (kelime.length < 4 || ozel) continue;
    const k = kelime.toLocaleLowerCase("tr");
    if (DURAK.has(k) || adlar.has(katla(k))) continue;
    if (kelime === kelime.toLocaleUpperCase("tr") && kelime.length <= 5) continue;
    if (!sayac.has(k)) sira.push(k);
    sayac.set(k, (sayac.get(k) ?? 0) + 1);
  }
  return sira.map((k, i) => ({ k, n: sayac.get(k) ?? 0, i })).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.k);
}

function daireBul(folded: string): string | undefined {
  if (/is\s+mahkemesi|isci\b|is\s+davasi/.test(folded)) return HD9;
  if (/aile\s+mahkemesi/.test(folded)) return HD2;
  if (/icra\s+(hukuk\s+)?mahkemesi|icra\s+mudurlugu/.test(folded)) return HD12;
  return undefined;
}

const KELIME_ESIGI = 4;

/**
 * The source to start with. Civil, commercial, labour, family and enforcement papers go to Yargıtay only (a norm-review
 * decision of the Constitutional Court is noise for a rent dispute); an administrative paper goes to Danıştay; the paragraph
 * itself must speak of the constitution, a basic right, an individual application or a norm for every source to be allowed.
 */
function kaynakBul(secimK: string, kagitK: string): string {
  if (/anayasa|temel\s+hak|bireysel\s+basvuru|\bnorm\b|norm\s+denetim|anayasaya\s+aykiri/.test(secimK)) return "";
  if (/idare\s+mahkemesi|vergi\s+mahkemesi|danistay|idari\s+(dava|islem|yargi)|tam\s+yargi/.test(kagitK)) return "danistay";
  return "yargitay";
}

/**
 * Derives the search words: the legal concepts the selection (and, where it says too little, the draft around it) names,
 * with one article reference, no party names, dates, amounts or dosya numbers, never more than a handful of words.
 */
export function emsalSorgusu(secim: string, b: EmsalBaglami = {}): EmsalSorgusu {
  const adlar = new Set((b.taraflar ?? []).flatMap((a) => katla(a).split(/[^\p{L}\p{N}]+/u)).filter((w) => w.length >= 3));
  const secimK = katla(secim);
  const kisa = (secim.match(/\p{L}{3,}/gu) ?? []).length < KELIME_ESIGI;
  const kunye = [b.baslik, b.konu, b.davaTuru, b.tur].filter(Boolean).join(" . ");
  const kunyeK = katla(kunye);
  const cevreK = katla((b.cevre ?? []).join(" . "));
  const basliklarK = katla((b.basliklar ?? []).join(" . "));

  const puan = new Map<string, { terim: string; puan: number; sira: number; daire?: string | undefined; kanun?: string | undefined; madde?: string | undefined }>();
  const kaynaklar: [string, number][] = [
    [secimK, 4],
    [kunyeK, 0.5],
    [basliklarK, 1],
    [cevreK, 1],
  ];
  let sira = 0;
  for (const [metin, agirlik] of kaynaklar) {
    if (!metin) continue;
    for (const k of KAVRAMLAR) {
      if (!k.desen.test(metin)) continue;
      const var_ = puan.get(k.terim);
      if (var_) var_.puan += agirlik;
      else puan.set(k.terim, { terim: k.terim, puan: agirlik, sira: (sira += 1), daire: k.daire, kanun: k.kanun, madde: k.madde });
    }
  }
  // a shorter concept inside a longer one ("nafaka" in "yoksulluk nafakası") is not named twice
  const secilen = [...puan.values()]
    .sort((a, c) => c.puan - a.puan || a.sira - c.sira)
    .filter((x, _i, hepsi) => !hepsi.some((y) => y !== x && y.terim.length > x.terim.length && y.terim.includes(x.terim)))
    .slice(0, 3);

  const terimler: string[] = secilen.map((x) => x.terim);

  // one article: from the selection, else from the words around it
  let atif = kanunAtiflari(secimK)[0] ?? null;
  if (!atif) {
    const bare = yalinMadde(secimK);
    const kanun = secilen.find((x) => x.kanun)?.kanun;
    if (bare && kanun) atif = { no: kanun, madde: bare, yer: 0 };
  }
  if (!atif) atif = kanunAtiflari(cevreK)[0] ?? kanunAtiflari(kunyeK)[0] ?? null;
  // the article a lawyer would cite for the claim's own concept, when the text names none
  if (!atif) {
    const m = secilen.find((x) => x.madde && x.puan >= 4);
    if (m?.madde && m.kanun) atif = { no: m.kanun, madde: m.madde, yer: 0 };
  }
  if (atif) terimler.push(kanunTerimi(atif.no, atif.madde));

  // no concept known: the plain content words of the selection (or, when it is short, of the draft's own subject)
  if (secilen.length === 0) {
    const metin = kisa ? [secim, b.konu, b.davaTuru, b.baslik].filter(Boolean).join(" . ") : secim;
    for (const w of icerikKelimeleri(metin, adlar).slice(0, kisa ? 3 : 4)) terimler.push(w);
  }

  const mahkeme = daireBul(katla([b.mahkeme, b.davaTuru, b.baslik, b.tur, ...(b.basliklar ?? [])].filter(Boolean).join(" . "))) ?? secilen.find((x) => x.daire)?.daire;
  const kaynak = kaynakBul(secimK, katla([b.mahkeme, b.davaTuru, b.baslik, b.tur, ...(b.basliklar ?? [])].filter(Boolean).join(" . ")));
  return { sorgu: terimler.join(" "), terimler, kaynak, genis: terimler.slice(0, 2).join(" "), ...(mahkeme ? { mahkeme } : {}) };
}

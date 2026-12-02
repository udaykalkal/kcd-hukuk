
/**
 * The made-up office's rate status of the FAKE build only (19-F2-05, 20-UB-08): with `?sahte=oran` (or `vitrin`) the shell's line,
 * Resmî tablolar and the decision sheet have something to show: twelve proposals waiting, six rows that only fill past periods, a row
 * read out of a source's text, three publications (one of them older than two weeks, which the page must never show), and a
 * rejection that can be taken back. A rejection is remembered for the page's life, like the relay's; nothing is ever written to a
 * table before a person presses a button.
 */
export function sahteOranAcik(arama: string): boolean {
  const s = (new URLSearchParams(arama).get("sahte") ?? "").split(",");
  return s.includes("oran") || s.includes("vitrin");
}

/** The key of one proposal, as the relay and the page both write it (`oneriAnahtari` of `servis/resmiOran.ts`; `oturum/` may not import it). */
const oneriAnahtari = (o: { tablo: string; a: string; b: number; alan?: string; kaynak: string; bitis?: string; alinti?: string }): string =>
  `${o.tablo}|${o.a}|${o.b}` + (o.alan ? `|${o.alan}|${o.kaynak}` : "") + (o.bitis ? `|${o.bitis}|${o.kaynak}|${o.alinti}` : "");

interface Yanit { status: number; json: () => Promise<unknown> }

const gunEkle = (fark: number): string => new Date(Date.now() - fark * 86400000).toISOString().slice(0, 10);

const ONERILER = [
  { tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS · TP.APIFON4" },
  { tablo: "ticari-avans", a: "2027-07-01", b: 47, kaynak: "TCMB EVDS · TP.APIFON4" },
  { tablo: "yasal-faiz", a: "2026-07-01", b: 10.75, kaynak: "3095 m.2/2 · 31.12: %10.75 (2022-12-31)" },
  { tablo: "tufe", a: "2026-08-01", b: 3120.4, kaynak: "TCMB EVDS · TP.FG.J0" },
  { tablo: "tufe", a: "2026-09-01", b: 3135.7, kaynak: "TCMB EVDS · TP.FG.J0" },
  { tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS · TP.FG.J0" },
  { tablo: "yi-ufe", a: "2026-09-01", b: 4210.3, kaynak: "TCMB EVDS · TP.TUFE1YI.T1" },
  { tablo: "yi-ufe", a: "2026-10-01", b: 4231.9, kaynak: "TCMB EVDS · TP.TUFE1YI.T1" },
  { tablo: "tufe-yillik", a: "2026-10-01", b: 31.4, kaynak: "TCMB EVDS · TP.FG.J0" },
  { tablo: "asgari-ucret", a: "2027-01-01", bitis: "2027-06-30", b: 33000, kaynak: "ÇSGB", alinti: "2027 yılı brüt asgari ücret 33.000,00 TL" }, // katman: baslik-degil
  { tablo: "gelir-vergisi", alan: "1. dilim oranı", a: "2027-01-01", b: 15, kaynak: "GİB · GVK m.103 · 2027" },
  { tablo: "gelir-vergisi", alan: "1. dilim üst sınırı", a: "2027-01-01", b: 190000, kaynak: "GİB · GVK m.103 · 2027" },
];
const GECMIS = [
  { a: "2023-01-01", b: 21.5 }, { a: "2023-07-01", b: 28 }, { a: "2024-01-01", b: 50 }, { a: "2024-07-01", b: 52 }, { a: "2025-01-01", b: 49 }, { a: "2025-07-01", b: 45 },
].map((x) => ({ tablo: "ticari-avans", ...x, kaynak: "TCMB EVDS · TP.APIFON4" }));
const ADAY = { anahtar: "aday|kidem-tavani|2026-07-01 – 2026-12-31|64948.77", kaynak: "belge-kidem", tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 64948.77 }, kaynakMetni: "01.07.2026 – 31.12.2026 64.948,77", kaynakAdresi: "https://www.csgb.gov.tr/liste.pdf" };

const reddedilenler: { anahtar: string; tablo: string; a: string; b: number; kaynak: string; kim: string; tarih: string; neden: string }[] = [];

/** Decided proposals (approved, corrected and saved, written by hand), remembered for the page's life like the relay's. */
const islenenler: { anahtar: string; tablo: string; a: string; b: number; kim: string; tarih: string }[] = [];

function durum(): Record<string, unknown> {
  const red = new Set([...reddedilenler, ...islenenler].map((r) => r.anahtar));
  const oneriler = ONERILER.filter((o) => !red.has(oneriAnahtari(o)));
  const gecmis = GECMIS.filter((o) => !red.has(oneriAnahtari(o)));
  const aday = red.has(ADAY.anahtar) ? [] : [ADAY];
  return {
    acik: true,
    anahtarli: true,
    son4: "1234",
    sonKontrol: new Date().toISOString(),
    hata: null,
    okunan: ["ticari-avans", "tufe", "yi-ufe", "tufe-yillik"],
    oneriler,
    gecmisDonemler: gecmis.length ? [{ tablo: "ticari-avans", adet: gecmis.length, satirlar: gecmis }] : [],
    adaylar: aday,
    reddedilenler,
    islenenler,
    bekleyen: oneriler.length + aday.length,
    gazeteOgeleri: [
      { aile: "Avukatlık Asgari Ücret Tarifesi", baslik: "Avukatlık Asgari Ücret Tarifesi", gun: gunEkle(4), adres: "https://www.resmigazete.gov.tr/", tablolar: ["aaut-maktu", "aaut-dilim"], neAnlama: "Vekâlet ücreti hesapları yeni tarifeyi bekliyor" },
      { aile: "Kanun", baslik: "Hukuk Muhakemeleri Kanununda değişiklik", gun: gunEkle(9), adres: "https://www.resmigazete.gov.tr/", tablolar: [], neAnlama: "Dayandığımız bir kanunda değişiklik yayımlandı; ilgili hesaplar ve süreler gözden geçirilmeli" },
      { aile: "Harçlar K. Genel Tebliği", baslik: "Harçlar Kanunu Genel Tebliği", gun: gunEkle(20), adres: "https://www.resmigazete.gov.tr/", tablolar: ["harclar"], neAnlama: "Harç hesapları yeni tutarları bekliyor" },
    ],
    yayinlar: [],
    eksikKaynaklar: [],
    adresiEksik: [],
  };
}

export const sahteOranGetir = async (url: string, init: { method?: string; body?: string }): Promise<Yanit> => {
  const govde = init.body ? (JSON.parse(init.body) as { anahtar?: string; neden?: string; anahtarlar?: string[] }) : {};
  if (url.endsWith("/oran/reddet") && govde.anahtar && !reddedilenler.some((r) => r.anahtar === govde.anahtar)) {
    const o = [...ONERILER, ...GECMIS].find((x) => oneriAnahtari(x) === govde.anahtar);
    reddedilenler.push({ anahtar: govde.anahtar, tablo: o?.tablo ?? ADAY.tablo, a: o?.a ?? ADAY.satir.a, b: o?.b ?? ADAY.satir.b, kaynak: o?.kaynak ?? ADAY.kaynak, kim: "ayse@example.test", tarih: new Date().toISOString(), neden: govde.neden ?? "" });
  }
  if (url.endsWith("/oran/islendi")) {
    for (const anahtar of ((govde as { anahtarlar?: string[] }).anahtarlar ?? [])) {
      const o = [...ONERILER, ...GECMIS].find((x) => oneriAnahtari(x) === anahtar);
      const aday = anahtar === ADAY.anahtar;
      if ((o || aday) && !islenenler.some((r) => r.anahtar === anahtar)) islenenler.push({ anahtar, tablo: o?.tablo ?? ADAY.tablo, a: o?.a ?? ADAY.satir.a, b: o?.b ?? ADAY.satir.b, kim: "ayse@example.test", tarih: new Date().toISOString() });
    }
  }
  if (url.endsWith("/oran/red-geri-al")) {
    const i = reddedilenler.findIndex((r) => r.anahtar === govde.anahtar);
    if (i >= 0) reddedilenler.splice(i, 1);
  }
  return { status: 200, json: async () => durum() };
};

/** What a member's relay answer is (counts only): the same made-up status, reduced. */
export const sahteOranUyeGetir = async (url: string, init: { method?: string; body?: string }): Promise<Yanit> => {
  const t = (await (await sahteOranGetir(url, init)).json()) as { oneriler: { tablo: string }[]; gecmisDonemler: { tablo: string; satirlar: unknown[] }[]; sonKontrol: string };
  const sayim = new Map<string, number>();
  for (const o of t.oneriler) sayim.set(o.tablo, (sayim.get(o.tablo) ?? 0) + 1);
  for (const g of t.gecmisDonemler) sayim.set(g.tablo, (sayim.get(g.tablo) ?? 0) + g.satirlar.length);
  return { status: 200, json: async () => ({ ozet: { tablolar: [...sayim].map(([ad, bekleyen]) => ({ ad, bekleyen })), sonKontrol: t.sonKontrol } }) };
};

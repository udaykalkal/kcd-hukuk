export type Birim = "gun" | "hafta" | "ay" | "yil" | "isgunu";

export interface Kural {
  id: string;
  ad: string;
  n: number | null;
  birim: Birim | null;
  tatil: "hmk" | "cmk" | false;
  cumartesiIsGunu?: boolean;
  karsi?: boolean;
  guvenliN?: number;
  dayanak: string;
  uyari?: string;
  yururluk: { bas?: string; bit?: string };
  avukatOnayi: "hayir" | "evet";
}

function kural(parca: Omit<Kural, "yururluk" | "avukatOnayi">): Kural {
  return { ...parca, yururluk: {}, avukatOnayi: "hayir" };
}

/** Statute periods as data. Every row waits for a lawyer (Q-65). Order is the picker order. */
export const SURE_KURALLARI: readonly Kural[] = [
  kural({
    id: "hmk_istinaf",
    ad: "HMK istinaf",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 345 (tebliğden 2 hafta); adli tatil HMK m. 104",
  }),
  kural({
    id: "hmk_temyiz",
    ad: "HMK temyiz",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 361/1 (tebliğden 2 hafta; 7251 s.K. ile 1 aydan 2 haftaya indi); adli tatil HMK m. 104",
    uyari: "İşe iade davalarında bölge adliye mahkemesi kararı kesindir.",
  }),
  kural({
    id: "hmk_cevap",
    ad: "HMK cevap dilekçesi",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 127 (dava dilekçesinin tebliğinden 2 hafta)",
  }),
  kural({
    id: "hmk_replik",
    ad: "HMK cevaba cevap",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 136 (tebliğden 2 hafta)",
  }),
  kural({
    id: "hmk_bilirkisi",
    ad: "Bilirkişi raporuna itiraz",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 281/1 (raporun tebliğinden 2 hafta)",
    uyari: "Ek süre istenebilir (HMK m. 281/1); verilen ek süreyi ayrıca kaydedin.",
  }),
  kural({
    id: "hmk_kanunyolu_cevap",
    ad: "Kanun yoluna cevap",
    n: 2,
    birim: "hafta",
    tatil: "hmk",
    dayanak: "HMK m. 347/2 (istinaf dilekçesinin tebliğinden 2 hafta); temyizde HMK m. 366",
  }),
  kural({
    id: "hmk_kesin",
    ad: "Kesin süre",
    n: null,
    birim: null,
    tatil: "hmk",
    dayanak: "HMK m. 94; süre belgede yazılıdır",
    uyari: "Kesin süre uzaması tartışmalıdır; güvenli günü esas alın.",
  }),
  kural({
    id: "hmk_tedbir_itiraz",
    ad: "İhtiyati tedbire itiraz",
    n: 1,
    birim: "hafta",
    tatil: false,
    dayanak: "HMK m. 394/2 (tedbirin uygulanmasından 1 hafta); adli tatilde de görülür (HMK m. 103/1-a)",
  }),
  kural({
    id: "iik_itiraz",
    ad: "İİK ödeme emrine itiraz",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 62 (ödeme emrinin tebliğinden 7 gün)",
  }),
  kural({
    id: "iik_sikayet",
    ad: "İİK şikâyet",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 16 (öğrenmeden 7 gün)",
  }),
  kural({
    id: "iik_icra_emri",
    ad: "İcra emrine başvuru",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 33 (icra emrinin tebliğinden 7 gün)",
  }),
  kural({
    id: "iik_haciz_itiraz",
    ad: "Haciz ihbarnamesine itiraz",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 89 (haciz ihbarnamesinin tebliğinden 7 gün)",
    uyari: "Borçlu için hacze karşı yol şikâyettir.",
  }),
  kural({
    id: "iik_kambiyo",
    ad: "Kambiyo ödeme emrine itiraz",
    n: 5,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 168/3-5 ve m. 170 (ödeme emrinin tebliğinden 5 gün)",
    uyari: "İtiraz ve şikâyet icra mahkemesine yapılır.",
  }),
  kural({
    id: "iik_ihtiyati_haciz",
    ad: "İhtiyati hacze itiraz",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 265/1 (haczin uygulanmasından 7 gün)",
  }),
  kural({
    id: "iik_itirazin_iptali",
    ad: "İtirazın iptali",
    n: 1,
    birim: "yil",
    tatil: false,
    dayanak: "İİK m. 67/1 (itirazın tebliğinden 1 yıl)",
    uyari: "Hak düşürücü süredir; adli tatilde uzamaz.",
  }),
  kural({
    id: "iik_istinaf",
    ad: "İİK istinaf",
    n: 2,
    birim: "hafta",
    tatil: false,
    guvenliN: 10,
    dayanak: "İİK m. 363 (tebliğden 2 hafta; güvenli gün tebliğden 10 gün: 2024 öncesi 10 günlük sürenin ihtiyat payı, kanuni süre 2 haftadır)",
  }),
  kural({
    id: "iik_temyiz",
    ad: "İİK temyiz",
    n: 2,
    birim: "hafta",
    tatil: false,
    dayanak: "İİK m. 364/2 (tebliğden 2 hafta; 7499 s.K.)",
    uyari: "Adli tatilin süreyi uzatıp uzatmadığı onaylanmadı.",
  }),
  kural({
    id: "iik_itirazin_kaldirilmasi",
    ad: "İtirazın kaldırılması",
    n: 6,
    birim: "ay",
    tatil: false,
    dayanak: "İİK m. 68/1 (itirazın tebliğinden 6 ay)",
  }),
  kural({
    id: "iik_menfi_tespit",
    ad: "Menfi tespit",
    n: 15,
    birim: "gun",
    tatil: false,
    dayanak: "İİK m. 89/3 (15 gün)",
  }),
  kural({
    id: "iyuk_45_2",
    ad: "İYUK m. 45/2",
    n: 7,
    birim: "gun",
    tatil: false,
    dayanak: "İYUK m. 45/2 son cümle (7 gün)",
  }),
  kural({
    id: "iyuk_20a_ivedi",
    ad: "İYUK m. 20/A",
    n: null,
    birim: null,
    tatil: false,
    dayanak: "İYUK m. 20/A; süre belgede yazılıdır",
  }),
  kural({
    id: "iyuk_dava",
    ad: "İdari dava",
    n: 60,
    birim: "gun",
    tatil: "hmk",
    dayanak: "İYUK m. 7 (60 gün); adli tatil İYUK m. 8",
  }),
  kural({
    id: "iyuk_vergi",
    ad: "Vergi davası",
    n: 30,
    birim: "gun",
    tatil: "hmk",
    dayanak: "İYUK m. 7 (30 gün); adli tatil İYUK m. 8",
  }),
  kural({
    id: "iyuk_istinaf",
    ad: "İdari yargı istinaf",
    n: 30,
    birim: "gun",
    tatil: "hmk",
    dayanak: "İYUK m. 45 (tebliğden 30 gün)",
  }),
  kural({
    id: "iyuk_temyiz",
    ad: "İdari yargı temyiz",
    n: 30,
    birim: "gun",
    tatil: "hmk",
    dayanak: "İYUK m. 46 (tebliğden 30 gün; 7589 s.K.)",
    uyari: "7589 kapsamını kontrol edin.",
  }),
  kural({
    id: "cmk_istinaf",
    ad: "CMK istinaf",
    n: 2,
    birim: "hafta",
    tatil: "cmk",
    dayanak: "CMK m. 273/1 (gerekçeli hükmün tebliğinden 2 hafta; 7499 s.K.); adli tatil CMK m. 331/4",
    uyari: "Tutuklu işlerde adli tatil uzatması yoktur.",
  }),
  kural({
    id: "cmk_temyiz",
    ad: "CMK temyiz",
    n: 2,
    birim: "hafta",
    tatil: "cmk",
    dayanak: "CMK m. 291/1 (gerekçeli hükmün tebliğinden 2 hafta); adli tatil CMK m. 331/4",
    uyari: "Tutuklu işlerde adli tatil uzatması yoktur.",
  }),
  kural({
    id: "cmk_itiraz",
    ad: "CMK itiraz",
    n: 2,
    birim: "hafta",
    tatil: "cmk",
    dayanak: "CMK m. 268/1 (hâkim ve mahkeme kararı: öğrenmeden 2 hafta). CMK m. 173/1 (KYOK: tebliğden 2 hafta).",
  }),
  kural({
    id: "aym_bireysel",
    ad: "AYM bireysel başvuru",
    n: 30,
    birim: "gun",
    tatil: false,
    dayanak: "6216 s.K. m. 47/5 (öğrenmeden 30 gün)",
  }),
  kural({
    id: "ise_iade",
    ad: "İşe iade başvurusu",
    n: 1,
    birim: "ay",
    tatil: false,
    dayanak: "4857 m. 20/1 (fesih bildiriminin tebliğinden 1 ay)",
  }),
  kural({
    id: "ise_iade_dava",
    ad: "İşe iade davası",
    n: 2,
    birim: "hafta",
    tatil: false,
    dayanak: "4857 m. 20/1 (son tutanak gününden 2 hafta); başlangıç son tutanak günüdür",
  }),
  kural({
    id: "ise_baslatma",
    ad: "İşe başlatma",
    n: 10,
    birim: "isgunu",
    tatil: false,
    cumartesiIsGunu: true,
    dayanak: "4857 m. 21/6 (kesinleşen kararın tebliğinden 10 iş günü, cumartesi dahil)",
  }),
  kural({
    id: "tbk315",
    ad: "TBK m. 315 ödeme süresi",
    n: 30,
    birim: "gun",
    tatil: false,
    karsi: true,
    dayanak: "TBK m. 315; son gün tatile denk gelirse bir sonraki iş günü",
  }),
];

export function kuralBul(id: string, kurallar: readonly Kural[] = SURE_KURALLARI): Kural | null {
  return kurallar.find((k) => k.id === id) ?? null;
}

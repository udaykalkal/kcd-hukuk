type Katman = Record<string, Record<string, Record<string, string>[]>>;

const no = (onek: string, n: number): string => `${onek}-${String(n).padStart(4, "0")}`;
const ADLAR = ["Aksoy", "Yıldız", "Demir", "Kaya", "Şahin", "Çelik", "Arslan", "Koç", "Öztürk", "Aydın"];
const SEKTOR = ["Tekstil", "İnşaat", "Gıda", "Lojistik", "Otomotiv", "Enerji", "Turizm", "Yazılım"];
const ad = (i: number): string => `${ADLAR[i % ADLAR.length]} ${SEKTOR[i % SEKTOR.length]} ${(i % 250) + 1}`;

/**
 * The large made-up office for timing the lists (docs/PLAN.md 5.13, `?sahte=vitrin,buyuk`): 250 müvekkil, 400 dosya and
 * 800 tahsilat on top of the small office. Fake build only; the published page never holds it.
 */
export function buyukKatman(): Katman {
  const muvekkil = Array.from({ length: 250 }, (_, i) => ({
    "KCD NO": no("M", 100 + i), // katman: baslik-degil
    "AD / UNVAN": ad(i), // katman: baslik-degil
    DURUM: "Aktif",
    "DERDEST DOSYA": "1", // katman: baslik-degil
    "TOPLAM DOSYA": "1", // katman: baslik-degil
    "TÜR": "Tüzel kişi",
  }));
  const dava = Array.from({ length: 400 }, (_, i) => ({
    "KCD NO": no("D", 100 + i), // katman: baslik-degil
    "DURUŞMA TARİHİ": `@+${(i % 60) + 1} ${String(9 + (i % 8)).padStart(2, "0")}:30`, // katman: baslik-degil
    "MÜVEKKİL": ad(i), // katman: baslik-degil
    "MÜVEKKİL NO": no("M", 100 + (i % 250)), // katman: baslik-degil
    DURUM: "Derdest",
    MAHKEME: `İstanbul ${(i % 30) + 1}. Asliye Ticaret Mahkemesi`,
    "ESAS NO": `2026/${1000 + i}`, // katman: baslik-degil
    "KARŞI TARAF": `Karşı Taraf ${i + 1}`, // katman: baslik-degil
  }));
  const tahsilat = Array.from({ length: 800 }, (_, i) => ({
    "KCD NO": no("T", 100 + i), // katman: baslik-degil
    "TARİH": `${String((i % 28) + 1).padStart(2, "0")}.${String((i % 12) + 1).padStart(2, "0")}.2026`, // katman: baslik-degil
    AY: "Ocak 2026",
    "MÜVEKKİL": ad(i), // katman: baslik-degil
    "MÜVEKKİL NO": no("M", 100 + (i % 250)), // katman: baslik-degil
    "NET (TL)": `${1000 + i},00`,
    DURUM: "Geçerli",
  }));
  return {
    muvekkilListesiId00001: { "MÜVEKKİLLER": muvekkil }, // katman: baslik-degil
    dosyaListesiId0000001: { DAVALAR: dava },
    gelirTablosuId00000001: { "KCD Tahsilatlar": tahsilat },
  };
}

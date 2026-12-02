/** The shape of `servis/gazete` GazeteMadde (oturum may not import servis). */
interface GazeteMadde { id: string; tarih: string; baslik: string; bolum: "Yürütme ve idare" | "Yargı"; tur: string; konular: string[] }

/**
 * The made-up Resmî Gazete of the FAKE build only (19-F2-05): with `?sahte=gazete` (or `vitrin`) Gündem and the Bugün side
 * card show rows to look at; without it the fake build still answers "cannot be read". The text of every row is invented.
 */
export function sahteGazeteAcik(arama: string): boolean {
  const s = (new URLSearchParams(arama).get("sahte") ?? "").split(",");
  return s.includes("gazete") || s.includes("vitrin");
}

const madde = (n: number, bolum: GazeteMadde["bolum"], tur: string, baslik: string, konular: string[]): GazeteMadde => ({ id: `sahte-gazete-${n}`, tarih: "", baslik, bolum, tur, konular });

export function sahteGazeteGetir(gun: string): typeof fetch {
  const maddeler = [
    madde(1, "Yürütme ve idare", "Kanun", "Örnek Kanunu ile bazı kanunlarda değişiklik yapılmasına dair kanun", ["kanun", "değişiklik"]),
    madde(2, "Yürütme ve idare", "Yönetmelik", "Örnek Kurumu iş sağlığı ve güvenliği yönetmeliğinde değişiklik", ["iş", "yönetmelik"]),
    madde(3, "Yürütme ve idare", "Tebliğ", "İcra ve iflas harçlarına ilişkin örnek tebliğ", ["icra", "harç"]),
    madde(4, "Yargı", "Anayasa Mahkemesi kararı", "Anayasa Mahkemesinin örnek bir esas sayılı kararı", ["anayasa"]),
    madde(5, "Yargı", "Anayasa Mahkemesi kararı", "Anayasa Mahkemesinin ikinci örnek kararı", ["anayasa"]),
    madde(6, "Yargı", "Anayasa Mahkemesi kararı", "Anayasa Mahkemesinin üçüncü örnek kararı", ["anayasa"]),
  ].map((m) => ({ ...m, tarih: gun }));
  return () => Promise.resolve(new Response(JSON.stringify({ tarih: gun, maddeler }), { status: 200, headers: { "content-type": "application/json" } }));
}

/**
 * The made-up gazette of the last two weeks (FAKE build, 20-UB-09): a day's issue is asked for by its day, so a few days of the
 * window hold titles, most hold none, and a day OUTSIDE the window holds a title that must never reach the screen.
 */
export function sahteGazete14(bugun: string): typeof fetch {
  const gunFarki = (gun: string): number => Math.round((Date.parse(`${bugun}T00:00:00Z`) - Date.parse(`${gun}T00:00:00Z`)) / 86400000);
  const yaz = (m: GazeteMadde[], gun: string) => m.map((x, i) => ({ ...x, id: `${x.id}-${gun}-${i}`, tarih: gun }));
  // a real day holds dozens of titles; the page keeps the ones that concern a law office (the Kızılay law, forest boundaries and
  // energy-line expropriations of the owner's screenshot are among the ones it must leave out)
  const gunlukDiger = Array.from({ length: 37 }, (_, i) => madde(100 + i, "Yürütme ve idare", i % 3 === 0 ? "Yönetmelik" : "Karar", i === 0 ? "Türk Kızılay Kanunu ile bazı kanunlarda değişiklik" : i === 1 ? "Orman sınırları içinde kalan taşınmazlara ilişkin örnek karar" : i === 2 ? "Enerji nakil hattı için acele kamulaştırma kararı" : `Örnek kurum ${i} atama kararı`, ["kurum"]));
  const gunun: Record<number, GazeteMadde[]> = {
    0: [
      ...gunlukDiger,
      madde(1, "Yürütme ve idare", "Tebliğ", "İcra ve iflas harçlarına ilişkin örnek tebliğ", ["icra", "harç"]),
      madde(2, "Yargı", "AYM kararı", "Anayasa Mahkemesinin örnek bir esas sayılı kararı", ["anayasa"]),
      madde(3, "Yargı", "AYM kararı", "Anayasa Mahkemesinin ikinci örnek kararı", ["anayasa"]),
    ],
    3: [madde(4, "Yürütme ve idare", "Kanun", "Hukuk Muhakemeleri Kanununda değişiklik yapılmasına dair örnek kanun", ["muhakeme"])],
    9: [madde(5, "Yürütme ve idare", "Yönetmelik", "Arabuluculuk uygulamasına ilişkin örnek yönetmelik", ["arabulucu"])],
    16: [madde(6, "Yürütme ve idare", "Kanun", "On altı gün önceki örnek kanun (ekranda görünmemeli)", ["muhakeme"])],
  };
  return (url) => {
    const gun = new URL(String(url), "http://yerel").searchParams.get("gun") ?? bugun;
    return Promise.resolve(new Response(JSON.stringify({ tarih: gun, maddeler: yaz(gunun[gunFarki(gun)] ?? [], gun) }), { status: 200, headers: { "content-type": "application/json" } }));
  };
}

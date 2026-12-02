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

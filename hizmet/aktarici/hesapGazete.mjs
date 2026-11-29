import { createHash } from "node:crypto";

const gruplar = {
  "Usul ve genel":
    /6100|3095|492 sayili|488 sayili|bilirkisi|avukatlik|vekalet|arabulucu|harc|gider avansi|kanuni faiz|tanik|amme alacak/,
  "İcra ve iflas": /2004 sayili|icra|iflas|nafaka|ihale|avukatlik|faiz|tahsil|harc/,
  "İş hukuku":
    /4857|1475|5510|4447|6356|is kanunu|asgari ucret|is kazasi|sosyal sigorta|gelir vergisi|kidem|sosyal guvenlik|damga vergisi|sendika/,
  Ceza: /5237|5271|5275|ceza|infaz|tekerrur|zamanasimi/,
  "Aile ve miras": /4721|7338|medeni kanun|nafaka|miras|veraset|intikal|uretici fiyat/,
  "Kira ve taşınmaz": /6098|2942|kira|tapu|tasinmaz|kamulastirma|fiyat endeks|gelir vergisi|deger artisi|harc/,
  Tazminat: /2918|6098|trafik|sigorta|tazminat|motorlu|karayollari/,
  Ticaret:
    /6102|5941|6769|ticaret|cek kanunu|sermaye|konkordato|patent|marka|pay devri|gelir vergisi|damga vergisi|harc/,
  "Vergi ve idare": /213 sayili|6183|2577|193 sayili|3065|vergi|amme alacak|gecikme zammi|idari yarg/,
};
const norm = (s) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
const sade = (s) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d{1,5});/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, " ")
    .trim();
const gunDegistir = (gun, fark) =>
  new Date(Date.parse(gun + "T12:00:00Z") + fark * 86400000).toISOString().slice(0, 10);
const gunAdres = (gun) =>
  "https://www.resmigazete.gov.tr/eskiler/" +
  gun.slice(0, 4) +
  "/" +
  gun.slice(5, 7) +
  "/" +
  gun.replaceAll("-", "") +
  ".htm";

export function gazeteEtki(html, gun) {
  const adres = gunAdres(gun),
    tarih = gun.replaceAll("-", "");
  const maddeler = new Set();
  for (const a of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try {
      url = new URL(a[1], adres);
    } catch {
      continue;
    }
    if (url.origin !== new URL(adres).origin || !url.pathname.startsWith(new URL(adres).pathname.slice(0, -4)))
      continue;
    if (!new RegExp(tarih + "(?:M[0-9]+)?[-.]", "i").test(url.pathname) || url.href === adres) continue;
    const baslik = sade(a[2]);
    if (baslik.length >= 8) maddeler.add(baslik);
  }
  const govde = sade(html);
  // A late extraordinary issue may only be announced in the day's footer.
  for (const m of govde.matchAll(/[^.]{0,100}mükerrer sayılı Resm[îi] Gazete[^.]{0,240}/giu)) maddeler.add(m[0].trim());
  if (!maddeler.size) return null;
  const pasaj = [...maddeler].join("\n");
  if (pasaj.length > 65000) return null;
  const metin = norm(pasaj),
    genel = /bazi kanunlar|anayasa mahkemesi|mukerrer/.test(metin);
  const gruplarEtki = Object.keys(gruplar).filter((g) => genel || gruplar[g].test(metin));
  return {
    pasaj,
    gruplar: gruplarEtki,
    adres,
    surum: createHash("sha256")
      .update(adres + "\n" + pasaj)
      .digest("hex"),
  };
}

async function gunuOku(gun, getir) {
  const yanit = await getir(gunAdres(gun), { signal: AbortSignal.timeout(10000), redirect: "error" });
  if (yanit.status !== 200 || !yanit.body) throw Error("Gazete alınamadı");
  const okuyucu = yanit.body.getReader(),
    parcalar = [];
  let toplam = 0;
  try {
    for (;;) {
      const { done, value } = await okuyucu.read();
      if (done) break;
      toplam += value.length;
      if (toplam > 2000000) {
        await okuyucu.cancel();
        throw Error("Gazete boyutu");
      }
      parcalar.push(value);
    }
  } finally {
    okuyucu.releaseLock();
  }
  const bayt = Buffer.concat(parcalar);
  const kod = /windows-1254|iso-8859-9/i.test(bayt.subarray(0, 2000).toString("latin1")) ? "windows-1254" : "utf-8";
  const etki = gazeteEtki(new TextDecoder(kod).decode(bayt), gun);
  if (!etki) throw Error("Fihrist okunamadı");
  return etki;
}

/** Keep unread issues and failures. Re-read yesterday for later supplements; catch up missed days in bounded batches. */
export async function hesapGazeteleri(
  once,
  getir,
  bugun = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date()),
) {
  const eski = Object.fromEntries(Object.entries(once).filter(([k]) => /^rg-\d{4}-\d{2}-\d{2}$/.test(k)));
  const gunler = Object.keys(eski)
    .map((k) => k.slice(3))
    .sort();
  const dun = gunDegistir(bugun, -1),
    son = gunler.at(-1) ?? dun;
  const bak = new Set([dun, bugun]);
  const bas = gunler[0] ?? dun;
  // Fill holes even after a wide outage. Always check the newest issues during recovery.
  for (let gun = bas; gun <= bugun && bak.size < 7; gun = gunDegistir(gun, 1)) if (!eski["rg-" + gun]) bak.add(gun);
  for (const gun of gunler) if (eski["rg-" + gun].hata && bak.size < 10) bak.add(gun);
  const sonuc = { ...eski };
  await Promise.all(
    [...bak].map(async (gun) => {
      const tablo = "rg-" + gun,
        kayit = eski[tablo] ?? { tablo, adres: gunAdres(gun), kabul: "" };
      try {
        sonuc[tablo] = { ...kayit, ...(await gunuOku(gun, getir)), hata: false };
      } catch {
        sonuc[tablo] = { ...kayit, hata: true };
      }
    }),
  );
  // Keep a contiguous recent window to backfill; only acknowledged, unchanged older snapshots expire.
  const sinir = gunDegistir(bugun, -45);
  const gaps = gunDegistir(son, 1) < dun || [...bak].some((g) => g < dun);
  if (!gaps)
    for (const k of Object.keys(sonuc).sort()) {
      const v = sonuc[k];
      if (k.slice(3) >= sinir || v.hata || v.acikIs || v.kabul !== v.pasaj) break;
      delete sonuc[k];
    }
  return sonuc;
}

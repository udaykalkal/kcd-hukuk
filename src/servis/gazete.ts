import { baslikNorm } from "../cekirdek/metin";

export interface GazeteMadde {
  id: string;
  tarih: string;
  baslik: string;
  bolum: "Yürütme ve idare" | "Yargı";
  tur: string;
  konular: string[];
}

const ATLA = new Set([
  "icin",
  "olan",
  "iliskin",
  "hakkinda",
  "sayili",
  "tarih",
  "madde",
  "karar",
  "bolum",
  "yonetmelik",
  "yonetmeligi",
  "teblig",
  "kanun",
  "kanunu",
  "kararname",
  "kararnamesi",
]);

function anahtar(s: string): string {
  return baslikNorm(s.replace(/[Ââ]/g, "a").replace(/[Îî]/g, "i").replace(/[Ûû]/g, "u"));
}

function kelimeler(baslik: string): string[] {
  const bulunan = new Set<string>();
  for (const parca of baslik.toLocaleLowerCase("tr").split(/[^a-zçğıöşü0-9]+/i)) {
    const k = parca.trim();
    if (k.length < 4) continue;
    if (ATLA.has(anahtar(k).toLocaleLowerCase("tr"))) continue;
    bulunan.add(k);
  }
  return [...bulunan].slice(0, 12);
}

function icerir(metin: string, ornek: string): boolean {
  return metin.includes(anahtar(ornek));
}

/**
 * "Yönetmelik" folds to YONETMELIK. The inflected "Yönetmeliği" softens the final K to G,
 * so the folded title is YONETMELIGI and a plain includes() misses it.
 */
function kok(metin: string, ornek: string): boolean {
  const k = anahtar(ornek);
  if (metin.includes(k)) return true;
  if (k.endsWith("K")) return metin.includes(`${k.slice(0, -1)}G`);
  return false;
}

function turBul(baslik: string, bolum: GazeteMadde["bolum"]): string {
  const b = anahtar(`${baslik} ${bolum}`);
  if (icerir(b, "anayasa")) return "AYM kararı";
  if (icerir(b, "yargıtay")) return "Yargıtay";
  if (icerir(b, "danıştay")) return "Danıştay";
  if (icerir(b, "uyuşmazlık")) return "Uyuşmazlık Mahkemesi";
  if (icerir(b, "cumhurbaşkanlığı kararname")) return "CBK";
  if (kok(b, "yönetmelik")) return "Yönetmelik";
  if (icerir(b, "tebliğ")) return "Tebliğ";
  if (icerir(b, "genelge")) return "Genelge";
  if (icerir(b, " kanun") || b.startsWith(anahtar("kanun"))) return "Kanun";
  return bolum === "Yargı" ? "Karar" : "Yayın";
}

function coz(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

/** The public issue pages declare windows-1254. A UTF-8 read drops Ü, İ, Ş and the section names. */
export function gazeteMetni(buf: Uint8Array): string {
  const onizleme = new TextDecoder("latin1").decode(buf.subarray(0, 1200)).toLocaleLowerCase("en");
  const kod = /charset\s*=\s*["']?\s*([a-z0-9-]+)/.exec(onizleme)?.[1] ?? "";
  const pencere = kod === "windows-1254" || kod === "iso-8859-9" || kod === "x-mac-turkish";
  return new TextDecoder(pencere ? "windows-1254" : "utf-8").decode(buf);
}

/** Titles from a public issue page. İlan and atama are left out. No office text is read. */
export function gazeteAyikla(html: string, tarih: string): GazeteMadde[] {
  const duz = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/\r?\n/g, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|tr|li|td|th)>/gi, "\n")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi, "\n@@$1@@")
    .replace(/<\/a>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  let bolum: "yurutme" | "yargi" | "ilan" | "atama" | "" = "";
  let ust: "yurutme" | "yargi" | "" = "";
  const yurutme: GazeteMadde[] = [];
  const yargi: GazeteMadde[] = [];
  const ekle = (ham: string) => {
    if (bolum !== "yurutme" && bolum !== "yargi") return;
    const baslik = coz(ham).replace(/^[–—\-.\s]+/, "");
    const ad = anahtar(baslik);
    if (baslik.length < 12 || baslik.length > 240) return;
    if (icerir(ad, "ana sayfa") || icerir(ad, "english") || icerir(ad, "önceki") || icerir(ad, "sonraki")) return;
    const hedef = bolum === "yargi" ? yargi : yurutme;
    if (hedef.some((m) => m.baslik === baslik)) return;
    const bolumAd = bolum === "yargi" ? "Yargı" : "Yürütme ve idare";
    hedef.push({
      id: `${tarih}-${bolum}-${hedef.length + 1}`,
      tarih,
      baslik,
      bolum: bolumAd,
      tur: turBul(baslik, bolumAd),
      konular: kelimeler(baslik),
    });
  };
  for (const ham of duz.split("\n")) {
    const satir = coz(ham);
    if (!satir) continue;
    const n = anahtar(satir);
    if (icerir(n, "ilan bölüm")) {
      bolum = "ilan";
      continue;
    }
    if (icerir(n, "yargı bölüm")) {
      bolum = "yargi";
      ust = "yargi";
      continue;
    }
    if (icerir(n, "yürütme") || icerir(n, "idare bölüm")) {
      bolum = "yurutme";
      ust = "yurutme";
      continue;
    }
    if (!satir.startsWith("@@") && n.length < 48 && icerir(n, "atama")) {
      bolum = "atama";
      continue;
    }
    if (!satir.startsWith("@@") && n.length < 48 && bolum === "atama" && ust) {
      bolum = ust;
      continue;
    }
    const bag = /^@@(\S+)@@\s*(.*)$/.exec(satir);
    if (!bag) continue;
    ekle(bag[2] ?? "");
  }
  return [...yurutme.slice(0, 12), ...yargi.slice(0, 8)];
}

export type GazeteSonuc =
  | { ok: true; tarih: string; maddeler: GazeteMadde[] }
  | { ok: false; metin: string };

/** The relay's gazette route: the day's public issue page as it is; the titles are picked out here. */
const AKTARICI_GAZETE = "/aktarici/gazete";

function baytlar(b64: string): Uint8Array {
  const ikili = atob(b64);
  const b = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) b[i] = ikili.charCodeAt(i);
  return b;
}

/**
 * The dev page reads `/gazete` (titles already picked out). A page served by the office relay asks the relay for the
 * issue page and picks the titles out itself. A page with neither says it cannot read the gazette.
 */
export async function gazeteGetir(gun: string, gelistirme = true, getir: typeof fetch = fetch): Promise<GazeteSonuc> {
  try {
    const yanit = await getir(gelistirme ? `/gazete?gun=${encodeURIComponent(gun)}` : `${AKTARICI_GAZETE}?gun=${encodeURIComponent(gun)}`);
    const govde = (await yanit.json().catch(() => null)) as { kod?: string; tarih?: string; maddeler?: GazeteMadde[]; govde?: string } | null;
    if (!yanit.ok) {
      if (govde?.kod === "gazete_yok") return { ok: false, metin: "Bu tarihte Resmî Gazete yayımlanmadı." };
      return { ok: false, metin: yanit.status === 404 || yanit.status === 401 ? "Resmî Gazete bu sayfada okunamıyor." : "Resmî Gazete okunamadı." };
    }
    if (govde && typeof govde.tarih === "string" && typeof govde.govde === "string") {
      return { ok: true, tarih: govde.tarih, maddeler: gazeteAyikla(gazeteMetni(baytlar(govde.govde)), govde.tarih) };
    }
    if (!govde || !Array.isArray(govde.maddeler) || typeof govde.tarih !== "string") return { ok: false, metin: "Resmî Gazete okunamadı." };
    return { ok: true, tarih: govde.tarih, maddeler: govde.maddeler };
  } catch {
    return { ok: false, metin: "Resmî Gazete bu sayfada okunamıyor." };
  }
}

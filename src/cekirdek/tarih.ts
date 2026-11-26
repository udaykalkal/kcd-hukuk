import { red, tamam, type Sonuc } from "./yanit";

/** "YYYY-MM-DD" */
export type IsoTarih = string & { readonly __b: "isoTarih" };

/** The injected clock. No module reads `Date` directly (docs/MIMARI.md §5). */
export type Saat = () => Date;

const ISTANBUL = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Europe/Istanbul, whatever the device's time zone. */
export function bugun(simdi: Date): IsoTarih {
  const p = Object.fromEntries(ISTANBUL.formatToParts(simdi).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}` as IsoTarih;
}

const ISTANBUL_SAAT = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** A moment as the office reads it, `GG.AA.YYYY SS:DD` in Istanbul; "" when it is no moment. */
export function anMetni(an: string): string {
  const d = new Date(an);
  return Number.isNaN(d.getTime()) ? "" : `${gunMetni(bugun(d))} ${ISTANBUL_SAAT.format(d)}`;
}

/** `GG.AA.YYYY SS:DD · <KISA AD>` for SON GÜNCELLEME (docs/sozlesme/genel.md §4). */
export function guncellemeDamgasi(simdi: Date, kisaAd: string): string {
  const [yil, ay, gun] = bugun(simdi).split("-");
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parca = Object.fromEntries(fmt.formatToParts(simdi).map((x) => [x.type, x.value]));
  let saat = `${parca.hour ?? "00"}:${parca.minute ?? "00"}`;
  if (saat.startsWith("24")) saat = `00:${saat.slice(3)}`;
  return `${gun}.${ay}.${yil} ${saat} · ${kisaAd.trim()}`;
}

const UZUN = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "22 Kasım 2026 Pazar" in Europe/Istanbul. */
export function uzunTarih(simdi: Date): string {
  return UZUN.format(simdi);
}

/** An ISO day ("2026-11-24", a time after it is ignored) as the lawyer writes it, "24.11.2026"; anything else is returned as it is. */
export function gunMetni(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

export interface Gun {
  iso: IsoTarih;
  kisa: string;
  sayi: string;
  bugunMu: boolean;
  haftaSonu: boolean;
}

const HAFTA = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const KISA = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", weekday: "short" });
const SAYI = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", day: "2-digit" });
const HAFTA_GUNU = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Istanbul", weekday: "short" });

/** Monday-first week containing this instant, in Europe/Istanbul. */
export function hafta(simdi: Date): Gun[] {
  const iso = bugun(simdi);
  const ogle = new Date(`${iso}T12:00:00+03:00`);
  const sira = HAFTA.indexOf(HAFTA_GUNU.format(ogle));
  return HAFTA.map((_, i) => {
    const gun = new Date(ogle.getTime() + (i - sira) * 86_400_000);
    return {
      iso: bugun(gun),
      kisa: KISA.format(gun),
      sayi: SAYI.format(gun),
      bugunMu: bugun(gun) === iso,
      haftaSonu: i >= 5,
    };
  });
}

const EPOK = Date.UTC(1899, 11, 30);

function isoYap(yil: number, ay: number, gun: number): Sonuc<IsoTarih> {
  if (ay < 1 || ay > 12 || gun < 1 || yil < 1000) return red("gecersiz_tarih");
  const d = new Date(Date.UTC(yil, ay - 1, gun));
  if (d.getUTCFullYear() !== yil || d.getUTCMonth() !== ay - 1 || d.getUTCDate() !== gun) return red("gecersiz_tarih");
  const a = String(ay).padStart(2, "0");
  const g = String(gun).padStart(2, "0");
  return tamam(`${yil}-${a}-${g}` as IsoTarih);
}

/**
 * A sheet date: a whole serial (days after 30.12.1899) or text GG.AA.YYYY, GG/AA/YYYY, GG.AA.YY, YYYY-AA-GG.
 * An impossible day is refused.
 */
export function tarihOku(girdi: string | number): Sonuc<IsoTarih> {
  if (typeof girdi === "number") {
    if (!Number.isInteger(girdi) || girdi <= 0 || girdi >= 80000) return red("gecersiz_tarih");
    const d = new Date(EPOK + girdi * 86_400_000);
    return isoYap(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = girdi.normalize("NFC").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return isoYap(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const tr = /^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})$/.exec(s);
  if (!tr) return red("gecersiz_tarih");
  const yy = tr[3] ?? "";
  const yil = yy.length === 4 ? Number(yy) : Number(yy) >= 70 ? 1900 + Number(yy) : 2000 + Number(yy);
  return isoYap(yil, Number(tr[2]), Number(tr[1]));
}

/** "SS:DD" from a time serial fraction or from S:DD, SS:DD, SS.DD. */
export function saatOku(girdi: string | number): Sonuc<string> {
  if (typeof girdi === "number") {
    if (!Number.isFinite(girdi) || girdi < 0 || girdi >= 1) return red("gecersiz_tarih");
    const saniye = Math.round(girdi * 24 * 60 * 60);
    if (saniye >= 24 * 60 * 60) return red("gecersiz_tarih");
    const dakika = Math.floor(saniye / 60);
    return tamam(`${String(Math.floor(dakika / 60)).padStart(2, "0")}:${String(dakika % 60).padStart(2, "0")}`);
  }
  const m = /^(\d{1,2})[:.](\d{2})(?::(\d{2}))?$/.exec(girdi.trim());
  if (!m) return red("gecersiz_tarih");
  const saat = Number(m[1]);
  const dakika = Number(m[2]);
  if (saat > 23 || dakika > 59) return red("gecersiz_tarih");
  return tamam(`${String(saat).padStart(2, "0")}:${String(dakika).padStart(2, "0")}`);
}

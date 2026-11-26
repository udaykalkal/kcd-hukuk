import { gorunenEsas, gorunenMahkeme, gorunenTaraf } from "../yazim";
import { gorevBasligiGorunen } from "../kayit/sorguTemizle";
import { baslikNorm } from "../../cekirdek/metin";
import type { BugunVeri } from "../bugun/sorgular";
import type { Rehber } from "../kisi/rehber";
import { durusmaZamani, yerelZaman } from "./zaman";

/** The five kinds of the one kind map (Deniz, Kiremit, Kum, Gök, Gül); the hearings and meetings of an arabuluculuk dosya are drawn as "arabuluculuk". */
export type OgeTuru = "durusma" | "sure" | "gorev" | "toplanti" | "arabuluculuk";
/** The kind of record behind an entry: what the row actions and the result form work on. */
export type KayitTuru = "durusma" | "sure" | "gorev" | "toplanti";
export type OgeDurumu = "acik" | "yapildi" | "gecmis_sonucsuz" | "gecikmis";

export const TUR_ADI: Record<OgeTuru, string> = { durusma: "Duruşma", sure: "Süre", gorev: "Görev", toplanti: "Toplantı", arabuluculuk: "Arabuluculuk" };
export const TUR_SIRASI: readonly OgeTuru[] = ["durusma", "sure", "gorev", "toplanti", "arabuluculuk"];

/** One entry of the calendar: a record of the office seen on its day. */
export interface TakvimOgesi {
  /** `tur:kayıtNo`, unique on the page. */
  id: string;
  tur: OgeTuru;
  /** The record's own kind (an arabuluculuk hearing is a "durusma" record). */
  kayitTur: KayitTuru;
  kayitNo: string;
  /** `YYYY-AA-GG`. */
  gun: string;
  /** `SS:DD`, only when the record has an hour. */
  saat?: string;
  /** How long it takes up, in minutes (hearing and toplantı: 60; süre and görev: 0). */
  sureDk: number;
  baslik: string;
  altBaslik: string;
  dosyaNo: string;
  /** The case number (esas) and the müvekkil's name, for the lists. */
  esas: string;
  muvekkil: string;
  /** The other side of its dosya. */
  karsi: string;
  /** The büro of its dosya, for the büro filter. */
  buro: string;
  /** The court (hearings only), the base of the "different city" rule. */
  yer: string;
  /** Short names of the people it concerns; empty when nobody is named. */
  kisiler: string[];
  durum: OgeDurumu;
}

export interface OgeSecenek {
  /** First and last day shown, both included. */
  bas: string;
  son: string;
  /** The clock, for "past" and "overdue". */
  simdi: Date;
  /** Only what concerns this person (short name), plus what nobody is in charge of. */
  kisi?: string;
  /** The person directory: every spelling of one person ("AD", "Asena", the full name, an e-mail) counts as that person's short name. */
  rehber?: Rehber;
  buro?: string;
  turler?: readonly OgeTuru[];
}

const kapali = (durum: string): boolean => /^(tamamland|yapıld)/i.test(durum.trim().toLocaleLowerCase("tr"));
const iptal = (durum: string): boolean => /^iptal/i.test(durum.trim().toLocaleLowerCase("tr"));
const norm = (s: string): string => baslikNorm(s);

/** Istanbul is UTC+3 all year: the local day and the local time of a clock reading. */
const yerel = yerelZaman;

const saatMi = (s: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(s.trim());
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
const trTam = (iso: string): string => `${trGun(iso)}.${iso.slice(0, 4)}`;

function kisilerKur(rehber: Rehber | undefined, ...kaynaklar: string[]): string[] {
  const cikti: string[] = [];
  for (const k of kaynaklar) {
    for (const parca of k.split(/[,;]/)) {
      const kisi = rehber?.coz(parca) ?? null;
      const t = kisi ? kisi.kisa || kisi.ad : parca.trim();
      if (t !== "" && !cikti.some((c) => norm(c) === norm(t))) cikti.push(t);
    }
  }
  return cikti;
}

/**
 * Hearings, süreler, görevler and toplantılar of the office that fall on the days from `bas` to `son`, each on one day,
 * sorted by day, then the timed ones by hour, then the rest by kind. A cancelled süre is left out; a finished record stays
 * (durum "yapildi") so the day still shows what was done. A süre sits on its safe date when it has one (as Bugün does).
 */
export function takvimOgeleri(v: BugunVeri, p: OgeSecenek): TakvimOgesi[] {
  const { gun: bugun, saat: simdiSaat } = yerel(p.simdi);
  const turler = p.turler ?? TUR_SIRASI;
  const dosya = (no: string) => v.dosyalar.find((d) => d.kayitNo === no);
  const muvekkilAdi = (no: string): string => v.muvekkiller.find((m) => m.kayitNo === dosya(no)?.muvekkilNo)?.ad ?? "";
  /** The client as a title line reads it (display only: the entry keeps `muvekkil` as typed). */
  const muvekkilGorunen = (no: string): string => gorunenTaraf(muvekkilAdi(no));
  const icinde = (g: string): boolean => g !== "" && g >= p.bas && g <= p.son;
  const arabuluculuk = (no: string): boolean => dosya(no)?.tur === "arabuluculuk";
  const karsiAdi = (no: string): string => dosya(no)?.karsi ?? "";
  const buroUygun = (no: string): boolean => !p.buro || (no !== "" && norm(dosya(no)?.buro ?? "") === norm(p.buro));
  const aranan = p.kisi ? (kisilerKur(p.rehber, p.kisi)[0] ?? p.kisi) : "";
  const kisiUygun = (k: string[]): boolean => !p.kisi || k.length === 0 || k.some((x) => norm(x) === norm(aranan));
  const cikti: TakvimOgesi[] = [];

  for (const d of v.durusmalar) {
    const tur: OgeTuru = arabuluculuk(d.dosya) ? "arabuluculuk" : "durusma";
    if (!turler.includes(tur) || !icinde(d.tarih) || !buroUygun(d.dosya)) continue;
    const kisiler = kisilerKur(p.rehber, d.katilan ?? "", dosya(d.dosya)?.sorumlu ?? "");
    if (!kisiUygun(kisiler)) continue;
    const saat = saatMi(d.saat) ? d.saat.trim() : undefined;
    const zaman = durusmaZamani({ tarih: d.tarih, ...(saat ? { saat } : {}), sonuclu: d.sonuclu }, p.simdi);
    cikti.push({
      id: `durusma:${d.kayitNo}`,
      tur,
      kayitTur: "durusma",
      kayitNo: d.kayitNo,
      gun: d.tarih,
      ...(saat ? { saat } : {}),
      sureDk: 60,
      baslik: (d.mahkeme ? gorunenMahkeme(d.mahkeme) : "") || d.dosya || `Duruşma · ${trTam(d.tarih)}`,
      esas: gorunenEsas(d.esas || dosya(d.dosya)?.esas || ""),
      muvekkil: muvekkilAdi(d.dosya),
      karsi: karsiAdi(d.dosya),
      altBaslik: [gorunenEsas(d.esas || dosya(d.dosya)?.esas || ""), muvekkilGorunen(d.dosya), d.dosya].filter((x) => x !== "").join(" · "),
      dosyaNo: d.dosya,
      buro: dosya(d.dosya)?.buro ?? "",
      yer: d.mahkeme,
      kisiler,
      durum: zaman === "sonuclandi" ? "yapildi" : zaman === "sonuc_bekleniyor" ? "gecmis_sonucsuz" : "acik",
    });
  }
  if (turler.includes("sure")) {
    for (const s of v.sureler) {
      const gun = s.guvenli || s.sonGun;
      if (iptal(s.durum) || !icinde(gun) || !buroUygun(s.dosya)) continue;
      const kisiler = kisilerKur(p.rehber, s.sorumlu || (dosya(s.dosya)?.sorumlu ?? ""));
      if (!kisiUygun(kisiler)) continue;
      cikti.push({
        id: `sure:${s.kayitNo}`,
        tur: "sure",
        kayitTur: "sure",
        kayitNo: s.kayitNo,
        gun,
        sureDk: 0,
        baslik: s.baslik || "Süre",
        altBaslik: [s.sonGun !== "" && s.sonGun !== gun ? `Son gün ${trGun(s.sonGun)}` : "", muvekkilGorunen(s.dosya), s.dosya].filter((x) => x !== "").join(" · "),
        dosyaNo: s.dosya,
        esas: gorunenEsas(dosya(s.dosya)?.esas ?? ""),
        muvekkil: muvekkilAdi(s.dosya),
        karsi: karsiAdi(s.dosya),
        buro: dosya(s.dosya)?.buro ?? "",
        yer: "",
        kisiler,
        durum: kapali(s.durum) ? "yapildi" : gun < bugun ? "gecikmis" : "acik",
      });
    }
  }
  for (const g of v.gorevler) {
    const toplanti = g.tur === "Toplantı";
    const tur: OgeTuru = toplanti ? (arabuluculuk(g.dosya) ? "arabuluculuk" : "toplanti") : "gorev";
    if (!turler.includes(tur) || iptal(g.durum) || !icinde(g.son) || !buroUygun(g.dosya)) continue;
    const kisiler = kisilerKur(p.rehber, g.sorumlu || (dosya(g.dosya)?.sorumlu ?? ""));
    if (!kisiUygun(kisiler)) continue;
    const saat = saatMi(g.saat) ? g.saat.trim() : undefined;
    const gecti = g.son < bugun || (toplanti && g.son === bugun && saat !== undefined && saat < simdiSaat);
    cikti.push({
      id: `${toplanti ? "toplanti" : "gorev"}:${g.kayitNo}`,
      tur,
      kayitTur: toplanti ? "toplanti" : "gorev",
      kayitNo: g.kayitNo,
      gun: g.son,
      ...(saat ? { saat } : {}),
      sureDk: toplanti ? 60 : 0,
      baslik: gorevBasligiGorunen(g.is) || (toplanti ? "Toplantı" : "Görev"),
      altBaslik: [muvekkilGorunen(g.dosya), g.dosya].filter((x) => x !== "").join(" · "),
      dosyaNo: g.dosya,
      esas: gorunenEsas(dosya(g.dosya)?.esas ?? ""),
      muvekkil: muvekkilAdi(g.dosya),
      karsi: karsiAdi(g.dosya),
      buro: dosya(g.dosya)?.buro ?? "",
      yer: "",
      kisiler,
      durum: kapali(g.durum) ? "yapildi" : gecti ? "gecikmis" : "acik",
    });
  }
  return ogeSirala(cikti);
}

/** The entries in the order the screen lists them: by day, the timed ones by hour, then by kind. */
export function ogeSirala(o: readonly TakvimOgesi[]): TakvimOgesi[] {
  const sira = (x: TakvimOgesi): number => TUR_SIRASI.indexOf(x.tur);
  return [...o].sort((a, b) => a.gun.localeCompare(b.gun) || (a.saat === undefined ? 1 : 0) - (b.saat === undefined ? 1 : 0) || (a.saat ?? "").localeCompare(b.saat ?? "") || sira(a) - sira(b) || a.kayitNo.localeCompare(b.kayitNo));
}

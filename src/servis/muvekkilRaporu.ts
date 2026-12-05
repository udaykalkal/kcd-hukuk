import type { PdfSatiri } from "../google/aktarici";
import { ALT_BILGI, BURO_ADI, KAPANIS, RAPOR_NOTU } from "./raporAnteti";
import { metinH, type Sayfa } from "./xlsx";

/** One part of a file inside the report; `liste` parts are written one bullet per line. */
export interface RaporParcasi {
  id: string;
  baslik: string;
  metin: string;
  /** False: the lawyer switched the part off; it is written nowhere. */
  acik?: boolean;
}

/** One file of the client as the report writes it. */
export interface RaporDosyasi {
  kayit: string;
  /** The line that heads the file: court, file number and subject. */
  baslik: string;
  merci: string;
  dosyaNo: string;
  konu: string;
  karsi: string;
  /** The label and value pairs printed under the heading. */
  kunye: readonly (readonly [string, string])[];
  bolumler: readonly RaporParcasi[];
}

export interface TopluRapor {
  muvekkil: string;
  hitap: string;
  bugunMetni: string;
  /** Only the files the lawyer ticked. */
  dosyalar: readonly RaporDosyasi[];
  /** What is asked of the client, one line each; empty leaves the part out. */
  beklenen: string;
  /** The money sentence; empty leaves the part out. */
  para: string;
  imza: string;
}

const GIRIS = "Büromuz tarafından takip edilen aşağıdaki dosyalarınızın bugün itibarıyla ulaştığı aşamayı bilgilerinize sunarız.";
/** The parts written one entry to a paragraph. */
export const LISTELI_BOLUMLER: readonly string[] = ["yapilan", "siradaki", "beklenen"];

const satirlari = (metin: string): string[] => metin.split("\n").map((x) => x.trim()).filter(Boolean);
/** A part as it is printed: nothing of a part the lawyer switched off. */
const yazilan = (b: RaporParcasi): string => (b.acik === false ? "" : b.metin);

/**
 * The next date of a report as the "Sıradaki önemli tarih" box says it: only the date (with the hour of a hearing) and the step it is for.
 * Reads the first line of the "Önümüzdeki Aşamalar ve Tarihler" text ("Duruşma: 12.12.2026 saat 10:00." or "Beyan süresi: son gün 14.12.2026.");
 * a line written by hand in another shape is shown whole, with no step.
 */
export function sonrakiTarih(satir: string): { tarih: string; adim: string } | null {
  if (!satir) return null;
  const m = /^(.*?):\s*(son gün\s+)?(\d{2}\.\d{2}\.\d{4})(?:\s+saat\s+(\d{1,2}:\d{2}))?\.?$/i.exec(satir);
  if (!m) return { tarih: satir, adim: "" };
  return { tarih: `${m[3]}${m[4] ? ` saat ${m[4]}` : ""}`, adim: `${m[1]}${m[2] ? " · son gün" : ""}` };
}

/** The parts of one file as both reports print them: the next date taken out into its box, and no part left without words. */
export function basilacakBolumler<B extends RaporParcasi>(bolumler: readonly B[]): { one: { tarih: string; adim: string } | null; bolumler: B[] } {
  const dolu = bolumler.filter((b) => yazilan(b).trim() !== "");
  const siradaki = satirlari(dolu.find((b) => b.id === "siradaki")?.metin ?? "");
  const one = sonrakiTarih(siradaki[0] ?? "");
  return { one, bolumler: dolu.map((b) => (b.id === "siradaki" && one ? { ...b, metin: siradaki.slice(1).join("\n") } : b)).filter((b) => b.metin.trim() !== "") };
}

const buyuk = (s: string) => s.toLocaleUpperCase("tr");

/**
 * The report as the server's PDF writer takes it, on the same paper as the case report: letterhead, confidential line,
 * title, each file with its fields, the next date in its box and numbered parts, signature, note and address.
 * Only parts with words in them are written.
 */
export function topluRaporPdf(r: TopluRapor): PdfSatiri[] {
  const p = (metin: string, ek: Partial<PdfSatiri> = {}): PdfSatiri => ({ parcalar: metin ? [{ metin }] : [], hiza: "left", sol: 0, asili: 0, once: 0, sonra: 3, boy: 10, ...ek });
  const metin = (x: string): PdfSatiri => p(x, { hiza: "both", sonra: 5 });
  const baslik = (x: string): PdfSatiri => p(buyuk(x), { kalin: true, aralik: 0.5, cizgi: true, once: 7, sonra: 4, birlikte: true });
  const bolum = (ad: string, yazi: string, liste: boolean): PdfSatiri[] => [baslik(ad), ...satirlari(yazi).map((x) => (liste ? p(x) : metin(x)))];
  const cikti: PdfSatiri[] = [
    p(buyuk("Kolan Coşkuner Doğan"), { boy: 20, ton: "gri", aralik: 1, sonra: 0 }),
    p("HUKUK  |  LAW", { boy: 11, ton: "gri", aralik: 1, sol: 2.75, cizgi: true, sonra: 10 }),
    p(buyuk("Gizli · Avukat–Müvekkil Gizliliğine Tabidir"), { boy: 8, ton: "vurgu", aralik: 0.6 }),
    p(`İstanbul, ${r.bugunMetni}`, { hiza: "right", sonra: 8 }),
    p(r.muvekkil, { kalin: true, sonra: 8 }),
    p(buyuk("Dosya Durum Raporu"), { boy: 17, aralik: 1.5, sonra: 8 }),
    ...(r.hitap.trim() ? [p(r.hitap.trim(), { sonra: 5 })] : []),
    metin(GIRIS),
  ];
  r.dosyalar.forEach((d, i) => {
    const { one, bolumler } = basilacakBolumler(d.bolumler);
    cikti.push(p(`${i + 1}. ${d.baslik}`, { boy: 11, kalin: true, once: 14, sonra: 4, birlikte: true }));
    cikti.push(...d.kunye.map(([ad, v]): PdfSatiri => p("", { parcalar: [{ metin: `${ad}: `, k: true }, { metin: v }], boy: 9, sonra: 1 })));
    if (one) cikti.push(p(buyuk("Sıradaki önemli tarih"), { boy: 8, ton: "vurgu", aralik: 0.6, sol: 0.3, once: 7, sonra: 0, zemin: true, birlikte: true }), p([one.tarih, one.adim].filter(Boolean).join("  ·  "), { boy: 11, kalin: true, sol: 0.3, zemin: true, sonra: 3 }));
    bolumler.forEach((b, n) => cikti.push(...bolum(`${i + 1}.${n + 1} ${b.baslik}`, b.metin, LISTELI_BOLUMLER.includes(b.id))));
  });
  if (satirlari(r.beklenen).length) cikti.push(...bolum("Sizden Beklenenler", r.beklenen, true));
  if (r.para.trim()) cikti.push(...bolum("Masraf Durumu", r.para, false));
  cikti.push({ ...metin(KAPANIS), once: 10, birlikte: true });
  cikti.push(...["Saygılarımızla,", ...satirlari(r.imza), BURO_ADI].map((x, n, a) => p(x, { hiza: "right", sonra: 1, ...(n === 0 ? { once: 6 } : {}), ...(n < a.length - 1 ? { birlikte: true } : {}) })));
  cikti.push(p(RAPOR_NOTU, { boy: 7.5, ton: "gri", hiza: "center", once: 24, sonra: 4, cizgi: true }));
  cikti.push(...ALT_BILGI.map((x, n) => p(x, { boy: 8.5, ton: n === ALT_BILGI.length - 1 ? "vurgu" : "gri", hiza: "center", sonra: 0, ...(n === ALT_BILGI.length - 1 ? { kalin: true } : {}) })));
  return cikti;
}

/** The same report as a workbook: one row per file, and one sheet of what concerns the whole report. */
export function topluRaporSayfalari(r: TopluRapor): Sayfa[] {
  const hucre = (v: string) => metinH(v, { sar: true });
  const bolum = (d: RaporDosyasi, id: string) => hucre(d.bolumler.filter((b) => b.id === id).flatMap((b) => satirlari(yazilan(b))).join("\n"));
  const baslik = ["Referansımız", "Mahkeme / merci", "Dosya no", "Konu", "Karşı taraf", "Güncel durum", "Yapılan işlemler", "Önümüzdeki aşamalar", "Hukuki değerlendirmemiz"];
  const genel: [string, string][] = [["Müvekkil", r.muvekkil], ["Rapor tarihi", r.bugunMetni], ["Sizden beklenenler", satirlari(r.beklenen).join("\n")], ["Masraf durumu", r.para.trim()], ["İmza", [r.imza.trim(), BURO_ADI].filter(Boolean).join("\n")], ["Not", RAPOR_NOTU]];
  return [
    { ad: "Dosyalar", baslikSatiri: true, genislik: [14, 28, 14, 24, 22, 36, 48, 36, 48], satirlar: [baslik.map((x) => metinH(x)), ...r.dosyalar.map((d) => [hucre(d.kayit), hucre(d.merci), hucre(d.dosyaNo), hucre(d.konu), hucre(d.karsi), bolum(d, "durum"), bolum(d, "yapilan"), bolum(d, "siradaki"), bolum(d, "degerlendirme")])] },
    { ad: "Rapor", genislik: [22, 90], satirlar: genel.filter(([, v]) => v !== "").map(([ad, v]) => [metinH(ad, { kalin: true }), hucre(v)]) },
  ];
}

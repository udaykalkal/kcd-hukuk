import type { Paragraf } from "../alan/belge/rol";
import { ALT_BILGI, BURO_ADI, RAPOR_NOTU } from "./raporAnteti";
import { metinH, type Sayfa } from "./xlsx";

/** One part of a file inside the report; `liste` parts are written one bullet per line. */
export interface RaporParcasi {
  id: string;
  baslik: string;
  metin: string;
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
const KAPANIS = "Gelişmeler oldukça sizi bilgilendirmeye devam edeceğiz. Her türlü sorunuz için bizimle iletişime geçebilirsiniz.";
const LISTELI: readonly string[] = ["yapilan", "siradaki"];

const satirlari = (metin: string): string[] => metin.split("\n").map((x) => x.trim()).filter(Boolean);

/** The report as a paper: the same lines become the PDF. Only parts with words in them are written. */
export function topluRaporKagidi(r: TopluRapor): Paragraf[] {
  const p = (metin: string, rol: NonNullable<Paragraf["rol"]>, ek: Partial<Paragraf> = {}): Paragraf => ({ metin, rol, rolSecildi: true, ...ek });
  const kalin = (metin: string): Paragraf => p(metin, "govde", { hiza: "sol", parcalar: [{ metin, k: true }] });
  const duz = (metin: string): Paragraf => p(metin, "govde");
  const madde = (metin: string): Paragraf => p(metin, "madde", { liste: "madde", hiza: "sol" });
  const bos = p("", "bos");
  const cikti: Paragraf[] = [p("Gizli · Avukat–Müvekkil Gizliliğine Tabidir", "tarih"), p(`İstanbul, ${r.bugunMetni}`, "tarih"), bos, kalin(r.muvekkil), bos, p("Dosya Durum Raporu", "baslik")];
  if (r.hitap.trim()) cikti.push(duz(r.hitap.trim()));
  cikti.push(duz(GIRIS));
  r.dosyalar.forEach((d, i) => {
    cikti.push(bos, kalin(`${i + 1}. ${d.baslik}`), p(d.kunye.map(([ad, v]) => `${ad}: ${v}`).join(" · "), "govde", { hiza: "sol" }));
    for (const b of d.bolumler) {
      const s = satirlari(b.metin);
      if (s.length) cikti.push(kalin(b.baslik), ...s.map(LISTELI.includes(b.id) ? madde : duz));
    }
  });
  if (satirlari(r.beklenen).length) cikti.push(bos, kalin("Sizden Beklenenler"), ...satirlari(r.beklenen).map(madde));
  if (r.para.trim()) cikti.push(bos, kalin("Masraf Durumu"), ...satirlari(r.para).map(duz));
  cikti.push(bos, duz(KAPANIS), p("Saygılarımızla,", "imza"), ...satirlari(r.imza).map((x) => p(x, "imza")), p(BURO_ADI, "imza"), bos);
  cikti.push(p(RAPOR_NOTU, "govde", { parcalar: [{ metin: RAPOR_NOTU, i: true }] }), ...ALT_BILGI.map((x) => p(x, "govde", { hiza: "orta" })));
  return cikti;
}

/** The same report as a workbook: one row per file, and one sheet of what concerns the whole report. */
export function topluRaporSayfalari(r: TopluRapor): Sayfa[] {
  const hucre = (v: string) => metinH(v, { sar: true });
  const bolum = (d: RaporDosyasi, id: string) => hucre(satirlari(d.bolumler.find((b) => b.id === id)?.metin ?? "").join("\n"));
  const baslik = ["Referansımız", "Mahkeme / merci", "Dosya no", "Konu", "Karşı taraf", "Güncel durum", "Yapılan işlemler", "Önümüzdeki aşamalar", "Hukuki değerlendirmemiz"];
  const genel: [string, string][] = [["Müvekkil", r.muvekkil], ["Rapor tarihi", r.bugunMetni], ["Sizden beklenenler", satirlari(r.beklenen).join("\n")], ["Masraf durumu", r.para.trim()], ["İmza", [r.imza.trim(), BURO_ADI].filter(Boolean).join("\n")], ["Not", RAPOR_NOTU]];
  return [
    { ad: "Dosyalar", baslikSatiri: true, genislik: [14, 28, 14, 24, 22, 36, 48, 36, 48], satirlar: [baslik.map((x) => metinH(x)), ...r.dosyalar.map((d) => [hucre(d.kayit), hucre(d.merci), hucre(d.dosyaNo), hucre(d.konu), hucre(d.karsi), bolum(d, "durum"), bolum(d, "yapilan"), bolum(d, "siradaki"), bolum(d, "degerlendirme")])] },
    { ad: "Rapor", genislik: [22, 90], satirlar: genel.filter(([, v]) => v !== "").map(([ad, v]) => [metinH(ad, { kalin: true }), hucre(v)]) },
  ];
}

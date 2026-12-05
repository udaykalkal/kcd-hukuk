import type { Kurus } from "../cekirdek/para";
import { temizYap, type Temiz } from "../cekirdek/temiz";
import { VERI_HATIRLATMA, VERI_KURALI, veriBlok, veriTemizle, yeniKapi } from "../cekirdek/veriBlok";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { akilliKes, belgeButcesiAdil, kesSecenegi } from "./kes";
import { adAdaylari, MaskeTablosu, maskeMetni, type MaskeSayilari } from "./maske";
import { gorevAdi, varsayilanKip, yonerge, type YonergeKipi } from "./yonerge";

export { akilliKes, belgeButcesiAdil };

export const ISLER = ["cevap", "ozet", "rapor", "yaz", "duzenle", "eksik", "arastir", "eposta", "takvim", "emsal", "gozden", "disa"] as const;
export type RaporTuru = "Durum" | "İnceleme" | "Karşılaştır" | "Kronoloji";

/** What the model may know about a file: a fixed list of fields, never money records, contact or identity columns (02-ASISTAN.md section 8). */
export interface IstekDosya {
  kayitNo?: string;
  muvekkil?: string;
  /** The client's contact person: used only to hide the name when names are hidden, never printed. */
  yetkili?: string;
  tur?: string;
  karsi?: string;
  sifat?: string;
  mahkeme?: string;
  esas?: string;
  konu?: string;
  /** The subject text of the file (what the case is about), beside the case type in `konu`. */
  konuMetni?: string;
  durum?: string;
  asama?: string;
  /** The saved summary: prior knowledge, weaker than the documents; internal jobs only. */
  ozet?: string;
  /** The last notes of the office; internal jobs only. */
  notlar?: readonly string[];
  /** The open tasks of the file (at most five, one line each); internal jobs only. */
  gorevler?: readonly string[];
  /** Names and dates of the files in the folder, no content; internal jobs only. The caller reads the folder, never this gate. */
  klasorEnvanteri?: readonly string[];
  gecikmis?: { baslik: string; tarih: string }[];
  sureler?: { baslik: string; tarih: string }[];
  durusmalar?: { tarih: string; saat?: string; konu?: string }[];
  gecmisDurusmalar?: { tarih: string; sonuc: string }[];
}

export interface IstekBelge {
  id: string;
  ad: string;
  metin: string;
  isaretli: boolean;
  kisaltildi?: boolean;
}

export interface Istek {
  is: string;
  soru: string;
  rapor?: RaporTuru;
  /** The mode of the answer; absent = the job's own (`varsayilanKip`). */
  kip?: YonergeKipi;
  /** No chat thread to answer a question in (summary card, slot fill, selection bar). */
  tekAtim?: boolean;
  /** The answer goes outside the office (client e-mail, client report): no summary, notes, folder list or internal code. Absent = decided by the job. */
  disMetin?: boolean;
  dosya?: IstekDosya;
  belgeler: IstekBelge[];
  acikBelge?: { ad: string; metin: string };
  /** The template the lawyer chose ("Bununla yaz", "Şablonla yaz"): its structure is kept, its fields are filled. */
  sablon?: { ad: string; metin: string };
  /** The style lock of the template (`sablonKilidi.sablonUslubuCikar`), made by the caller. */
  sablonKilidi?: string;
  /** Notes of the kind of paper being asked for (`belgeNotlariSec`), each marked "(doğrulanacak)" until a lawyer confirmed it. */
  belgeNotlari?: string[];
  talimat?: string;
  gizlenecekTutarlar: Kurus[];
  simdi: string;
  kim: string;
  /** Plate numbers are masked only when asked (default off). */
  maskePlaka?: boolean;
  adlariGizle?: boolean;
  /** The file's folder holds documents and none is read in this request (2.22.4). */
  klasorOkunmadi?: boolean;
  /** The last turns of the conversation, "Avukat: …" / "Asistan: …" one after the other. */
  konusma?: string;
  /** The selection with its neighbouring paragraphs (`secimBaglami`). */
  secim?: string;
  /** Characters of document text for this model (`modelButcesi`); default 360,000 in all and 200,000 for one document. */
  butce?: { toplam: number; her: number };
  /** The token of the fenced data blocks; drawn fresh for every request unless a test fixes it. */
  kapi?: string;
}

export interface Govde {
  istem: Temiz;
  /** The documents that went in: the record id, the name and the label the model sees (`B1`). */
  belgeler: { id: string; ad: string; etiket: string }[];
}

/** What `hazirla` hands back besides the request: the counts of what was masked and the way back to the real values. */
export interface Hazir {
  govde: Govde;
  iz: string;
  maske: MaskeSayilari;
  /** Real values back into a model answer. */
  geri(metin: string): string;
  /** The same for an answer that arrives in pieces; call `bitir` at the end. */
  geriAkis(ver: (parca: string) => void): { ver: (parca: string) => void; bitir: () => void };
}

const DOSYA_ANAHTAR = ["muvekkil", "tur", "sifat", "karsi", "mahkeme", "esas", "konu", "konuMetni", "durum", "asama"] as const;
const ONBIR = /(?<!\d)\d{11}(?!\d)/g;
const ACIK_BELGE_AZAMI = 60_000;
const OZET_AZAMI = 2_000;
const NOT_SAYISI = 5;
const NOT_AZAMI = 300;
const KLASOR_SAYISI = 25;
const GOREV_SAYISI = 5;
const KONUSMA_TUR = 6;
const TUR_BAS = 900;
const TUR_SON = 600;
const VARSAYILAN_BUTCE = { toplam: 360_000, her: 200_000 };

/** A date written 2026-12-04 (or 2026-12-04T…) as 04.12.2026; anything else as it came. */
const trTarih = (s: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  return m ? `${m[3]}.${m[2]}.${m[1]}` : s;
};

/** Today in Istanbul as 01.12.2026, from an instant (ISO with a zone), a plain ISO date or a Turkish "26.11.2026 10:00". */
function bugunGoster(simdi: string): string {
  const duz = /^(\d{4})-(\d{2})-(\d{2})$/.exec(simdi.trim());
  if (duz) return `${duz[3]}.${duz[2]}.${duz[1]}`;
  const tr = /^\s*(\d{2}\.\d{2}\.\d{4})/.exec(simdi);
  if (tr) return tr[1] ?? simdi;
  const d = new Date(simdi);
  if (Number.isNaN(d.getTime())) return trTarih(simdi);
  return new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

/**
 * The last six turns of a conversation written "Avukat: …" / "Asistan: …"; a long turn keeps its beginning and its end.
 * Text with no turn marks is one turn.
 */
export function konusmaKirp(konusma: string): string {
  const turlar = konusma.split(/\r?\n(?=(?:Avukat|Asistan):)/).map((t) => t.trim()).filter(Boolean);
  return turlar
    .slice(-KONUSMA_TUR)
    .map((t) => (t.length > TUR_BAS + TUR_SON + 40 ? `${t.slice(0, TUR_BAS)} [… ortası kısaltıldı …] ${t.slice(t.length - TUR_SON)}` : t))
    .join("\n");
}

function yazimlar(tutar: number): string[] {
  const mutlak = Math.abs(Math.trunc(tutar));
  const lira = Math.floor(mutlak / 100);
  const kurus = mutlak % 100;
  const duz = String(lira);
  const nokta = duz.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const bosluk = duz.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const virgul = duz.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (kurus === 0) {
    // a whole-lira amount with no grouping is only itself and its two zero-kuruş forms
    const aday = nokta === duz ? [duz, `${duz}.00`, `${duz},00`] : [nokta, bosluk, virgul, duz, `${nokta},00`, `${bosluk},00`, `${virgul}.00`, `${duz}.00`, `${duz},00`];
    return [...new Set(aday)];
  }
  const kk = String(kurus).padStart(2, "0");
  return [...new Set([`${nokta},${kk}`, `${bosluk},${kk}`, `${virgul}.${kk}`, `${duz}.${kk}`, `${duz},${kk}`])];
}

/** A whole-lira fee that, written bare, reads like a year: "2026". */
const yilGibi = (x: string): boolean => /^\d{4}$/.test(x) && Number(x) >= 1900 && Number(x) <= 2100;
const PARA = "(?:TL|TRY|₺|[Ll]ira|USD|EUR|€|\\$)";
/** Where a bare four-figure number is plainly a year or part of a case number: "2026/145", "145/2026", "2026 yılı", "Aralık 2026". */
const YIL_ONCESI = "(?<!\\d/)(?<!(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\\s)";
const YIL_SONRASI = "(?!/\\d|\\s*(?:yılı|Yılı|YILI|yılları|senesi))";

/** Every spelling of every fee figure in one pass, the longest first, so the labels are numbered in the order of the text. */
function tutarGizle(metin: string, tutarlar: readonly number[], tablo: MaskeTablosu): { metin: string; n: number } {
  const hepsi = [...new Set(tutarlar.flatMap(yazimlar))].sort((a, b) => b.length - a.length);
  const yazim = hepsi.filter((x) => !yilGibi(x));
  const yillar = hepsi.filter(yilGibi).join("|");
  let cikti = { metin, n: 0 };
  const sakla = (kalip: string): void => {
    const r = tablo.sakla(cikti.metin, new RegExp(kalip, "g"), "TUTAR"); // katman: baslik-degil
    cikti = { metin: r.metin, n: cikti.n + r.n };
  };
  if (yazim.length > 0) {
    // a space inside a spelling may be an ordinary space, a no-break space or a narrow one (PDF text uses all three)
    const secenek = yazim.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ \\u00a0\\u202f]")).join("|");
    sakla(`(?<![\\d.,])(?:${secenek})(?!\\d|(?:[.,]\\d))`);
  }
  if (yillar) {
    const sayi = `(?<![\\d.,])(?:${yillar})(?!\\d|(?:[.,]\\d))`;
    // beside a currency it is money, whatever else is written; elsewhere it is hidden unless it is plainly a year
    sakla(`${sayi}(?=\\s*(?:,-\\s*)?${PARA})`);
    sakla(`(?<=${PARA}\\s*)${sayi}`);
    sakla(`${YIL_ONCESI}${sayi}${YIL_SONRASI}`);
  }
  return cikti;
}

/** Phones, identity numbers and the like first; then what is left of 11-digit runs, then the office's fee figures (not in the question). */
function metinGizle(metin: string, tutarlar: readonly number[], soruMu: boolean, maske: (m: string) => string, tablo: MaskeTablosu): { metin: string; hane: number; tutar: number } {
  const hane = tablo.sakla(maske(metin), ONBIR, "NUMARA"); // katman: baslik-degil
  if (soruMu) return { metin: hane.metin, hane: hane.n, tutar: 0 };
  const tutar = tutarGizle(hane.metin, tutarlar, tablo);
  return { metin: tutar.metin, hane: hane.n, tutar: tutar.n };
}

/** The file's facts as lines. An outside paper (client e-mail, client report) gets no internal code, summary, notes or folder list. */
function dosyaBlok(dosya: IstekDosya | undefined, disMetinMi: boolean, tutarlar: readonly number[], maske: (m: string) => string, tablo: MaskeTablosu): { metin: string; hane: number; tutar: number } {
  if (!dosya) return metinGizle("yok", tutarlar, false, maske, tablo);
  const satirlar: string[] = [];
  if (dosya.kayitNo && !disMetinMi) satirlar.push(`Büro içi kayıt kodu (dış metne yazılmaz): ${dosya.kayitNo}`);
  const ham = dosya as IstekDosya & Record<string, unknown>;
  for (const anahtar of DOSYA_ANAHTAR) {
    const deger = ham[anahtar];
    if (typeof deger === "string" && deger.trim()) satirlar.push(`${anahtar}: ${deger.trim()}`);
  }
  for (const sure of dosya.gecikmis ?? []) satirlar.push(`Gecikmiş açık süre: ${sure.baslik} · Son gün ${trTarih(sure.tarih)}`);
  for (const sure of dosya.sureler ?? []) satirlar.push(`Açık süre: ${sure.baslik} · Son gün ${trTarih(sure.tarih)}`);
  for (const d of dosya.durusmalar ?? []) satirlar.push(`Gelecek duruşma: ${trTarih(d.tarih)} ${d.saat ?? ""} ${d.konu ?? ""}`.trim());
  for (const g of dosya.gecmisDurusmalar ?? []) satirlar.push(`Geçmiş duruşma: ${trTarih(g.tarih)} · ${g.sonuc}`);
  if (!disMetinMi) {
    if (dosya.ozet?.trim()) satirlar.push(`Kayıtlı dosya özeti (ön bilgi, belgelerden zayıf): ${dosya.ozet.trim().slice(0, OZET_AZAMI)}`);
    for (const n of (dosya.notlar ?? []).slice(-NOT_SAYISI)) satirlar.push(`Büro içi not (yalnız büro için): ${n.trim().slice(0, NOT_AZAMI)}`);
    for (const g of (dosya.gorevler ?? []).slice(0, GOREV_SAYISI)) satirlar.push(`Açık görev (yalnız büro için): ${g.trim().slice(0, NOT_AZAMI)}`);
    if (dosya.klasorEnvanteri?.length) satirlar.push(`Dosya klasöründeki belgeler (yalnız ad ve tarih listesi): ${dosya.klasorEnvanteri.slice(0, KLASOR_SAYISI).join("; ")}`);
  }
  return metinGizle(satirlar.join("\n") || "yok", tutarlar, false, maske, tablo);
}

/** A name made safe to stand in the trusted notice: one line, no fence, no heading of the request. */
const adTek = (ad: string): string => veriTemizle(ad).replace(/\s+/g, " ").trim().slice(0, 120);

/** The only function that may build a model request. */
export function hazirla(istek: Istek): Sonuc<Hazir> {
  if (!(ISLER as readonly string[]).includes(istek.is)) return red("is_gecersiz");
  if (!istek.soru.trim()) return red("soru_bos");
  const secilmeyen = istek.belgeler.find((b) => !b.isaretli);
  if (secilmeyen) return red("belge_secilmedi", { ad: secilmeyen.ad });

  const kip = istek.kip ?? varsayilanKip(istek.is);
  const kesSecenek = kesSecenegi(istek.is);
  const butce = belgeButcesiAdil(istek.belgeler, istek.butce?.toplam ?? VARSAYILAN_BUTCE.toplam, istek.butce?.her ?? VARSAYILAN_BUTCE.her, istek.soru, kesSecenek);
  const tutarlar = istek.gizlenecekTutarlar;
  const tablo = new MaskeTablosu();
  const adlar = istek.adlariGizle ? adAdaylari([istek.dosya?.muvekkil ?? "", istek.dosya?.yetkili ?? "", istek.dosya?.karsi ?? ""]) : { tam: [], tek: [] };
  const maske = (m: string) => tablo.maskele(m, { plaka: istek.maskePlaka === true, adlar: adlar.tam, tekAdlar: adlar.tek });
  const kapi = istek.kapi ?? yeniKapi();
  let hane = 0;
  let gelir = 0;
  const parca = (metin: string, soruMu = false) => {
    const g = metinGizle(metin, tutarlar, soruMu, maske, tablo);
    hane += g.hane;
    gelir += g.tutar;
    return g.metin;
  };

  const disMetinMi = istek.disMetin ?? (istek.is === "eposta" || (istek.is === "rapor" && istek.rapor === "Durum"));
  const dosya = dosyaBlok(istek.dosya, disMetinMi, tutarlar, maske, tablo);
  hane += dosya.hane;
  gelir += dosya.tutar;

  // documents are matched to their input by id, never by position (a skipped document shifts every position after it)
  const girdi = new Map(istek.belgeler.map((b) => [b.id, b] as const));
  const belgeler = butce.alinan.map((b, i) => {
    const g = metinGizle(b.metin, tutarlar, false, maske, tablo);
    hane += g.hane;
    gelir += g.tutar;
    const adG = metinGizle(girdi.get(b.id)?.ad ?? b.id, tutarlar, false, maske, tablo);
    hane += adG.hane;
    gelir += adG.tutar;
    return { id: b.id, etiket: `B${i + 1}`, ad: adG.metin, metin: g.metin, kisaltildi: b.kisaltildi || girdi.get(b.id)?.kisaltildi === true };
  });
  const adiBul = (id: string): string => {
    const g = metinGizle(girdi.get(id)?.ad ?? id, tutarlar, false, maske, tablo);
    hane += g.hane;
    gelir += g.tutar;
    return g.metin;
  };

  const acikKesik = istek.acikBelge ? akilliKes(istek.acikBelge.metin, ACIK_BELGE_AZAMI, istek.soru) : "";
  const acik = istek.acikBelge ? veriBlok(parca(istek.acikBelge.ad), parca(acikKesik), kapi) : "";
  const sablon = istek.sablon ? veriBlok(parca(istek.sablon.ad), parca(istek.sablon.metin), kapi) : "";
  const talimat = istek.talimat ? veriTemizle(parca(istek.talimat)) : "";
  const soru = veriTemizle(parca(istek.soru.trim(), true)).replace(new RegExp(`VERI-${kapi}`, "g"), "VERI-…"); // katman: baslik-degil

  const kisaltilan = [...belgeler.filter((b) => b.kisaltildi).map((b) => adTek(b.ad)), ...(istek.acikBelge && acikKesik.length < istek.acikBelge.metin.length ? [adTek(parca(istek.acikBelge.ad))] : [])];
  const okunamayan = butce.atlanan.map((id) => adTek(adiBul(id)));
  const kapsam = [
    kisaltilan.length ? `Orta bölümü kısaltılan belgeler: ${kisaltilan.join(", ")}.` : "",
    okunamayan.length ? `Sığmadığı için hiç okunamayan belgeler: ${okunamayan.join(", ")}.` : "",
    istek.klasorOkunmadi ? `Bu dosyanın klasöründeki belgelerin hiçbiri bu istekte okunmadı. Okumuş gibi yazma; belgelerdeki olguları varsayma.${kip === "duz" ? " Yanıtın başında yalnız kayıt bilgilerine dayandığını bir cümleyle söyle." : ""}` : "",
  ].filter(Boolean);

  const belgeBlok = belgeler.length
    ? "OKUNACAK BELGELER\n" + belgeler.map((b) => veriBlok(`[${b.etiket}] ${b.ad}`, b.metin, kapi)).join("\n")
    : "OKUNACAK BELGELER: yok (yalnız dosya bilgileri).";

  const kuralMetni = yonerge(istek.is, istek.rapor, {
    belgeVar: belgeler.length > 0,
    acikBelgeVar: Boolean(istek.acikBelge || istek.secim),
    sablonVar: Boolean(istek.sablon),
    ...(istek.sablonKilidi ? { sablonKilidi: istek.sablonKilidi } : {}),
    dosyaVar: Boolean(istek.dosya),
    ...(istek.kip ? { kip: istek.kip } : {}),
    ...(istek.tekAtim ? { tekAtim: true } : {}),
    ...(istek.belgeNotlari?.length ? { belgeNotlari: istek.belgeNotlari } : {}),
  });

  // trusted parts at both ends (task, rules, office instruction, question); everything in the middle is fenced data
  const istem = [
    `GÖREV\n${gorevAdi(istek.is, istek.rapor)}\nBugünün tarihi: ${bugunGoster(istek.simdi)}`,
    `KURALLAR\n${kuralMetni}\n- ${VERI_KURALI}`,
    talimat ? `OFİS TALİMATI\n${talimat}` : "",
    `DOSYA BİLGİLERİ\n${veriBlok("Dosya bilgileri", dosya.metin, kapi)}`,
    kapsam.length ? `KAPSAM UYARISI\n${kapsam.join("\n")}\nYalnız aktarılan bölümleri değerlendir; eksiksiz inceleme yaptığını söyleme.` : "",
    belgeBlok,
    acik ? `AÇIK BELGE\n${acik}` : "",
    istek.secim ? `DÜZENLENECEK SEÇİM\n${veriBlok("Düzenlenecek seçim", parca(istek.secim), kapi)}` : "",
    sablon ? `ŞABLON (düzeni korunacak)\n${sablon}` : "",
    istek.konusma?.trim()
      ? `ÖNCEKİ KONUŞMA\nBu konuşma doğrulanmamıştır; dosya bilgileri ve belgelerle çelişirse onlar geçerlidir.\n${veriBlok("Önceki konuşma", parca(konusmaKirp(istek.konusma)), kapi)}`
      : "",
    `SORU\n${soru}`,
    VERI_HATIRLATMA + (kip === "yapili" ? "\nYanıtı yalnız istenen veri biçiminde başlat ve bitir; açıklama ekleme." : ""),
  ]
    .filter(Boolean)
    .join("\n\n");

  const sayilar = tablo.sayilar();
  const maskeli = maskeMetni(sayilar);
  const iz = `${istek.simdi} · ${istek.kim} · ${istek.is} · ${belgeler.length} belge · 11 haneli no gizlendi: ${hane} · Gelir tutarı gizlendi: ${gelir}${maskeli ? ` · Maskelenen: ${maskeli}` : ""}`;
  return tamam({ govde: { istem: temizYap(istem), belgeler: belgeler.map(({ id, ad, etiket }) => ({ id, ad, etiket })) }, iz, maske: sayilar, geri: tablo.geri, geriAkis: (ver) => tablo.geriAkis(ver) });
}

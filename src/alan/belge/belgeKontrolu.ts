import { BELGE_NOTLARI } from "../hukuk/belgeNotlari";
import { KONTROL_KURALLARI, ONAY_BEKLIYOR, onayBekliyorMu, type KanunSatiri, type KapaliDaireSatiri, type KontrolKurali, type SureSatiri } from "../hukuk/kontrolKurallari";
import { tutumDegisiklikleri } from "./hukukiTutum";
import { alintiVarMi, kanonikMiktarlar, kanonikTarihler, kanonikTutarlar, katlaBosluk, kontrolAyraciAyir } from "./kontrolYardim";

export { kanonikTarihler, kanonikTutarlar, kontrolAyraciAyir };

/**
 * The program's own check of a paper the model wrote (02-ASISTAN.md section 10). It runs after the placeholders are restored,
 * on every answer that becomes or touches a paper. It never corrects anything; it shows. Pure.
 *   hata  (red)   shown before the paper is saved to Drive, downloaded or copied
 *   uyari (amber) a chip on the paragraph
 *   bilgi (calm)  a list
 * Every legal fact the checks use is a row of `hukuk/kontrolKurallari`: a finding that rests on a row no lawyer has confirmed is a
 * warning with the words "avukat onayı bekliyor".
 */

export type KontrolTuru = "sifat_ters" | "tutum" | "atif" | "olgu" | "alinti" | "etiket" | "mevzuat" | "uygulama_dili" | "eski_sablon_sizintisi";

export interface KontrolBulgusu {
  /** The paragraph, counted from 1 over the non-empty lines; 0 when the finding concerns the whole text. */
  paragraf: number;
  seviye: "hata" | "uyari" | "bilgi";
  tur: KontrolTuru;
  /** The words as written in the paper. */
  metin: string;
  aciklama: string;
}

/** What the checker knows of the file: names, side, and every date it holds (hearings, deadlines). */
export interface KontrolDosyasi {
  kayitNo?: string;
  muvekkil?: string;
  sifat?: string;
  karsi?: string;
  mahkeme?: string;
  esas?: string;
  durusmalar?: readonly { tarih: string; saat?: string }[];
  gecmisDurusmalar?: readonly { tarih: string }[];
  sureler?: readonly { baslik?: string; tarih: string }[];
  gecikmis?: readonly { baslik?: string; tarih: string }[];
}

export interface KontrolGirdisi {
  /** The documents that were read (and the lawyer's own question, when it holds facts): what a fact is checked against. */
  kaynaklar: readonly { ad: string; metin: string }[];
  dosya?: KontrolDosyasi;
  /** Today, `YYYY-MM-DD` or `GG.AA.YYYY`. */
  bugun?: string;
  /** The citations of the decisions the lawyer chose ("Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567"). */
  verilenKararlar?: readonly string[];
  /** The text of an old paper used as a sample: what it holds and the file does not is a leftover. */
  sablonMetni?: string;
  /** The paper goes outside the office (court, other side, client). */
  disMetinMi?: boolean;
  /** The legal rows; a test brings its own. Default: `KONTROL_KURALLARI`. */
  kurallar?: readonly KontrolKurali[];
}

export interface KontrolSonucu {
  temizMetin: string;
  kontrolNotlari: string[];
  bulgular: KontrolBulgusu[];
}

// ── what a record code looks like: the prefixes are the ones the program makes (D dosya, M müvekkil, E süre, T tebliğ, G görev,
// H etkinlik, N not, A anlaşma, X masraf; BK belge, YZ yazışma, EM emanet, HT hatırlatma) followed by exactly four digits
const KAYIT_KODU = /(?<![\p{L}\d_-])(?:BK|YZ|EM|HT|[DMETGHNAX])-(\d{4})(?:-[a-z0-9]{3})?(?![\p{L}\d])/gu;
// the last two only with their number: a template may well hold a blank written "[TUTAR]"
const BOZUK_MASKE = /\[(?:(?:IBAN|EPOSTA|KART|TELEFON|TCKN|VKN|PLAKA|TARAF)[^\]\n]{0,24}|(?:TUTAR|NUMARA)[\s_-]*\d[^\]\n]{0,16})\]/giu;
const KALAN_ALAN = /\{\{[^}\n]{0,40}\}\}/g;
const ACIK_DOLDURULACAK = /\[DOLDURULACAK(?:[^\]\n]*)$/gmu;
const GIZLEME_ISARETI = /\[(?:Gelir tutarı|11 haneli no) gizlendi\]/u;

const BIR = new Set(["davaci", "alacakli", "musteki", "basvuran", "katilan", "magdur"]);
const IKI = new Set(["davali", "borclu", "supheli", "sanik", "suca suruklenen cocuk", "hukumlu", "karsi taraf"]);
const ETIKET_SATIRI = /^(davaci|davali|alacakli|borclu|musteki|supheli|sanik|suca suruklenen cocuk|hukumlu|basvuran|karsi taraf|katilan|magdur)\s*:/;
const VEKIL_SATIRI = /^(vekili|vekilleri|mudafii|mudafisi|mudafileri)\s*:/;
const YEMIN_SANIK = new Set(["supheli", "sanik", "suca suruklenen cocuk", "hukumlu"]);

const taraf = (etiket: string): "bir" | "iki" | null => (BIR.has(etiket) ? "bir" : IKI.has(etiket) ? "iki" : null);

/** The level of a finding that rests on a legal row: a warning with the lawyer's-yes note while the row is unconfirmed, an error after. */
function satirSeviyesi(satir: Pick<KontrolKurali, "avukatOnayi">): { seviye: "hata" | "uyari"; ek: string } {
  return onayBekliyorMu(satir) ? { seviye: "uyari", ek: ` (${ONAY_BEKLIYOR})` } : { seviye: "hata", ek: "" };
}

/** Everything a file holds as one text: the checker looks for a date or an amount in it. */
function dosyaMetni(d: KontrolDosyasi | undefined): string {
  if (!d) return "";
  const parca: string[] = [];
  for (const v of Object.values(d)) {
    if (typeof v === "string") parca.push(v);
    else if (Array.isArray(v)) for (const o of v) if (o && typeof o === "object") parca.push(...Object.values(o as Record<string, unknown>).filter((x): x is string => typeof x === "string"));
  }
  return parca.join("\n");
}

const kisaAnahtar = (s: string): string => katlaBosluk(s).replace(/[^a-z]/g, "");

const GOREV_SOZLERI = "davacı|davalı|müvekkil\\w*|kiracı|kiraya veren|borçlu|alacaklı|sanık|şüpheli|müşteki|katılan|vekili|av\\.|sayın|bay|bayan";
const AD_KELIME = "[\\p{Lu}][\\p{L}’']{2,}";
const SABLON_ADI = new RegExp(`(?:${GOREV_SOZLERI})\\s*[:\\-–]?\\s+((?:${AD_KELIME}\\s+){1,2}${AD_KELIME})`, "giu");
const HUKUK_SOZU = new Set(["davacı", "davalı", "mahkeme", "mahkemesi", "sayın", "vekili", "müvekkil", "kiracı", "kiraya", "veren", "borçlu", "alacaklı", "sanık", "şüpheli", "müşteki", "katılan", "türk", "hukuk", "ceza", "asliye", "sulh", "icra", "dairesi", "bay", "bayan", "av"]);

/** Person-like names of an old paper: two or three capitalised words after a role word, no legal vocabulary. */
function sablonAdlari(sablon: string): string[] {
  const adlar: string[] = [];
  for (const m of sablon.matchAll(SABLON_ADI)) {
    const kelimeler = (m[1] ?? "").split(/\s+/).filter((w) => !HUKUK_SOZU.has(w.toLocaleLowerCase("tr")));
    if (kelimeler.length >= 2) adlar.push(kelimeler.join(" "));
  }
  return [...new Set(adlar)];
}

const dogrudan = (r: RegExp, m: string): RegExpExecArray | null => new RegExp(r.source, r.flags.replace("g", "")).exec(m);

/** The paper's own check. `hamMetin` is the model's answer after the placeholders were restored. */
export function belgeKontrolu(hamMetin: string, girdi: KontrolGirdisi): KontrolSonucu {
  const { temizMetin, kontrolNotlari } = kontrolAyraciAyir(hamMetin);
  const bulgular: KontrolBulgusu[] = [];
  const ekle = (b: KontrolBulgusu): void => {
    if (!bulgular.some((x) => x.paragraf === b.paragraf && x.tur === b.tur && x.metin === b.metin)) bulgular.push(b);
  };
  const paragraflar = temizMetin.split(/\r?\n+/).filter((p) => p.trim() !== "");
  const kurallar = girdi.kurallar ?? KONTROL_KURALLARI;
  const kural = <T extends KontrolKurali>(id: string): T | undefined => kurallar.find((k) => k.id === id) as T | undefined;

  const dosyaYazisi = dosyaMetni(girdi.dosya);
  const kaynakMetni = girdi.kaynaklar.map((k) => k.metin).join("\n");
  const tumKaynak = [dosyaYazisi, girdi.bugun ?? "", kaynakMetni, ...(girdi.verilenKararlar ?? [])].join("\n");
  const kaynakKat = katlaBosluk(tumKaynak);
  const kaynakVar = girdi.kaynaklar.length > 0 || Boolean(girdi.dosya);
  const kaynakTarih = new Set(kanonikTarihler(tumKaynak).map((x) => x.iso));
  const kaynakTutar = new Set(kanonikTutarlar(tumKaynak).map((x) => x.kurus));
  const kaynakMiktar = new Set(kanonikMiktarlar(tumKaynak).map((x) => x.anahtar));
  const kaynakNo = new Set(tumKaynak.match(/\d{4}\/\d+/g) ?? []);

  // ── 1. the party's side, and the counsel line under our own client
  const biz = girdi.dosya?.muvekkil && girdi.dosya.sifat ? { ad: katlaBosluk(girdi.dosya.muvekkil), sifat: katlaBosluk(girdi.dosya.sifat) } : null;
  const bizTaraf = biz ? taraf(biz.sifat) : null;
  if (biz && bizTaraf) {
    let sonEtiket: "bir" | "iki" | null = null;
    let altinda = { biz: false, karsi: false, bizVekilSozu: "" };
    paragraflar.forEach((p, i) => {
      const pk = katlaBosluk(p);
      const e = ETIKET_SATIRI.exec(pk);
      if (e) {
        const t = taraf(e[1] ?? "");
        sonEtiket = t;
        if (t && t !== bizTaraf && pk.includes(biz.ad)) {
          ekle({ paragraf: i + 1, seviye: "hata", tur: "sifat_ters", metin: p.slice(0, 120), aciklama: `Müvekkil kayıtta “${girdi.dosya?.sifat}” iken metinde karşı tarafın sıfatı altında yazılmış.` });
        }
        return;
      }
      const v = VEKIL_SATIRI.exec(pk);
      if (v && sonEtiket) {
        if (sonEtiket === bizTaraf) {
          altinda = { ...altinda, biz: true, bizVekilSozu: v[1] ?? "" };
        } else {
          altinda = { ...altinda, karsi: true };
          ekle({ paragraf: i + 1, seviye: "uyari", tur: "sifat_ters", metin: p.slice(0, 120), aciklama: "Vekil ya da müdafi satırı müvekkilin değil, karşı tarafın altında görünüyor." });
        }
      }
    });
    // counsel written only under the other side, none under our client: an error (the line above was the hint, this is the judgment)
    if (altinda.karsi && !altinda.biz) {
      const i = bulgular.findIndex((b) => b.tur === "sifat_ters" && b.seviye === "uyari");
      const b = bulgular[i];
      if (b) bulgular[i] = { ...b, seviye: "hata" };
    } else if (altinda.karsi) {
      const i = bulgular.findIndex((b) => b.tur === "sifat_ters" && b.seviye === "uyari");
      if (i >= 0) bulgular.splice(i, 1);
    }
    // "müdafii" for a suspect or accused, "vekili" for the others (row B9 of the list of notes; a lawyer's yes comes with the rows)
    if (altinda.biz) {
      const supheli = YEMIN_SANIK.has(biz.sifat);
      const yanlis = supheli ? altinda.bizVekilSozu.startsWith("vekil") : altinda.bizVekilSozu.startsWith("mudafi");
      const b9 = kural("B9") ?? BELGE_NOTLARI.find((n) => n.id === "B9");
      if (yanlis && b9) {
        const s = satirSeviyesi(b9);
        ekle({ paragraf: 0, seviye: s.seviye, tur: "sifat_ters", metin: supheli ? "VEKİLİ" : "MÜDAFİİ", aciklama: `${supheli ? "Şüpheli ya da sanık için avukat “müdafii” olarak yazılır" : "Şüpheli ya da sanık olmayan müvekkil için avukat “vekili” olarak yazılır"}.${s.ek}` }); // katman: baslik-degil
      }
    }
  }

  // ── 2. a flipped admit / deny statement
  for (const deg of tutumDegisiklikleri(tumKaynak, temizMetin)) {
    ekle({ paragraf: 0, seviye: "hata", tur: "tutum", metin: deg, aciklama: "Kabul ya da ret beyanı kaynaktakiyle çelişiyor." });
  }

  // ── what an old sample holds that the file does not
  const sablon = girdi.sablonMetni ?? "";
  const eskiTarih = new Set(sablon ? kanonikTarihler(sablon).map((x) => x.iso).filter((d) => !kaynakTarih.has(d)) : []);
  const eskiTutar = new Set(sablon ? kanonikTutarlar(sablon).map((x) => x.kurus).filter((t) => !kaynakTutar.has(t)) : []);
  const eskiNo = new Set(sablon ? (sablon.match(/\d{4}\/\d+/g) ?? []).filter((n) => !kaynakNo.has(n)) : []);
  const eskiAd = sablon ? sablonAdlari(sablon).filter((a) => !kaynakKat.includes(katlaBosluk(a))) : [];

  const bilinenNo = (metin: string): boolean => (metin.match(/\d{4}\/\d+/g) ?? []).every((n) => kaynakNo.has(n));
  const kapali = kural<KapaliDaireSatiri>("A2");
  const yilKanun = kural<KanunSatiri>("A1");
  const sureler = ["A3", "A4", "A5"].flatMap((id) => {
    const s = kural<SureSatiri>(id);
    return s ? [s] : [];
  });

  paragraflar.forEach((p, idx) => {
    const pNo = idx + 1;
    const pk = katlaBosluk(p);

    // ── 3. broken or left-over placeholders, hidden-value markers, the program's own record code
    for (const m of p.matchAll(BOZUK_MASKE)) ekle({ paragraf: pNo, seviye: "hata", tur: "etiket", metin: m[0], aciklama: "Gizlilik etiketi açılmamış ya da bozulmuş; gerçek değer metne dönmemiş." });
    for (const m of p.matchAll(KALAN_ALAN)) ekle({ paragraf: pNo, seviye: "hata", tur: "etiket", metin: m[0], aciklama: "Doldurulmamış şablon alanı kalmış." });
    for (const m of p.matchAll(ACIK_DOLDURULACAK)) ekle({ paragraf: pNo, seviye: "hata", tur: "etiket", metin: m[0].slice(0, 80), aciklama: "[DOLDURULACAK: …] işareti kapanmamış." });
    if (girdi.disMetinMi) {
      if (GIZLEME_ISARETI.test(p)) ekle({ paragraf: pNo, seviye: "hata", tur: "etiket", metin: p.slice(0, 80), aciklama: "Gizleme işareti dış metinde bırakılmış; gerçek değeri yazın." });
      for (const m of p.matchAll(KAYIT_KODU)) {
        const yil = Number(m[1]);
        if (yil >= 1900 && yil <= 2100 && m[0] !== girdi.dosya?.kayitNo) continue; // a year, not a record number
        ekle({ paragraf: pNo, seviye: "hata", tur: "uygulama_dili", metin: m[0], aciklama: "Büro içi kayıt kodu dış metne yazılmış; mahkeme esas numarasını kullanın." });
      }
    }

    // ── 4. quotes
    if (girdi.kaynaklar.length > 0) {
      for (const m of p.matchAll(/“([^”]{20,})”|"([^"\n]{20,})"|«([^»]{20,})»/g)) {
        const q = (m[1] ?? m[2] ?? m[3] ?? "").trim();
        if (!alintiVarMi(q, katlaBosluk(kaynakMetni))) ekle({ paragraf: pNo, seviye: "uyari", tur: "alinti", metin: q.slice(0, 120), aciklama: "Tırnak içi söz okunan belgelerde birebir bulunamadı." });
      }
    }

    // ── 5. dates and amounts: one canonical form, so 15.12.2026 = 2026-12-15 and 50.000 TL = 50.000,00 TL
    for (const t of kanonikTarihler(p)) {
      if (eskiTarih.has(t.iso)) ekle({ paragraf: pNo, seviye: "hata", tur: "eski_sablon_sizintisi", metin: t.ham, aciklama: "Örnek olarak kullanılan eski belgeden kalmış bir tarih; bu dosyaya ait değil." });
      else if (kaynakVar && !kaynakTarih.has(t.iso)) ekle({ paragraf: pNo, seviye: "uyari", tur: "olgu", metin: t.ham, aciklama: "Bu tarih dosya bilgilerinde ve okunan belgelerde görülmedi." });
    }
    for (const a of kanonikTutarlar(p)) {
      if (eskiTutar.has(a.kurus)) ekle({ paragraf: pNo, seviye: "hata", tur: "eski_sablon_sizintisi", metin: a.ham, aciklama: "Örnek olarak kullanılan eski belgeden kalmış bir tutar; bu dosyaya ait değil." });
      else if (kaynakVar && !kaynakTutar.has(a.kurus)) ekle({ paragraf: pNo, seviye: "uyari", tur: "olgu", metin: a.ham, aciklama: "Bu tutar dosya bilgilerinde ve okunan belgelerde görülmedi." });
    }
    // a duration, a count, an area or a percentage (`45 gün`, `%20`, `150 m²`): a warning when no source holds the same quantity
    for (const q of kanonikMiktarlar(p)) {
      if (kaynakVar && !kaynakMiktar.has(q.anahtar)) ekle({ paragraf: pNo, seviye: "uyari", tur: "olgu", metin: q.ham, aciklama: "Bu süre ya da miktar dosya bilgilerinde ve okunan belgelerde görülmedi." });
    }
    for (const n of p.match(/\d{4}\/\d+/g) ?? []) if (eskiNo.has(n)) ekle({ paragraf: pNo, seviye: "hata", tur: "eski_sablon_sizintisi", metin: n, aciklama: "Örnek olarak kullanılan eski belgeden kalmış bir dosya numarası." });
    for (const a of eskiAd) if (pk.includes(katlaBosluk(a))) ekle({ paragraf: pNo, seviye: "hata", tur: "eski_sablon_sizintisi", metin: a, aciklama: "Örnek olarak kullanılan eski belgeden kalmış bir ad; bu dosyaya ait değil." });

    // ── 6. statutes: a law number with another law's name, an old appeal period, a citation to verify (never an error, never blocks)
    if (yilKanun) {
      const kisalar = yilKanun.kanunlar.map((k) => k.kisa.replace(/[.]/g, "\\.").replace(/ /g, "\\s*")).join("|");
      const re = new RegExp(`(?<![\\d])(\\d{4})\\s+sayılı\\s+(?:(?!\\d{4}\\s+sayılı)[^.,;\\n]){0,45}?(?<![\\p{L}])(${kisalar})(?![\\p{L}])`, "giu");
      for (const m of p.matchAll(re)) {
        const beklenen = yilKanun.kanunlar.find((k) => k.no === m[1]);
        if (beklenen && kisaAnahtar(beklenen.kisa) !== kisaAnahtar(m[2] ?? "")) {
          const s = satirSeviyesi(yilKanun);
          ekle({ paragraf: pNo, seviye: s.seviye, tur: "mevzuat", metin: m[0], aciklama: `${m[1]} sayılı kanun ${beklenen.kisa}’dir; kanun numarası ile kısa adı uyuşmuyor.${s.ek}` });
        }
      }
    }
    for (const s of sureler) {
      const eski = s.eskiGun ? `${s.eskiGun}\\s*gün` : s.eskiAy ? `(?:${s.eskiAy}|bir)\\s*ay` : "";
      const anahtar = s.id === "A5" ? "temyiz" : "istinaf";
      const baglam = s.id === "A3" ? /CMK|ceza|hüküm|tefhim|sanık|gerekçeli/iu : s.id === "A4" ? /İİK|icra|haciz/iu : /HMK|hukuk|Yargıtay/iu;
      if (eski && new RegExp(`${eski}[^.\\n]{0,60}${anahtar}|${anahtar}[^.\\n]{0,60}${eski}`, "iu").test(p) && baglam.test(p)) {
        const sv = satirSeviyesi(s);
        ekle({ paragraf: pNo, seviye: sv.seviye, tur: "mevzuat", metin: dogrudan(new RegExp(eski, "iu"), p)?.[0] ?? eski, aciklama: `${s.madde}: süre tebliğden itibaren ${s.yeni}dir; ${s.eskiGun ? `${s.eskiGun} gün` : `${s.eskiAy} ay`} eski kuraldır.${sv.ek}` });
      }
    }
    for (const m of p.matchAll(/(?<![\p{L}])(?:TBK|TMK|HMK|İİK|TCK|CMK|TTK|İYUK|HUAK|TKHK|İş\s*Kanunu)\s*(?:m\.|md\.|madde)\s*\d+(?:\/\d+)?/giu)) {
      if (!kaynakKat.includes(katlaBosluk(m[0]))) ekle({ paragraf: pNo, seviye: "bilgi", tur: "mevzuat", metin: m[0], aciklama: "Madde numarasını güncel mevzuattan doğrulayın." });
    }

    // ── 7. case citations: only from the decisions that were supplied; a closed chamber
    if (kapali) {
      const re = new RegExp(`Yargıtay\\s+(\\d{1,2})\\.\\s*(?:Hukuk\\s+Dairesi|HD)(?![\\p{L}])(?:(?!Yargıtay)[^\\n]){0,80}?(?<!\\d)((?:20)\\d{2})(?!\\d)`, "giu");
      for (const m of p.matchAll(re)) {
        const daire = Number(m[1]);
        if (daire >= kapali.enAz && daire <= kapali.enCok && Number(m[2]) >= kapali.yil) {
          const s = satirSeviyesi(kapali);
          ekle({ paragraf: pNo, seviye: s.seviye, tur: "atif", metin: m[0].slice(0, 120), aciklama: `Yargıtay ${daire}. Hukuk Dairesi kapatılmış görünüyor; ${m[2]} tarihli bir karar uydurma olabilir.${s.ek}` });
        }
      }
    }
    for (const m of p.matchAll(/\bE\.\s*\d{4}\/\d+[^.\n]{0,60}?\bK\.\s*\d{4}\/\d+|\b\d{4}\/\d+\s*E\.[^.\n]{0,60}?\d{4}\/\d+\s*K\.|\bB\.\s*No\s*:\s*\d{4}\/\d+/giu)) {
      if (!bilinenNo(m[0])) ekle({ paragraf: pNo, seviye: "hata", tur: "atif", metin: m[0], aciklama: "Bu karar istekte verilen içtihat kararları ve okunan belgeler arasında yok; uydurma olabilir." });
    }
  });

  return { temizMetin, kontrolNotlari, bulgular };
}

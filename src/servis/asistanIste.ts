import type { WebSonucu } from "../google/claude";
import type { HataKodu } from "../cekirdek/hata";
import { belgeKontrolu, type KontrolDosyasi, type KontrolSonucu } from "../alan/belge/belgeKontrolu";
import { maddeFarklari } from "../alan/belge/maddeFarki";
import type { KagitDosya } from "../alan/belge/kagit";
import { isaretliSablonBirlestir, isaretliSablonHazirla, isaretliYanitOkunurMu, sablonUslubuCikar, type EkSablonBaglami } from "../alan/belge/sablonKilidi";
import { belgeNotlariSec } from "../alan/hukuk/belgeNotlari";
import type { KontrolKurali } from "../alan/hukuk/kontrolKurallari";
import { kapsamSatiri, maskeSayilari } from "../gizlilik/denet";
import type { IstekDosya, RaporTuru } from "../gizlilik/hazirla";
import { belgeButcesiAdil, kesSecenegi } from "../gizlilik/kes";
import type { YonergeKipi } from "../gizlilik/yonerge";
import { depoKur } from "../oturum/komutlar";
import { modelButcesi, type Butce } from "../oturum/modelButcesi";
import { varsayilanModel } from "../oturum/asistanModeller";
import type { Oturum } from "../oturum/oturum";
import { TUR } from "../sema/tur";
import { asistanBaglami, type BaglamSecenek } from "./asistan";
import { ikiAdimliBelgeYaz, type ZincirAkisi } from "./dilekceZinciri";
import { zincirGerekliMi } from "../alan/asistan/zincirKurali";

/** The jobs a lawyer may hand to the model from the Asistan screen or a dosya's Agent (the engine's own names, C-3.7). */
export type AsistanIs = "cevap" | "ozet" | "rapor" | "yaz" | "duzenle" | "eksik" | "arastir" | "eposta" | "takvim" | "emsal" | "gozden";

export interface AsistanIstegi {
  is: AsistanIs;
  soru: string;
  rapor?: RaporTuru;
  adlariGizle?: boolean;
  /** Nothing of the file's folder is read although it holds documents: the model is told (2.22.4). */
  klasorOkunmadi?: boolean;
  /** The last turns of the conversation, "Avukat: …" / "Asistan: …" lines. */
  konusma?: string;
  /** The selection with its neighbouring paragraphs (`secimBaglami`): document text, fenced by the gate, never part of the question. */
  secim?: string;
  /** The mode of the answer; absent = the job's own. */
  kip?: YonergeKipi;
  /** How much this one question needs, as `turKur` judged it from its sources; a choice of the person or of the office's role stands above it. */
  eforOnerisi?: "low" | "medium" | "high";
  /** No chat thread to answer a question in (summary card, slot fill, selection bar). */
  tekAtim?: boolean;
  /** The answer goes outside the office (client e-mail, client report): no summary, notes, tasks, folder list or internal code. Absent = decided by the job. */
  disMetin?: boolean;
  /** Notes of the kind of paper asked for; absent = chosen here from the question for `yaz` (`belgeNotlariSec`). */
  belgeNotlari?: string[];
  /** The büro a paper is drafted for (an office with more than one): the model is told its name. */
  buroAdi?: string;
  /** The legal rows of the check after drafting (`onayliKontrolKurallari`: the rows with the lawyers' confirmations); absent = the plain rows. Never sent to the model. */
  kurallar?: readonly KontrolKurali[];
  /** The style lock of the template; absent = made here from the template's text. */
  sablonKilidi?: string;
  /** Characters of document text for the model; absent = the chosen model's profile. */
  butce?: Butce;
  /** The dosya's kayıt no: its whitelisted fields go with the request. */
  dosya?: string;
  /** Names and dates of the files in the dosya's folder (two levels), found by the caller; nothing is fetched here. */
  klasor?: readonly { ad: string; tarih?: string }[];
  /** The latest notes of the office on this dosya, oldest first, when the caller has them. */
  notlar?: readonly string[];
  /** Two calls (a plan with checked facts, then the paper): what `turKur` says. Absent = decided here by the same rule. Only for `yaz` without a template. */
  zincir?: boolean;
  /** The documents the lawyer ticked. Only these are read. */
  belgeler: readonly { id: string; ad: string }[];
  /** Ticked documents the lawyer agreed to go on without, after being told they cannot be read. One that reads after all is used. */
  disarida?: readonly string[];
  /** Sources besides the office's documents: added decisions, and files from the lawyer's computer (`belge`). Named by `ad`, read as given. */
  ekKaynaklar?: readonly { ad: string; metin: string; belge?: true }[];
  /** A plain question of a free conversation asks for the provider's web search. Honoured only when nothing ties the request to a file or a paper. */
  web?: boolean;
  /** The template chosen for "write with a template". */
  sablon?: { id: string; ad: string };
  /** The record's facts for the {{…}} marks of a text template (the client's side as stored); absent = only the date is known. */
  sablonKagidi?: { dosya: KagitDosya; ek: EkSablonBaglami };
  /** The document open in the editor, for "edit". */
  acikBelge?: { ad: string; metin: string };
}

export type AsistanSonucu =
  | { durum: "yanit"; metin: string; model: string; iz: string; kapsam: string; okunan: { id: string; ad: string; kisaltildi: boolean }[]; sigmayan: string[]; /** Ticked documents that could not be read and that the lawyer left out. */ okunamayan?: string[]; /** What the relay said of the web search, when one was asked for. */ web?: WebSonucu; /** The program's own check of the answer (`belgeKontrolu`), with the lawyer's own question counted as a source. Absent for the structured jobs. */ kontrol?: KontrolSonucu }
  /** A ticked document or the template could not be read: nothing was sent (a job never runs on half of what was chosen without a word). `kalanVar` = the job can go on without them, if the lawyer says so (`disarida`). */
  | { durum: "okunamadi"; okunamayan: { id: string; ad: string; kod: HataKodu }[]; kalanVar?: true }
  | { durum: "red"; kod: HataKodu; p?: Record<string, string> };

/** Texts already read while ticking, by document id: one read each, shared by the ticks that follow. Never used for a send. */
export type OkumaBellegi = Map<string, Promise<{ metin: string; kisaltildi: boolean } | null>>;

/**
 * The names of the ticked documents that would be cut, found before anything is sent: lets a card tell the lawyer in advance.
 * Reads only; sends nothing. A cut document is still read and still goes (the notice says so); this is no longer a refusal.
 * The room is the chosen model's own, shared with whatever else goes with the request (`ekler`).
 */
export async function kesikBelgeler(oturum: Pick<Oturum, "al" | "belgeMetni">, belgeler: readonly { id: string; ad: string }[], bellek: OkumaBellegi = new Map(), ekler: readonly { ad: string; metin: string }[] = []): Promise<string[]> {
  if (belgeler.length === 0) return [];
  const oku = (id: string) => {
    let okuma = bellek.get(id);
    if (!okuma) {
      okuma = oturum.belgeMetni(id).then((s) => {
        // a read that failed is not remembered: the next tick tries it again
        if (!s.ok) bellek.delete(id);
        return s.ok ? { metin: s.deger.metin, kisaltildi: s.deger.kisaltildi === true } : null;
      });
      bellek.set(id, okuma);
    }
    return okuma;
  };
  const tum = await Promise.all(belgeler.map(async (b) => { const s = await oku(b.id); return { id: b.id, ad: b.ad, metin: s?.metin ?? "", kisaltildi: s?.kisaltildi === true }; }));
  const al = oturum.al();
  const butce = modelButcesi(al.modelSecimi ? varsayilanModel(al.modelSecimi, al.magaza).model : "");
  const pay = belgeButcesiAdil([...tum, ...ekler.map((e, i) => ({ id: `ek${i}`, ad: e.ad, metin: e.metin }))], butce.toplam, butce.her);
  const giden = new Map(pay.alinan.map((b) => [b.id, b.kisaltildi || (tum.find((t) => t.id === b.id)?.kisaltildi ?? false)] as const));
  return tum.filter((b) => !giden.has(b.id) || giden.get(b.id)).map((b) => b.ad);
}

/** At most this many documents in one request; the gate also limits the total text. */
export const BELGE_AZAMI = 15;

/** A text template that carries {{…}} marks: its wording is locked and only the marks are filled. */
const ISARETLI = /\{\{[^{}\n]{1,80}\}\}/;
const ASAMA_ALANLAR = "Şablon alanları dolduruluyor…";
const KAPSAM_ALANSIZ = "Şablonun bütün alanları kayıt bilgilerinden dolduruldu; modele bir şey gönderilmedi.";

/** Biggest the program's own clause comparison may be, in characters: the rest is named, not listed. */
const FARK_AZAMI = 40_000;
const FARK_ID = "program-fark";

/** The clause comparison of two versions as one text: only what differs, the words of both sides kept whole. */
function farkMetni(eski: string, yeni: string): string {
  const farklar = maddeFarklari(eski, yeni).filter((f) => f.tur !== "Aynı");
  if (farklar.length === 0) return "Program iki sürümü madde madde karşılaştırdı: fark bulunamadı.";
  const satirlar: string[] = [];
  let toplam = 0;
  let gosterilen = 0;
  for (const f of farklar) {
    const satir = `${f.tur}${f.eski ? ` · eski ${f.eski}. satır` : ""}${f.yeni ? ` · yeni ${f.yeni}. satır` : ""}\n${f.once ? `ESKİ: ${f.once}\n` : ""}${f.sonra ? `YENİ: ${f.sonra}` : ""}`.trim();
    if (toplam + satir.length > FARK_AZAMI && gosterilen > 0) break;
    satirlar.push(satir);
    toplam += satir.length + 2;
    gosterilen++;
  }
  const baslik = `Program iki sürümü madde madde karşılaştırdı: ${farklar.length} fark bulundu.${gosterilen < farklar.length ? ` İlk ${gosterilen} fark aşağıda; kalan ${farklar.length - gosterilen} farkın listesi sığmadı.` : ""}`;
  return [baslik, ...satirlar].join("\n\n");
}

/** What the program's own check needs of the file: its fields and its own dates, which count as sources. */
function kontrolDosyasi(d: IstekDosya | undefined): KontrolDosyasi | undefined {
  if (!d) return undefined;
  return {
    ...(d.kayitNo ? { kayitNo: d.kayitNo } : {}),
    ...(d.muvekkil ? { muvekkil: d.muvekkil } : {}),
    ...(d.sifat ? { sifat: d.sifat } : {}),
    ...(d.karsi ? { karsi: d.karsi } : {}),
    ...(d.mahkeme ? { mahkeme: d.mahkeme } : {}),
    ...(d.esas ? { esas: d.esas } : {}),
    durusmalar: (d.durusmalar ?? []).map((x) => ({ tarih: x.tarih, ...(x.saat ? { saat: x.saat } : {}) })),
    gecmisDurusmalar: (d.gecmisDurusmalar ?? []).map((x) => ({ tarih: x.tarih })),
    sureler: (d.sureler ?? []).map((x) => ({ baslik: x.baslik, tarih: x.tarih })),
    gecikmis: (d.gecikmis ?? []).map((x) => ({ baslik: x.baslik, tarih: x.tarih })),
  };
}

/**
 * One request from start to answer: read every ticked document and the template, add the dosya's fields, pass the gate
 * (through the session), ask the model. Nothing is written anywhere: the answer is a proposal for the screen.
 *
 * The text of every document goes to the gate whole; the gate shares one budget fairly and keeps the beginning, the end and the
 * paragraphs that matter (the question's words for "Belgelerde ara", every date for "Tarih ve süreleri çıkar"). A cut document is
 * never a refusal: the request carries a notice and the line under the answer names what was cut.
 */
export async function asistanIste(oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni">, g: AsistanIstegi, bugun: string, akis?: ZincirAkisi): Promise<AsistanSonucu> {
  if (!g.soru.trim()) return { durum: "red", kod: "soru_bos" };
  const ekler = g.ekKaynaklar ?? [];
  if (g.belgeler.length + ekler.length > BELGE_AZAMI) return { durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } };
  if (g.rapor === "Karşılaştır" && g.belgeler.length + ekler.filter((e) => e.belge).length !== 2) return { durum: "red", kod: "iki_belge_sec" };
  const istenen = [...g.belgeler, ...(g.sablon ? [g.sablon] : [])];
  const okumalar = await Promise.all(istenen.map(async (b) => ({ b, s: await oturum.belgeMetni(b.id) })));
  const okunamayan = okumalar.flatMap(({ b, s }) => (s.ok ? [] : [{ id: b.id, ad: b.ad, kod: s.kod }]));
  const eksik = new Set(okunamayan.map((o) => o.id));
  const okunabilen = g.belgeler.filter((b) => !eksik.has(b.id));
  // never without the template, never a comparison with one side, never with nothing left of what was chosen
  const surebilir = !(g.sablon && eksik.has(g.sablon.id)) && g.rapor !== "Karşılaştır" && okunabilen.length + ekler.length > 0;
  const disarida = new Set(g.disarida ?? []);
  if (okunamayan.length > 0 && !(surebilir && okunamayan.every((o) => disarida.has(o.id)))) return { durum: "okunamadi", okunamayan, ...(surebilir ? { kalanVar: true as const } : {}) };
  const metinler = new Map(okumalar.map(({ b, s }) => [b.id, s.ok ? s.deger : null] as const));
  const belgeler = okunabilen.map((b) => ({ id: b.id, ad: b.ad, metin: metinler.get(b.id)?.metin ?? "", isaretli: true, kisaltildi: metinler.get(b.id)?.kisaltildi === true }));
  const ekBelgeler = ekler.map((e, i) => ({ id: `ek${i}`, ad: e.ad, metin: e.metin, isaretli: true, kisaltildi: false, belge: e.belge === true }));
  const sablonMetni = g.sablon ? (metinler.get(g.sablon.id)?.metin ?? "") : "";
  const gercek = [...belgeler, ...ekBelgeler.map(({ belge: _belge, ...b }) => b)];

  // the program's own comparison of two versions rides along as one more source: a one-word change deep in a long text is not lost
  const iki = g.rapor === "Karşılaştır" && gercek.length === 2 ? gercek : null;
  const programFarki = iki && iki[0] && iki[1] ? [{ id: FARK_ID, ad: "Program karşılaştırması (madde farkları)", metin: farkMetni(iki[0].metin, iki[1].metin), isaretli: true, kisaltildi: false }] : [];
  const tumBelgeler = [...gercek, ...programFarki];

  const al = oturum.al();
  const m = al.magaza;
  const depo = m && g.dosya ? depoKur(m) : null;
  const sureler = m?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === TUR.sure)?.okuma;
  const disMetin = g.disMetin ?? (g.is === "eposta" || (g.is === "rapor" && g.rapor === "Durum"));
  const baglamSecenek: BaglamSecenek = { disMetin, ...(g.klasor ? { klasor: g.klasor } : {}), ...(g.notlar ? { notlar: g.notlar } : {}) };
  const dosya = depo?.ok ? asistanBaglami(depo.deger, sureler ?? undefined, bugun, g.dosya, baglamSecenek).dosya : undefined;

  // the same budget the gate will apply (same function, same numbers), so the line under the answer says what was sent
  const model = al.modelSecimi ? varsayilanModel(al.modelSecimi, m).model : "";
  const butce = g.butce ?? modelButcesi(model);
  const pay = belgeButcesiAdil(tumBelgeler, butce.toplam, butce.her, g.soru, kesSecenegi(g.is));
  const giden = new Map(pay.alinan.map((b) => [b.id, b.kisaltildi || (tumBelgeler.find((t) => t.id === b.id)?.kisaltildi ?? false)] as const));
  const satir = (b: { id: string; ad: string }) => ({ ad: b.ad, ...(giden.get(b.id) ? { kisaltildi: true } : {}) });
  const sigan = [...okunabilen, ...ekBelgeler.filter((e) => e.belge)].filter((b) => giden.has(b.id));
  const sigmayan = gercek.filter((b) => !giden.has(b.id)).map((b) => b.ad);

  if (g.sablon && metinler.get(g.sablon.id)?.kisaltildi) return { durum: "red", kod: "sablon_metin_kisa" };

  const sablonKilidi = g.sablonKilidi ?? (sablonMetni ? sablonUslubuCikar(sablonMetni) : "");
  const turNotlari = g.belgeNotlari ?? (g.is === "yaz" ? belgeNotlariSec(g.soru, g.sablon?.ad ?? "", { ...(dosya?.tur ? { dosyaTuru: dosya.tur } : {}), ...(dosya?.sifat ? { sifat: dosya.sifat } : {}) }) : []);
  const belgeNotlari = [
    ...turNotlari,
    ...(g.buroAdi ? [`Bu iş “${g.buroAdi}” bürosu adına yürütülüyor; büro adı gerekiyorsa bunu yaz.`] : []),
    // the model is never left to believe it saw everything that was chosen (no names here: the note is not masked)
    ...(okunamayan.length > 0 ? [`Seçilen ${okunamayan.length} belge okunamadı ve bu isteğe konulmadı. İçeriğini bilmiyorsun: ona dayanan bir şey yazma, gerekiyorsa eksik olduğunu söyle.`] : []),
  ];

  const istek = {
    soru: g.soru,
    ...(al.modelSecimi?.efor ? { efor: al.modelSecimi.efor } : g.eforOnerisi ? { eforOnerisi: g.eforOnerisi } : {}),
    belgeler: tumBelgeler,
    butce,
    ...(g.konusma ? { konusma: g.konusma } : {}),
    ...(g.secim ? { secim: g.secim } : {}),
    ...(g.disMetin !== undefined ? { disMetin: g.disMetin } : {}),
    ...(belgeNotlari.length ? { belgeNotlari } : {}),
    ...(sablonKilidi ? { sablonKilidi } : {}),
    ...(g.adlariGizle ? { adlariGizle: true } : {}),
    ...(g.klasorOkunmadi ? { klasorOkunmadi: true } : {}),
    ...(g.rapor ? { rapor: g.rapor } : {}),
    ...(dosya ? { dosya } : {}),
    ...(g.sablon ? { sablon: { ad: g.sablon.ad, metin: sablonMetni } } : {}),
    ...(g.acikBelge ? { acikBelge: g.acikBelge } : {}),
  };
  // two calls only when `turKur` said so (or, for a caller that did not ask it, when its own rule says so): never with a template
  // web search (2.22.1): only a plain question with nothing of the office attached; the relay checks the job again
  const webIzinli = g.web === true && g.is === "cevap" && g.belgeler.length === 0 && ekler.length === 0 && !g.dosya && !g.acikBelge && !g.sablon && !g.secim;
  const zincir = !g.sablon && g.is === "yaz" && (g.zincir ?? zincirGerekliMi({ is: "dilekce", sablon: false, belgeSayisi: gercek.length, kaynakKarakter: gercek.reduce((t, b) => t + b.metin.length, 0), soru: g.soru }));
  // a marked text template (and no answer form of the caller's own): the record fills what it knows, the model is asked for the other marks only, and the paper is the
  // template's own words with those values put in. Its records never run into the conversation.
  const isaretli = g.sablon && g.is === "yaz" && !g.kip && ISARETLI.test(sablonMetni)
    ? isaretliSablonHazirla(sablonMetni, g.sablonKagidi?.dosya ?? { tur: "dava", kayitNo: g.dosya ?? "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" }, bugun, g.soru, g.sablonKagidi?.ek)
    : null;
  const cagrisiz = isaretli !== null && isaretli.acikSlotlar.length === 0;
  if (isaretli && !cagrisiz) akis?.asama?.(ASAMA_ALANLAR);
  const y: Awaited<ReturnType<Oturum["modelSor"]>> = cagrisiz
    ? { ok: true, deger: { metin: "", model: "", iz: "" } }
    : isaretli
      ? await oturum.modelSor({ ...istek, sablon: { ad: g.sablon!.ad, metin: isaretli.isaretliMetin }, soru: isaretli.istemSorusu, is: g.is, kip: "yapili", tekAtim: true }, akis?.sinyal ? { sinyal: akis.sinyal } : undefined)
      : zincir
        ? await ikiAdimliBelgeYaz(oturum, istek, bugun, akis)
        : await oturum.modelSor({ ...istek, is: g.is, ...(webIzinli ? { web: true } : {}), ...(g.kip ? { kip: g.kip } : {}), ...(g.tekAtim ? { tekAtim: true } : {}) }, akis);
  if (!y.ok) return y.p ? { durum: "red", kod: y.kod, p: y.p } : { durum: "red", kod: y.kod };
  if (isaretli && !cagrisiz && !isaretliYanitOkunurMu(isaretli, y.deger.metin)) return { durum: "red", kod: "sablon_yanit_okunamadi" };
  const metin = isaretli ? isaretliSablonBirlestir(isaretli, y.deger.metin).map((p) => p.metin).join("\n\n") : y.deger.metin;
  const gizlenenTutar = Number(/Gelir tutarı gizlendi: (\d+)/.exec(y.deger.iz)?.[1] ?? 0);

  // the program's own check; the lawyer's own question is a source too, so a date or amount he typed is never "unseen"
  const kd = kontrolDosyasi(dosya);
  const kontrol = g.kip === "yapili" || g.is === "takvim" || g.is === "emsal"
    ? undefined
    : belgeKontrolu(metin, {
        kaynaklar: [
          { ad: "Avukatın sorusu", metin: g.soru },
          ...gercek.map((b) => ({ ad: b.ad, metin: b.metin })),
          ...(g.acikBelge ? [{ ad: g.acikBelge.ad, metin: g.acikBelge.metin }] : []),
          ...(g.secim ? [{ ad: "Seçim", metin: g.secim }] : []),
        ],
        ...(kd ? { dosya: kd } : {}),
        bugun,
        verilenKararlar: ekBelgeler.filter((e) => !e.belge).map((e) => `${e.ad}\n${e.metin}`),
        ...(sablonMetni ? { sablonMetni } : {}),
        disMetinMi: disMetin,
        ...(g.kurallar ? { kurallar: g.kurallar } : {}),
      });
  return {
    durum: "yanit",
    metin,
    model: y.deger.model,
    iz: y.deger.iz,
    kapsam: cagrisiz ? KAPSAM_ALANSIZ : kapsamSatiri({ okunan: sigan.map(satir), ...(ekBelgeler.some((e) => !e.belge) ? { karar: ekBelgeler.filter((e) => !e.belge && giden.has(e.id)).map(satir) } : {}), secilmeyen: 0, sigmayan, gizlenenTutar, maskeli: maskeSayilari(y.deger.iz) }),
    okunan: cagrisiz ? [] : sigan.map((b) => ({ id: b.id, ad: b.ad, kisaltildi: giden.get(b.id) ?? false })),
    sigmayan: cagrisiz ? [] : sigmayan,
    ...(okunamayan.length > 0 && !cagrisiz ? { okunamayan: okunamayan.map((o) => o.ad) } : {}),
    ...(kontrol ? { kontrol } : {}),
    ...(y.deger.web ? { web: y.deger.web } : {}),
  };
}

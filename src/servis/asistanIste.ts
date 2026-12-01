import type { HataKodu } from "../cekirdek/hata";
import { kapsamSatiri, maskeSayilari } from "../gizlilik/denet";
import { belgeButcesi, type RaporTuru } from "../gizlilik/hazirla";
import { depoKur } from "../oturum/komutlar";
import type { ModelAkisi, Oturum } from "../oturum/oturum";
import { TUR } from "../sema/tur";
import { asistanBaglami } from "./asistan";

/** The jobs a lawyer may hand to the model from the Asistan screen or a dosya's Agent. */
export type AsistanIs = "cevap" | "rapor" | "yaz" | "duzenle" | "eksik" | "arastir" | "eposta" | "takvim" | "emsal";

export interface AsistanIstegi {
  is: AsistanIs;
  soru: string;
  rapor?: RaporTuru;
  adlariGizle?: boolean;
  konusma?:string;
  secim?:string;
  /** The dosya's kayıt no: its whitelisted fields go with the request. */
  dosya?: string;
  /** The documents the lawyer ticked. Only these are read. */
  belgeler: readonly { id: string; ad: string }[];
  /** Sources that are not Drive documents (a court decision the lawyer added); named by `ad`, read as given. */
  /** Sources besides the office's documents: added decisions, and files from the lawyer's computer (`belge`). */
  ekKaynaklar?: readonly { ad: string; metin: string; belge?: true }[];
  /** The template chosen for "write with a template". */
  sablon?: { id: string; ad: string };
  /** The document open in the editor, for "edit". */
  acikBelge?: { ad: string; metin: string };
}

export type AsistanSonucu =
  | { durum: "yanit"; metin: string; model: string; iz: string; kapsam: string; okunan: { id: string; ad: string; kisaltildi: boolean }[]; sigmayan: string[] }
  /** A ticked document or the template could not be read: nothing was sent (a job never runs on half of what was chosen). */
  | { durum: "okunamadi"; okunamayan: { id: string; ad: string; kod: HataKodu }[] }
  | { durum: "red"; kod: HataKodu; p?: Record<string, string> };

/**
 * The names of the ticked documents that would be cut or would not fit, found before anything is sent (2.13): the review jobs
 * (report, missing items, search) refuse such a request, so their cards are locked while one is ticked. Reads only; sends nothing.
 */
export async function kesikBelgeler(oturum: Pick<Oturum, "belgeMetni">, belgeler: readonly { id: string; ad: string }[]): Promise<string[]> {
  if (belgeler.length === 0) return [];
  const okumalar = await Promise.all(belgeler.map(async (b) => ({ b, s: await oturum.belgeMetni(b.id) })));
  const tum = okumalar.map(({ b, s }) => ({ id: b.id, ad: b.ad, metin: s.ok ? s.deger.metin : "", isaretli: true, kisaltildi: s.ok && s.deger.kisaltildi === true }));
  const butce = belgeButcesi(tum);
  const giden = new Map(butce.alinan.map((b) => [b.id, b.kisaltildi || (tum.find((t) => t.id === b.id)?.kisaltildi ?? false)] as const));
  return tum.filter((b) => !giden.has(b.id) || giden.get(b.id)).map((b) => b.ad);
}

/** At most this many documents in one request; the gate also limits the total text. */
export const BELGE_AZAMI = 15;

/**
 * One request from start to answer: read every ticked document and the template, add the dosya's fields, pass the gate
 * (through the session), ask the model. Nothing is written anywhere: the answer is a proposal for the screen.
 */
export async function asistanIste(oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni">, g: AsistanIstegi, bugun: string, akis?: ModelAkisi): Promise<AsistanSonucu> {
  if (!g.soru.trim()) return { durum: "red", kod: "soru_bos" };
  const ekler = g.ekKaynaklar ?? [];
  if (g.belgeler.length + ekler.length > BELGE_AZAMI) return { durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } };
  if(g.rapor==="Karşılaştır" && g.belgeler.length+ekler.filter(e=>e.belge).length!==2) return {durum:"red",kod:"iki_belge_sec"};
  const istenen = [...g.belgeler, ...(g.sablon ? [g.sablon] : [])];
  const okumalar = await Promise.all(istenen.map(async (b) => ({ b, s: await oturum.belgeMetni(b.id) })));
  const okunamayan = okumalar.flatMap(({ b, s }) => (s.ok ? [] : [{ id: b.id, ad: b.ad, kod: s.kod }]));
  if (okunamayan.length > 0) return { durum: "okunamadi", okunamayan };
  const metinler = new Map(okumalar.map(({ b, s }) => [b.id, s.ok ? s.deger : null] as const));
  const belgeler = g.belgeler.map((b) => ({ id: b.id, ad: b.ad, metin: metinler.get(b.id)?.metin ?? "", isaretli: true, kisaltildi: metinler.get(b.id)?.kisaltildi === true }));
  // an extra source is cut to the same per-document limit the gate applies to a document, and says so when it was
  const ekKesik = ekler.map((e, i) => {
    const b = belgeButcesi([{ id: `ek${i}`, metin: e.metin }], Number.MAX_SAFE_INTEGER).alinan[0];
    return { id: `ek${i}`, ad: e.ad, metin: b?.metin ?? "", kisaltildi: b?.kisaltildi ?? false, belge: e.belge === true };
  });
  const sablonMetni = g.sablon ? (metinler.get(g.sablon.id)?.metin ?? "") : "";

  const tumBelgeler = [...belgeler, ...ekKesik.map((e) => ({ id: e.id, ad: e.ad, metin: e.metin, isaretli: true, kisaltildi: e.kisaltildi }))];

  const m = oturum.al().magaza;
  const depo = m && g.dosya ? depoKur(m) : null;
  const sureler = m?.dosyalar.uygulama?.tablolar.find(t => t.sekme.tur === TUR.sure)?.okuma;
  const dosya = depo?.ok ? asistanBaglami(depo.deger, sureler ?? undefined, bugun, g.dosya).dosya : undefined;

  // the same limit the gate applies, so the coverage line can say what was cut and what did not fit
  const butce = belgeButcesi(tumBelgeler);
  const giden = new Map(butce.alinan.map((b) => [b.id, b.kisaltildi || (metinler.get(b.id)?.kisaltildi ?? false) || (ekKesik.find((e) => e.id === b.id)?.kisaltildi ?? false)] as const));
  const satir = (b: { id: string; ad: string }) => ({ ad: b.ad, ...(giden.get(b.id) ? { kisaltildi: true } : {}) });
  const sigan = [...g.belgeler, ...ekKesik.filter((e) => e.belge)].filter((b) => giden.has(b.id));
  const sigmayan = tumBelgeler.filter((b) => !giden.has(b.id)).map((b) => b.ad);

  if (g.sablon && metinler.get(g.sablon.id)?.kisaltildi) return { durum: "red", kod: "sablon_metin_kisa" };
  const kesik = tumBelgeler.filter(b => !giden.has(b.id) || giden.get(b.id));
  if (kesik.length && (g.is === "rapor" || g.is === "eksik" || g.is === "arastir")) return { durum: "red", kod: "kapsam_eksik", p: { ad: kesik.map(b => b.ad).join(", ") } };
  const y = await oturum.modelSor({
    is: g.is,
    soru: g.soru,
    belgeler: tumBelgeler,
    ...(g.konusma ? {konusma:g.konusma} : {}),
    ...(g.secim ? {secim:g.secim} : {}),
    ...(g.adlariGizle ? {adlariGizle:true} : {}),
    ...(g.rapor ? { rapor: g.rapor } : {}),
    ...(dosya ? { dosya } : {}),
    ...(g.sablon ? { sablon: { ad: g.sablon.ad, metin: sablonMetni } } : {}),
    ...(g.acikBelge ? { acikBelge: g.acikBelge } : {}),
  }, akis);
  if (!y.ok) return y.p ? { durum: "red", kod: y.kod, p: y.p } : { durum: "red", kod: y.kod };
  const gizlenenTutar = Number(/Gelir tutarı gizlendi: (\d+)/.exec(y.deger.iz)?.[1] ?? 0);
  return {
    durum: "yanit",
    metin: y.deger.metin,
    model: y.deger.model,
    iz: y.deger.iz,
    kapsam: kapsamSatiri({ okunan: sigan.map(satir), ...(ekKesik.some((e) => !e.belge) ? { karar: ekKesik.filter((e) => !e.belge && giden.has(e.id)).map(satir) } : {}), secilmeyen: 0, sigmayan, gizlenenTutar, maskeli: maskeSayilari(y.deger.iz) }),
    okunan: sigan.map((b) => ({ id: b.id, ad: b.ad, kisaltildi: giden.get(b.id) ?? false })),
    sigmayan,
  };
}

import type { HataKodu } from "../cekirdek/hata";
import { belgeAgirligi } from "../gizlilik/kes";
import type { BelgeOgesi } from "../google/aktarici";
import type { ModelAkisi, Oturum } from "../oturum/oturum";
import type { TurKarari } from "../alan/asistan/turKur";
import { asistanIste, type AsistanSonucu } from "./asistanIste";

/** How many of the newest files of the dosya's folder the summary reads. */
export const OZET_BELGE_SAYISI = 12;

/** Longest summary the office keeps (the `ozetKaydet` command refuses more). */
export const OZET_SINIRI = 2000;

const SORU =
  "Bu dosyanın özetini yaz. En çok 1.800 karakter, düz metin, başlıksız kısa paragraflar hâlinde ve şu sırayla: (1) uyuşmazlık nedir ve ne isteniyor; (2) taraflar; (3) bugüne kadar olanlar, tarih sırasıyla; (4) şu anki aşama; (5) sıradaki adım ve tarihi; (6) riskler ve eksik belgeler. Yalnız belgelerde ve dosya bilgilerinde yazanı kullan; bilmediğini yazma, 'belgede yok' de. T.C. kimlik numarası yazma.";

const GUNCELLE = "Önceki özet açık belgede verilmiştir. Yalnız değişen ve eklenen bilgiyi güncelle, doğru olan cümleleri koru.";

/** The question the Agent is asked; with `onceki` it only says an earlier summary is open: the summary itself travels as the open document. */
export function ozetSorusu(onceki?: string): string {
  return onceki && onceki.trim() ? `${SORU}\n\n${GUNCELLE}` : SORU;
}

/** How many sub-folders of the dosya's folder are looked into (the second level). */
const ALT_KLASOR_AZAMI = 10;

type Oge = BelgeOgesi;

/** What a screen hands over from `turKur`'s decision (the exact types it returns), plus the folder read it already made. */
export type OzetKarari = {
  efor?: Extract<TurKarari, { izinli: true }>["efor"];
  kip?: Extract<TurKarari, { izinli: true }>["kip"];
  /** The result of `dosyaKlasoruBelgeleri`: the summary then does not list the folder a second time. */
  klasorListesi?: KlasorListesi;
};

export type KlasorListesi = { ok: true; klasor: string; dosyalar: BelgeOgesi[] } | { ok: false; klasor: string; hata: { kod: HataKodu; p?: Record<string, string> } };

/**
 * The files of the dosya's folder (and sub-folders, two levels), read once. `dosyalar.length` is the document count for
 * `turKur`'s `klasorBelgeSayisi`; hand the whole result to `dosyaOzetiIste` as `klasorListesi` to avoid a second Drive read.
 * No folder, or a host that cannot read Drive: an empty list, nothing is read.
 */
export async function dosyaKlasoruBelgeleri(oturum: Pick<Oturum, "al" | "belgeListesi">, klasor: string): Promise<KlasorListesi> {
  if (!klasor.trim() || !oturum.al().belgeli) return { ok: true, klasor, dosyalar: [] };
  const l = await klasorDosyalari(oturum, klasor);
  return l.ok ? { ok: true, klasor, dosyalar: l.dosyalar } : { ok: false, klasor, hata: l.hata };
}

/** The files of the folder and of its sub-folders, two levels deep; a sub-folder that cannot be listed is skipped. */
async function klasorDosyalari(oturum: Pick<Oturum, "belgeListesi">, klasor: string): Promise<{ ok: true; dosyalar: Oge[] } | { ok: false; hata: { kod: HataKodu; p?: Record<string, string> } }> {
  const ust = await oturum.belgeListesi(klasor);
  if (!ust.ok) return { ok: false, hata: ust.p ? { kod: ust.kod, p: ust.p } : { kod: ust.kod } };
  const dosyalar = ust.deger.ogeler.filter((o) => o.tur === "dosya");
  const altlar = ust.deger.ogeler.filter((o) => o.tur === "klasor").slice(0, ALT_KLASOR_AZAMI);
  const icler = await Promise.all(altlar.map((a) => oturum.belgeListesi(a.id)));
  for (const i of icler) if (i.ok) dosyalar.push(...i.deger.ogeler.filter((o) => o.tur === "dosya"));
  const gorulen = new Set<string>();
  return { ok: true, dosyalar: dosyalar.filter((o) => !gorulen.has(o.id) && !!gorulen.add(o.id)) };
}

/**
 * The Agent's draft of a dosya summary: the 12 files of the dosya's folder (and its sub-folders, two levels) that weigh most
 * legally (decisions and minutes first, then petitions and reports, then the rest), the newest first inside a weight, go through
 * the same request as any Asistan question. The earlier summary, when there is one, is the open document. Nothing is written:
 * the screen shows the draft for the lawyer.
 */
export async function dosyaOzetiIste(
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni" | "belgeListesi">,
  g: { dosyaNo: string; klasor: string; onceki?: string; /** Files of the folder the lawyer agreed to go on without (they cannot be read). */ disarida?: readonly string[] },
  bugun: string,
  akis?: ModelAkisi,
  karar?: OzetKarari,
): Promise<AsistanSonucu> {
  // no folder, or a host that cannot read Drive: the question still goes, from the dosya's own fields alone
  const verilen = karar?.klasorListesi && karar.klasorListesi.klasor === g.klasor ? karar.klasorListesi : null;
  const liste = verilen ?? (g.klasor.trim() && oturum.al().belgeli ? await klasorDosyalari(oturum, g.klasor) : null);
  if (liste && !liste.ok) return { durum: "red", ...liste.hata };
  const tum = liste?.dosyalar ?? [];
  // the turn's effort reaches the relay as the call's own effort (the person's fixed choice still wins, as in `modelSor`)
  const efor = karar?.efor;
  const hedef = efor ? { ...oturum, modelSor: (i: Parameters<Oturum["modelSor"]>[0], a?: ModelAkisi) => oturum.modelSor({ efor, ...i }, a) } : oturum;
  const belgeler = [...tum]
    .sort((a, b) => belgeAgirligi(b.ad) - belgeAgirligi(a.ad) || (a.degisti < b.degisti ? 1 : a.degisti > b.degisti ? -1 : 0))
    .slice(0, OZET_BELGE_SAYISI)
    .map((o) => ({ id: o.id, ad: o.ad }));
  const klasor = tum.map((o) => ({ ad: o.ad, ...(o.degisti ? { tarih: o.degisti.slice(0, 10) } : {}) }));
  return asistanIste(
    hedef,
    { is: "ozet", soru: ozetSorusu(g.onceki), dosya: g.dosyaNo, belgeler, klasor, tekAtim: true, ...(g.disarida ? { disarida: g.disarida } : {}), ...(karar?.kip ? { kip: karar.kip } : {}), ...(g.onceki?.trim() ? { acikBelge: { ad: "Önceki özet", metin: g.onceki.trim() } } : {}) },
    bugun,
    akis,
  );
}

/** The draft cut at the last sentence end before the limit. `kisaltildi` tells the screen to say so. */
export function ozetSinirla(metin: string): { metin: string; kisaltildi: boolean } {
  const temiz = metin.trim();
  const harfler = [...temiz];
  if (harfler.length <= OZET_SINIRI) return { metin: temiz, kisaltildi: false };
  const kesik = harfler.slice(0, OZET_SINIRI).join("");
  let son = -1;
  for (const m of kesik.matchAll(/[.!?](?=\s|$)/g)) son = m.index ?? son;
  return { metin: (son > 0 ? kesik.slice(0, son + 1) : kesik).trim(), kisaltildi: true };
}

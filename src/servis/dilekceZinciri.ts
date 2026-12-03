import { kanonikMiktarlar, kanonikTarihler, kanonikTutarlar } from "../alan/belge/kontrolYardim";
import { acikDunyaBelgesiMi } from "../alan/asistan/zincirKurali";
import { red } from "../cekirdek/yanit";
import { etiketliKayitlariOku } from "../cekirdek/yapiliYanit";
import type { IstekBelge, IstekDosya } from "../gizlilik/hazirla";
import { belgeAgirligi } from "../gizlilik/kes";
import type { ModelAkisi, ModelIstegi, Oturum } from "../oturum/oturum";

export { acikDunyaBelgesiMi };

/** Drafting in two steps (02-ASISTAN.md section 9): a plan with checked facts, then the paper written from them. */
export interface BelgePlani {
  belgeTuru: string;
  muhatap: string;
  tarafRolu: string;
  bolumler: string;
  koruyucuKayitlar: string;
  sekilSartlari: string;
}

export interface DogrulanmisOlgu {
  tarih: string;
  olgu: string;
  kaynak: string;
  karsiIddia: boolean;
}

/** What the screen may follow while the chain runs: the answer as it is written (step 2 only), the stop signal and the step's name. */
export type ZincirAkisi = ModelAkisi & { asama?: (ad: string) => void };

/** The request without the fields the chain decides itself (job, mode, one-shot): everything else is passed to both steps. */
export type ZincirGirdisi = Omit<ModelIstegi, "is" | "kip" | "tekAtim" | "rapor" | "sablon">;

/** Step 1 reads and plans (medium), step 2 writes the paper (high); an effort fixed by the lawyer or the office (`efor`) wins for both. */
const ADIM_EFORU = { bir: "medium", iki: "high" } as const;

const ADIM_BIR = "1/2 Olgular çıkarılıyor…";
const ADIM_IKI = "2/2 Taslak yazılıyor…";
const ADIM_TEK = "Tek adımda yazılıyor…";

/** Step 1's question: the plan of the paper and a record for every fact with its source. Asks for `@@` lines only. */
export function planVeOlguIstemi(avukatSorusu: string): string {
  return [
    "Verilen dosya bilgilerini, okunan belgeleri ve avukatın isteğini incele; taslağı yazmadan önce hukuki kurguyu ve doğrulanmış olguları çıkar. Taslağı yazma.",
    `Avukatın isteği: ${avukatSorusu}`,
    "Önce tek bir @@PLAN kaydı, ardından her somut vakıa için ayrı bir @@OLGU kaydı ver. Belgede ya da dosya bilgilerinde olmayan tarih, tutar ya da oran yazma:",
    "@@PLAN\n@@BELGE_TURU: <Türk hukukundaki tam belge adı>\n@@MUHATAP: <mahkeme / karşı taraf vekili / sözleşme tarafları>\n@@TARAF_ROLU: <müvekkilin bu belgedeki sıfatı ve korunacak menfaati>\n@@BOLUMLER: <bu belge türüne özgü başlık sırası>\n@@KORUYUCU_KAYITLAR: <sulh gizliliği, ikrar sayılmama, son kabul tarihi, fazlaya ilişkin hakların saklı tutulması, cezai şart dengesi vb.>\n@@SEKIL_SARTLARI: <TBK m. 583 el yazısı, TBK m. 420 1 ay ve banka şartı, HMK m. 74 özel yetki, resmi şekil vb.; yoksa yok>", // katman: baslik-degil
    "@@OLGU\n@@TARIH: <GG.AA.YYYY veya belirsiz>\n@@OLGU: <tek cümlelik somut vakıa veya eksik bilgi>\n@@KAYNAK: <belge adı veya Dosya bilgileri>\n@@KARSI_IDDIA: <evet veya hayır>", // katman: baslik-degil
  ].join("\n\n");
}

/** Every string of a dosya's whitelist, nested lists included: what its own dates and amounts are checked against. */
function dosyaMetni(dosya: IstekDosya | undefined): string {
  if (!dosya) return "";
  const parca: string[] = [];
  for (const v of Object.values(dosya)) {
    if (typeof v === "string") parca.push(v);
    else if (Array.isArray(v)) for (const o of v) parca.push(typeof o === "string" ? o : o && typeof o === "object" ? Object.values(o as Record<string, unknown>).filter((x): x is string => typeof x === "string").join(" ") : "");
  }
  return parca.join("\n");
}

/**
 * The program's own gate between the two steps (no model): a date, an amount or a rate in a fact that no source holds (the file, the
 * documents, the lawyer's question, today's date) is replaced by a gap mark before step 2 sees it. Nothing is guessed: when the
 * sources hold no date at all, every date is a gap.
 */
export function planVeOlgulariDogrula(hamYanit: string, kaynak: { belgeler: readonly IstekBelge[]; dosya?: IstekDosya; soru: string; bugun: string }): { plan: BelgePlani | null; olgular: DogrulanmisOlgu[] } {
  const tum = [dosyaMetni(kaynak.dosya), kaynak.soru, kaynak.bugun, ...kaynak.belgeler.map((b) => b.metin)].join("\n");
  const kaynakTarih = new Set(kanonikTarihler(tum).map((x) => x.iso));
  const kaynakTutar = new Set(kanonikTutarlar(tum).map((x) => x.kurus));
  const kaynakMiktar = new Set(kanonikMiktarlar(tum).map((x) => x.anahtar));

  let plan: BelgePlani | null = null;
  const olgular: DogrulanmisOlgu[] = [];
  for (const k of etiketliKayitlariOku(hamYanit, ["plan", "olgu"])) {
    if (k.belge_turu || k.bolumler) {
      plan = { belgeTuru: k.belge_turu ?? "", muhatap: k.muhatap ?? "", tarafRolu: k.taraf_rolu ?? "", bolumler: k.bolumler ?? "", koruyucuKayitlar: k.koruyucu_kayitlar ?? "", sekilSartlari: k.sekil_sartlari ?? "" };
      continue;
    }
    if (!k.olgu) continue;
    let temiz = k.olgu;
    for (const t of kanonikTarihler(temiz)) if (!kaynakTarih.has(t.iso)) temiz = temiz.split(t.ham).join("[DOLDURULACAK: doğrulanamayan tarih]");
    for (const a of kanonikTutarlar(temiz)) if (!kaynakTutar.has(a.kurus)) temiz = temiz.split(a.ham).join("[DOLDURULACAK: doğrulanamayan tutar]");
    for (const q of kanonikMiktarlar(temiz)) if (q.anahtar.startsWith("%|") && !kaynakMiktar.has(q.anahtar)) temiz = temiz.split(q.ham).join("[DOLDURULACAK: doğrulanamayan oran]");
    // R-7: the fact's own date must be one a source holds, and its source must be a document that was supplied (or the file / the question)
    const tarih = k.tarih && kanonikTarihler(k.tarih).some((t) => kaynakTarih.has(t.iso)) ? k.tarih : "belirsiz";
    const ad = (k.kaynak ?? "").trim().toLocaleLowerCase("tr");
    const kaynakAdi = ad !== "" && (kaynak.belgeler.some((b) => b.ad.trim().toLocaleLowerCase("tr") === ad) || ad === "dosya bilgileri" || ad === "soru") ? (k.kaynak ?? "") : "";
    olgular.push({ tarih, olgu: temiz, kaynak: kaynakAdi, karsiIddia: /^evet/i.test(k.karsi_iddia ?? "") });
  }
  return { plan, olgular };
}

/** The plan and the checked facts as one text: the open document of step 2. */
function planOzeti(plan: BelgePlani | null, olgular: readonly DogrulanmisOlgu[], avukatTaslagi?: string): string {
  return [
    plan ? `Belge türü: ${plan.belgeTuru}\nMuhatap: ${plan.muhatap}\nMüvekkil konumu: ${plan.tarafRolu}\nBölüm sırası: ${plan.bolumler}\nKoruyucu kayıtlar: ${plan.koruyucuKayitlar}\nŞekil şartları: ${plan.sekilSartlari}` : "",
    olgular.length ? "Doğrulanmış olgular:\n" + olgular.map((o, i) => `${i + 1}. [${o.tarih}] ${o.karsiIddia ? "(Karşı taraf iddiası — kabul etme) " : ""}${o.olgu} (${o.kaynak})`).join("\n") : "",
    avukatTaslagi?.trim() ? `Avukatın açık taslağı:\n${avukatTaslagi.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * The two-step draft. Step 1 (structured, one shot, never shown): a plan and the facts with their sources. The program then checks
 * every date, amount and rate against the file and the documents. Step 2 (the paper): written from the plan and the checked facts,
 * with the two documents of highest legal weight beside them. Called only when `turKur` says `zincir`.
 *
 * - step 1 fails: its error is returned, nothing else runs;
 * - step 1 cannot be read (no plan, no fact): one ordinary call is made instead;
 * - the stop signal is looked at between the steps: after it, step 2 never starts.
 */
export async function ikiAdimliBelgeYaz(oturum: Pick<Oturum, "modelSor">, girdi: ZincirGirdisi, bugun: string, akis?: ZincirAkisi): ReturnType<Oturum["modelSor"]> {
  akis?.asama?.(ADIM_BIR);
  // step 1 reads the documents and the file only: no conversation, no open draft, and it is never streamed into the answer
  const { acikBelge: avukatTaslagi, konusma: _konusma, secim: _secim, ...gerisi } = girdi;
  const ilk = await oturum.modelSor({ ...gerisi, is: "yaz", kip: "yapili", tekAtim: true, soru: planVeOlguIstemi(girdi.soru), efor: girdi.efor || ADIM_EFORU.bir }, akis?.sinyal ? { sinyal: akis.sinyal } : undefined);
  if (!ilk.ok) return ilk;
  if (akis?.sinyal?.aborted) return red("claude_durduruldu");

  const { plan, olgular } = planVeOlgulariDogrula(ilk.deger.metin, { belgeler: girdi.belgeler, ...(girdi.dosya ? { dosya: girdi.dosya } : {}), soru: girdi.soru, bugun });
  if (!plan && olgular.length === 0) {
    akis?.asama?.(ADIM_TEK);
    return oturum.modelSor({ ...girdi, is: "yaz" }, akis);
  }
  akis?.asama?.(ADIM_IKI);
  const agir = [...girdi.belgeler].sort((a, b) => belgeAgirligi(b.ad) - belgeAgirligi(a.ad)).slice(0, 2);
  // R-7: the documents that the surviving facts cite are always passed on, even when they are not the two heaviest by name
  for (const o of olgular) {
    const b = girdi.belgeler.find((x) => x.ad.trim().toLocaleLowerCase("tr") === o.kaynak.trim().toLocaleLowerCase("tr"));
    if (b && !agir.includes(b)) agir.push(b);
  }
  const son = await oturum.modelSor(
    {
      ...girdi,
      efor: girdi.efor || ADIM_EFORU.iki,
      is: "yaz",
      kip: "belge",
      soru: `${girdi.soru}\n\nAçık belgedeki doğrulanmış hukuki planı ve olgu tablosunu esas alarak tam metni yaz.`,
      belgeler: agir,
      acikBelge: { ad: "Doğrulanmış Hukuki Plan ve Olgular", metin: planOzeti(plan, olgular, avukatTaslagi?.metin) },
    },
    akis,
  );
  return son.ok ? { ok: true, deger: { ...son.deger, iz: `${son.deger.iz} · iki adım` } } : son;
}

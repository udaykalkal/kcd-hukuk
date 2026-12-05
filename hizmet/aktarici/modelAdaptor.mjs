// KCD aktarıcı: the model adapters. Which provider a key belongs to, one question or a streamed answer to Anthropic (its SDK) or to
// any service of the common chat-completions shape, and the list of a key's models. Moved out of aktarici.mjs unchanged (17-S-01).
import { ANTHROPIC_ARAMA_ARACI, WEB_AZAMI, anthropicKaynaklari } from "./webAra.mjs";

/** How many times a paused search turn (`pause_turn`) is handed back to the provider. */
const WEB_DEVAM = 3;

/** The Claude models a key of Anthropic may use. The first is the default. */
export const MODELLER = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"];

/**
 * The providers a key may belong to (owner, 24.11.2026: "any key, not only Anthropic"). Anthropic is called through its
 * own SDK. Every other one here speaks the common chat-completions shape at its own address; `onek` lets the relay
 * recognise a key by how it begins. `diger` is any other service of that shape, at an address an owner types.
 */
export const SAGLAYICILAR = {
  anthropic: { ad: "Anthropic (Claude)", onek: ["sk-ant-"], model: MODELLER[0] },
  openai: { ad: "OpenAI", taban: "https://api.openai.com/v1", onek: ["sk-proj-", "sk-"] },
  nvidia: { ad: "NVIDIA", taban: "https://integrate.api.nvidia.com/v1", onek: ["nvapi-"] },
  google: { ad: "Google (Gemini)", taban: "https://generativelanguage.googleapis.com/v1beta/openai", onek: ["AIza"] },
  openrouter: { ad: "OpenRouter", taban: "https://openrouter.ai/api/v1", onek: ["sk-or-"] },
  groq: { ad: "Groq", taban: "https://api.groq.com/openai/v1", onek: ["gsk_"] },
  mistral: { ad: "Mistral", taban: "https://api.mistral.ai/v1", onek: [] },
  deepseek: { ad: "DeepSeek", taban: "https://api.deepseek.com/v1", onek: [] },
  // Z.AI (Zhipu, GLM), documented at docs.z.ai: chat-completions shape at this one address. Its documentation has NO model-list call, so a key
  // cannot be tried for free (`listeYok`) and the models are the program's own list of documented text models (`modeller`); `ucretsiz` are the ones
  // its pricing page prices "Free" (the "limited-time free" ones are not claimed). It takes no effort field (`eforYok`).
  zai: {
    ad: "Z.AI (GLM)",
    taban: "https://api.z.ai/api/paas/v4",
    onek: [],
    listeYok: true,
    eforYok: true,
    modeller: ["glm-5.4", "glm-5.3", "glm-5.3-flash", "glm-5.3-flashx", "glm-5.2", "glm-5.1", "glm-5", "glm-4.7", "glm-4.7-flash", "glm-4.7-flashx", "glm-4.6", "glm-4.5", "glm-4.5-air", "glm-4.5-flash"],
    ucretsiz: ["glm-4.7-flash", "glm-4.5-flash"],
  },
  // Command Code (commandcode.ai/docs/provider): chat-completions shape and a models list, Bearer key. Every request spends the account's credits
  // (a Go plan can use the API only with free or bought credits), so nothing of it is claimed free and its models come from its own list.
  commandcode: { ad: "Command Code", taban: "https://api.commandcode.ai/provider/v1", onek: [] },
  diger: { ad: "Başka (adresini yazın)", onek: [] },
};

/** What a provider's own message may show: one short line, never a key (the key, or any long token-like piece, is cut out). */
export function guvenliAyrinti(metin, anahtar = "") {
  if (typeof metin !== "string") return undefined;
  let t = metin.replace(/[\u0000-\u001f]+/g, " ");
  if (anahtar && anahtar.length >= 8) t = t.split(anahtar).join("…");
  t = t.replace(/[A-Za-z0-9_.\-]{20,}/g, "…").replace(/\s+/g, " ").trim().slice(0, 200);
  return t || undefined;
}

/** The provider's own error answer (`{ error: { code, message } }`, the shape Z.AI documents and OpenAI's own): the message, and whether it says "no balance". */
export async function hataAyrintisi(y, anahtar) {
  const g = await y.clone().json().catch(() => null);
  const e = g?.error;
  const kodu = String(e?.code ?? "");
  // Command Code: 403 `upgrade_required` is "Go plan with no credits": the key is right, there is no credit (never a refused key)
  return { ayrinti: guvenliAyrinti(typeof e === "string" ? e : e?.message, anahtar), bakiye: kodu === "1113" || kodu === "insufficient_quota", kredi: kodu === "upgrade_required" || e?.type === "upgrade_required" };
}

/** Which provider a key looks like, by its beginning: the longest matching prefix wins. Null when it cannot be told. */
export function saglayiciTani(anahtar) {
  let en = null;
  for (const [id, s] of Object.entries(SAGLAYICILAR)) for (const o of s.onek) if (anahtar.startsWith(o) && (!en || o.length > en.o.length)) en = { id, o };
  return en?.id ?? null;
}

/** An address an owner typed for "diger": https only, a real host name, never this machine or a private network. */
export function tabanGecerli(adres) {
  let u;
  try {
    u = new URL(adres);
  } catch {
    return false;
  }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password) return false;
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false;
  return !/(^|\.)(localhost|internal|local|lan|home|corp)$/.test(h);
}

export const tabani = (kayit) => (kayit.saglayici === "diger" ? kayit.taban : SAGLAYICILAR[kayit.saglayici]?.taban) ?? "";

/** One question to a service of the common chat-completions shape. Throws `{ kod }` like `modelCagir`. */
/** How long one answer may take before the lawyer is told the model did not answer (a few large models stay silent). */
export const MODEL_SURESI_MS = 300_000;

function bitisHatasi(neden, ret) {
  if (ret || neden === "content_filter" || neden === "refusal") return "model_reddetti";
  if (neden && !["stop", "end_turn", "stop_sequence"].includes(neden)) return "model_yarim";
  return null;
}

/** How providers say in words that the question does not fit the model (many give no code of their own). */
const SIGMADI = /prompt is too long|maximum context length|context[_ ]length[_ ]exceeded|input token count.{0,40}exceeds|too many (?:input )?tokens|request_too_large/i;

export async function baglamSiniriniKontrolEt(yanit) {
  if (yanit.status !== 400 && yanit.status !== 413 && yanit.status !== 422) return;
  const sorun = await yanit.clone().json().catch(() => null);
  if (yanit.status === 413 || ["context_length_exceeded","prompt_too_long","input_too_long","request_too_large"].includes(sorun?.error?.code) || SIGMADI.test(String(sorun?.error?.message ?? ""))) throw {kod:"istem_buyuk"};
}

/** The common chat-completions shape knows "high" at most; only the search digest asks for less. */
export const bicimEforu = (efor) => (efor === "low" ? "low" : "high");

export async function uyumluCagir({ taban, anahtar, model, istem, efor, profil = {}, getir = fetch, sure = MODEL_SURESI_MS }) {
  // effort exists only on some models of some providers: it is offered, and dropped when the service refuses it
  const eforu = bicimEforu(efor);
  const bitis = Date.now() + sure;
  const gonder = (ek) =>
    getir(`${taban.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: istem }], [profil.tokenAlani ?? "max_tokens"]: profil.ciktiToken ?? 8000, ...ek }),
      // a redirect is never followed (audit R-12): the answer of a provider cannot send the key somewhere else
      redirect: "error",
      // every attempt shares one deadline: a retry never makes the lawyer wait longer than the limit
      signal: AbortSignal.timeout(Math.max(1, bitis - Date.now())),
    });
  const metni = (g) => (typeof g?.choices?.[0]?.message?.content === "string" && g.choices[0].message.content.trim() ? g.choices[0].message.content : null);
  let y, g = null, text = null;
  try {
    let ek = profil.eforDestegi === false ? {} : { reasoning_effort: eforu };
    y = await gonder(ek);
    await baglamSiniriniKontrolEt(y);
    if ((y.status === 400 || y.status === 422) && profil.eforDestegi !== false) y = await gonder((ek = {}));
    // one stumble of the provider is tried again with what the first try was sent with (the effort is kept)
    if (y.status >= 500) y = await gonder(ek);
    if (y.status === 200) {
      g = await y.json().catch(() => null);
      // an empty answer is reported as it is: there is no hidden second call (16-S-02)
      text = metni(g);
    }
  } catch (e) {
    const kod = e?.kod === "istem_buyuk" ? e.kod : e?.name === "TimeoutError" || e?.name === "AbortError" ? "zaman_asimi" : "ulasilamadi";
    console.log(`model: ${kod} · ${model}`);
    throw { kod };
  }
  const secim = g?.choices?.[0];
  const terminal = bitisHatasi(secim?.finish_reason, secim?.message?.refusal) ?? (text && !secim?.finish_reason ? "model_yarim" : null);
  if (terminal && (text || terminal === "model_reddetti")) throw { kod: terminal };
  let kod = y.status === 401 || y.status === 403 ? "anahtar_red" : y.status === 429 ? "limit" : y.status === 400 || y.status === 404 || y.status === 422 ? "model_yok" : y.status >= 500 ? "saglayici_hata" : y.status !== 200 ? "ulasilamadi" : text === null ? "bos_yanit" : null;
  if (kod) {
    // the reason is kept for whoever looks after the service; never the key, never the text
    console.log(`model: ${kod} · ${model} · durum ${y.status}${g?.choices?.[0]?.finish_reason ? ` · ${g.choices[0].finish_reason}` : ""}`);
    // the provider's own words travel with a refusal, so the screen can say why (an empty balance is not a rate limit)
    const h = y.status !== 200 ? await hataAyrintisi(y, anahtar) : {};
    if (kod === "limit" && h.bakiye) kod = "bakiye_yok";
    if (h.kredi) kod = "kredi_yok";
    throw { kod, ...(h.ayrinti ? { ayrinti: h.ayrinti } : {}) };
  }
  return { text, model: typeof g.model === "string" ? g.model : model, kullanim: { girdi: g.usage?.prompt_tokens ?? 0, cikti: g.usage?.completion_tokens ?? 0 } };
}

/** How long a streamed answer may stay silent before it is given up, and how long it may run in all. */
export const AKIS_BOSLUK_MS = 60_000;
export const AKIS_TOPLAM_MS = 900_000;
/** How long a model may think without writing a single word of the answer. */
export const AKIS_ILK_METIN_MS = 600_000;

/**
 * The same question, answered piece by piece: `yaz(parca)` gets every piece of text as the provider sends it, so a
 * long draft is seen while it is written. The limit is silence (`bosluk`), not the length of the answer. `sinyal`
 * stops it from outside (the lawyer pressed Durdur or closed the page). Throws `{ kod }` like `uyumluCagir`.
 */
export async function uyumluAkis({ taban, anahtar, model, istem, efor, profil = {}, yaz, dusun, sinyal, getir = fetch, bosluk = AKIS_BOSLUK_MS, toplam = AKIS_TOPLAM_MS, ilkMetin = AKIS_ILK_METIN_MS }) {
  const eforu = bicimEforu(efor);
  const kes = new AbortController();
  let neden = "";
  const durdur = (n) => { if (!neden) neden = n; kes.abort(); };
  const disaridan = () => durdur("durduruldu");
  if (sinyal?.aborted) throw { kod: "durduruldu" };
  sinyal?.addEventListener("abort", disaridan, { once: true });
  const hepsi = setTimeout(() => durdur("zaman_asimi"), toplam);
  // the silence limit starts with the model's first sign of life; until then `ilkMetin` is the limit
  let sessiz = null;
  const canli = () => { clearTimeout(sessiz); sessiz = setTimeout(() => durdur("zaman_asimi"), bosluk); };
  // thinking keeps the line alive, but an answer that never starts is given up
  const ilk = setTimeout(() => durdur("zaman_asimi"), ilkMetin);
  const gonder = (ek) =>
    getir(`${taban.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json", accept: "text/event-stream" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: istem }], [profil.tokenAlani ?? "max_tokens"]: profil.ciktiToken ?? 16000, stream: true, ...ek }),
      redirect: "error",
      signal: kes.signal,
    });
  let tamamlandi = false;
  let terminal = null;
  let text = "", gercekModel = model, kullanim = { girdi: 0, cikti: 0 }, durum = 0, sonYanit = null;
  try {
    const eforlu = profil.eforDestegi === false ? {} : { reasoning_effort: eforu };
    // a stream reports its token counts only when asked to
    let ek = { ...eforlu, stream_options: { include_usage: true } };
    let y = await gonder(ek);
    await baglamSiniriniKontrolEt(y);
    const reddedildi = () => y.status === 400 || y.status === 422;
    // a service that refuses a field it does not know: first without the count request (the effort is kept), then without both
    if (reddedildi()) y = await gonder((ek = eforlu));
    if (reddedildi() && ek.reasoning_effort) y = await gonder((ek = {}));
    await baglamSiniriniKontrolEt(y);
    if (y.status >= 500) y = await gonder(ek);
    durum = y.status;
    sonYanit = y;
    if (y.status === 200 && y.body) {
      const coz = new TextDecoder();
      let artan = "";
      for await (const parca of y.body) {
        artan += coz.decode(parca, { stream: true });
        let i;
        while ((i = artan.indexOf("\n")) >= 0) {
          const satir = artan.slice(0, i).trim();
          artan = artan.slice(i + 1);
          if (!satir.startsWith("data:")) continue;
          const veri = satir.slice(5).trim();
          if (veri === "[DONE]") { tamamlandi = true; continue; }
          if (!veri) continue;
          let g = null;
          try { g = JSON.parse(veri); } catch { terminal = "model_yarim"; continue; }
          if (g?.error) terminal = "saglayici_hata";
          const secim = g?.choices?.[0];
          terminal ??= bitisHatasi(secim?.finish_reason, secim?.delta?.refusal);
          if (secim?.finish_reason === "stop") tamamlandi = true;
          if (typeof g?.model === "string") gercekModel = g.model;
          if (g?.usage) kullanim = { girdi: g.usage.prompt_tokens ?? 0, cikti: g.usage.completion_tokens ?? 0 };
          const delta = g?.choices?.[0]?.delta;
          const d = delta?.content;
          // only what the model itself sends counts as life: a provider's empty keep-alive lines do not
          if (typeof d === "string" && d) { canli(); clearTimeout(ilk); text += d; yaz?.(d); }
          else if (delta && (delta.reasoning_content || delta.reasoning)) { canli(); dusun?.(); }
        }
      }
    }
  } catch (e) {
    const kod = e?.kod === "istem_buyuk" ? e.kod : neden || "ulasilamadi";
    console.log(`model akış: ${kod} · ${model} · ${text.length} karakter`);
    throw { kod };
  } finally {
    clearTimeout(hepsi);
    clearTimeout(sessiz);
    clearTimeout(ilk);
    sinyal?.removeEventListener("abort", disaridan);
  }
  if (durum === 200 && (terminal || !tamamlandi)) throw { kod: terminal ?? "model_yarim" };
  let kod = durum === 401 || durum === 403 ? "anahtar_red" : durum === 429 ? "limit" : durum === 400 || durum === 404 || durum === 422 ? "model_yok" : durum >= 500 ? "saglayici_hata" : durum !== 200 ? "ulasilamadi" : !text.trim() ? "bos_yanit" : null;
  if (kod) {
    console.log(`model akış: ${kod} · ${model} · durum ${durum}`);
    const h = durum !== 200 && sonYanit ? await hataAyrintisi(sonYanit, anahtar) : {};
    if (kod === "limit" && h.bakiye) kod = "bakiye_yok";
    if (h.kredi) kod = "kredi_yok";
    throw { kod, ...(h.ayrinti ? { ayrinti: h.ayrinti } : {}) };
  }
  return { text, model: gercekModel, kullanim };
}

/** The model names a key may use, asked from the provider itself, so nobody has to guess a name. */
/** The shape of a Claude model name; a name of any other shape is not one of Anthropic's. */
export const ANTHROPIC_MODEL_ADI = /^claude-[a-z0-9][a-z0-9.-]{1,60}$/;
/** One provider may not stall the list of every key (16-S-04). */
export const MODEL_LISTESI_MS = 8_000;

/** Is this key one of the Anthropic style (Anthropic itself, or another address found to speak it)? And its root. */
export const anthropicBicimi = (kayit) => kayit.saglayici === "anthropic" || (kayit.saglayici === "diger" && kayit.bicim === "anthropic");
const anthropicKoku = (kayit) => (kayit.saglayici === "anthropic" ? "https://api.anthropic.com" : String(kayit.taban ?? "").replace(/\/$/, ""));

export async function modelListesi(kayit, getir = fetch, sure = MODEL_LISTESI_MS) {
  // an address with no model list (found when it was added): the one model the administrator typed
  if (kayit.saglayici === "diger" && kayit.liste === false) return kayit.model ? [kayit.model] : [];
  if (kayit.saglayici === "diger" && kayit.bicim === "anthropic") {
    try {
      const y = await getir(`${anthropicKoku(kayit)}/v1/models?limit=100`, { headers: { "x-api-key": kayit.anahtar, "anthropic-version": "2023-06-01" }, redirect: "error", signal: AbortSignal.timeout(sure) }); // yil-izinli: the date that names the provider's interface version, not a period
      if (y.status === 401 || y.status === 403) throw { kod: "anahtar_red" };
      if (y.status !== 200) return [];
      const g = await y.json();
      return [...new Set((Array.isArray(g?.data) ? g.data : []).map((m) => m?.id).filter((x) => typeof x === "string"))].sort().slice(0, 400);
    } catch (e) {
      if (e?.kod) throw e;
      return [];
    }
  }
  if (kayit.saglayici === "anthropic") {
    // 19-S-03: Anthropic lists its own models; the built-in list is the fallback for anything that goes wrong or comes back empty
    try {
      const y = await getir("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": kayit.anahtar, "anthropic-version": "2023-06-01" }, redirect: "error", signal: AbortSignal.timeout(sure) }); // yil-izinli: the date that names the provider's interface version, not a period
      if (y.status !== 200) return MODELLER;
      const g = await y.json();
      const liste = (Array.isArray(g?.data) ? g.data : []).map((m) => m?.id).filter((x) => typeof x === "string" && ANTHROPIC_MODEL_ADI.test(x));
      return liste.length ? [...new Set(liste)].sort() : MODELLER;
    } catch {
      return MODELLER;
    }
  }
  // a provider with no list call (Z.AI documents none): the program's own documented list, nothing is asked of the provider
  if (SAGLAYICILAR[kayit.saglayici]?.listeYok) return [...(SAGLAYICILAR[kayit.saglayici].modeller ?? [])];
  try {
    const y = await getir(`${tabani(kayit).replace(/\/$/, "")}/models`, { headers: { authorization: `Bearer ${kayit.anahtar}` }, redirect: "error", signal: AbortSignal.timeout(sure) });
    if (y.status === 401 || y.status === 403) throw { kod: "anahtar_red" };
    if (y.status !== 200) return [];
    const g = await y.json();
    // only models that write text: search, speech, image and filter models cannot answer a lawyer
    const yazmaz = /embed|rerank|retriev|detector|guard|safety|pii|whisper|tts|speech|audio|asr|ocr|parse|clip|vision-encoder|video|image|diffusion|starcoder|codegen|translate|moderation|dall-e|sora/i;
    // when the list says which endpoints a model serves (Command Code does), only those that answer chat/completions are offered
    const sohbet = (m) => !Array.isArray(m?.supported_endpoints) || m.supported_endpoints.some((e) => String(e).includes("chat/completions"));
    return (Array.isArray(g?.data) ? g.data : []).filter(sohbet).map((m) => m?.id).filter((x) => typeof x === "string" && !yazmaz.test(x)).sort().slice(0, 400);
  } catch (e) {
    if (e?.kod) throw e;
    return [];
  }
}

/**
 * The free try of a key (19-S-03): the provider's own list of models, which costs nothing. It never sends a question to any model.
 * Throws `{ kod }`: anahtar_red (401/403), limit (429), ulasilamadi (the line or the provider failed), deneme_yok (this provider has no
 * such call: nothing can be said of the key without using it, so no verdict is made).
 */
export async function ucretsizDene(kayit, getir = fetch, sure = MODEL_LISTESI_MS) {
  if (SAGLAYICILAR[kayit.saglayici]?.listeYok || (kayit.saglayici === "diger" && kayit.liste === false)) throw { kod: "deneme_yok" };
  const adres = anthropicBicimi(kayit) ? `${anthropicKoku(kayit)}/v1/models?limit=1` : `${tabani(kayit).replace(/\/$/, "")}/models`;
  const basliklar = anthropicBicimi(kayit) ? { "x-api-key": kayit.anahtar, "anthropic-version": "2023-06-01" } : { authorization: `Bearer ${kayit.anahtar}` }; // yil-izinli: the date that names the provider's interface version, not a period
  let y;
  try {
    y = await getir(adres, { headers: basliklar, redirect: "error", signal: AbortSignal.timeout(sure) });
  } catch {
    throw { kod: "ulasilamadi" };
  }
  if (y.status === 200) return true;
  const h = y.status === 401 || y.status === 403 || y.status === 429 ? await hataAyrintisi(y, kayit.anahtar) : {};
  const ek = h.ayrinti ? { ayrinti: h.ayrinti } : {};
  if (h.kredi) throw { kod: "kredi_yok", ...ek };
  if (y.status === 401 || y.status === 403) throw { kod: "anahtar_red", ...ek };
  if (y.status === 429) throw { kod: "limit", ...ek };
  throw { kod: y.status === 404 || y.status === 405 ? "deneme_yok" : "ulasilamadi" };
}

/**
 * One question to the model with one person's (or the office's) key, through the official SDK. Streams so a long
 * answer cannot hit an HTTP timeout, and lets the API fall back to another model when a safety classifier declines.
 * Throws `{ kod }` with one of: anahtar_red, limit, model_reddetti, ulasilamadi.
 */
/** The provider failed before it answered: the person's per-minute and per-day counts are given back (16-S-03). */
export const SAGLAYICI_YANITSIZ = new Set(["anahtar_red", "limit", "bakiye_yok", "kredi_yok", "saglayici_hata", "ulasilamadi"]);

/** How deeply every question is thought through (owner, 05.12.2026). "max" is left out: much slower for little more. */
export const DERIN_EFOR = "xhigh";

/** Claude thinks as long as the question needs and says what it is thinking: with nothing said, a long thought looks like silence. Billed the same. */
const DUSUNME = { type: "adaptive", display: "summarized" };

/**
 * What Claude is asked for, in order. Thinking counts toward `max_tokens`, so the deep try gets the most room; a model that
 * does not know the effort, the room or the thinking setting (400) is asked again with less. A given budget or `eforYok` is kept as it is.
 */
function claudeDenemeleri(efor, profil, eforYok) {
  const yer = (n) => profil.ciktiToken ?? n;
  if (eforYok) return [{ max_tokens: yer(32000) }];
  const ile = (e, n, dusunme) => ({ max_tokens: yer(n), output_config: { effort: e }, ...(dusunme && !profil.ciktiToken ? { thinking: DUSUNME } : {}) });
  const derin = efor === "low" ? [ile("low", 32000)] : [ile(efor, 64000, true), ile("high", 32000, true), ...(profil.ciktiToken ? [] : [ile("high", 32000)])];
  return [...derin, { max_tokens: yer(32000) }];
}

export async function modelCagir({ anahtar, model, istem, profil = {}, efor = DERIN_EFOR, yaz, dusun, sinyal, taban, eforYok = false, tekDeneme = false, web = false, getir = fetch, sdk = null }) {
  const Anthropic = sdk ?? (await import("@anthropic-ai/sdk")).default; // `sdk` is for tests only
  // another address of the Anthropic style (`taban` = the root where /v1/messages hangs): no redirect is followed, so the key cannot be sent elsewhere
  const istemci = new Anthropic({ apiKey: anahtar, ...(taban ? { baseURL: taban, fetch: (u, i) => getir(u, { ...i, redirect: "error" }) } : {}), ...(tekDeneme ? { maxRetries: 0 } : {}) });
  // web search (2.22.1): Anthropic's own server tool, at most WEB_AZAMI searches (`max_uses`); offered on trust to another address that speaks the Anthropic style
  const arac = web ? [{ type: ANTHROPIC_ARAMA_ARACI, name: "web_search", max_uses: WEB_AZAMI }] : null;
  let mesajlar = [{ role: "user", content: istem }];
  let ileti;
  const icerik = [];
  let girdi = 0, cikti = 0;
  const denemeler = claudeDenemeleri(efor, profil, eforYok);
  const sor = async () => {
    for (;;) {
      let yazildi = false;
      try {
        const akis = istemci.beta.messages.stream({ model, ...denemeler[0], ...(arac ? { tools: arac } : {}), messages: mesajlar }, sinyal ? { signal: sinyal } : undefined);
        if (yaz) akis.on("text", (parca) => { yazildi = true; yaz(parca); });
        // everything but the answer's own words is a sign of life: a thinking block opening, its pieces, a search of the web
        if (dusun) akis.on("streamEvent", (o) => { if (o.type === "content_block_start" ? o.content_block?.type !== "text" : o.type === "content_block_delta" && o.delta?.type !== "text_delta") dusun(); });
        return await akis.finalMessage();
      } catch (e) {
        const reddedildi = e instanceof Anthropic.APIError && e.status === 400 && !SIGMADI.test(String(e.message));
        if (!reddedildi || yazildi || denemeler.length === 1 || sinyal?.aborted) throw e;
        denemeler.shift();
      }
    }
  };
  try {
    // a long search may be paused by the provider (`pause_turn`): the turn is handed back to it as it is, a few times at most
    for (let tur = 0; tur <= (arac ? WEB_DEVAM : 0); tur++) {
      ileti = await sor();
      icerik.push(...(ileti.content ?? []));
      girdi += ileti.usage?.input_tokens ?? 0;
      cikti += ileti.usage?.output_tokens ?? 0;
      if (!arac || ileti.stop_reason !== "pause_turn") break;
      mesajlar = [...mesajlar, { role: "assistant", content: ileti.content }];
    }
  } catch (e) {
    if (sinyal?.aborted) throw { kod: "durduruldu" };
    if (e instanceof Anthropic.APIError && (e.status === 413 || (e.status === 400 && SIGMADI.test(String(e.message))))) throw { kod: "istem_buyuk" };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw { kod: "anahtar_red" };
    if (e instanceof Anthropic.RateLimitError) throw { kod: "limit" };
    if (e instanceof Anthropic.APIError && e.status === 529) throw { kod: "limit" };
    // another address that does not know the tool: the caller hands the question to a search key
    if (arac && taban && e instanceof Anthropic.APIError && (e.status === 400 || e.status === 422)) throw { kod: "arama_araci_yok" };
    throw { kod: "ulasilamadi" };
  }
  const bitis = bitisHatasi(ileti.stop_reason) ?? (!ileti.stop_reason ? "model_yarim" : null);
  if (bitis) throw { kod: bitis };
  const text = icerik.filter((b) => b.type === "text").map((b) => b.text).join("");
  if (!text.trim()) throw { kod: "bos_yanit" };
  return { text, model: ileti.model, kullanim: { girdi, cikti }, ...(arac ? { web: anthropicKaynaklari(icerik) } : {}) };
}

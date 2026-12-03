// KCD aktarıcı: web search through OpenAI and Google (2.22.1), on the same key the program already uses for them. Anthropic's is in `modelAdaptor.mjs`
// (it goes through the SDK). Each call is one request; the answer comes whole and is handed to `yaz` as one piece.
//   OpenAI: the Responses API (`POST {taban}/responses`) with its `web_search` tool and `max_tool_calls` (the chat route has no search for the chosen model).
//   Google: the same key at Gemini's own `generateContent` with `google_search` grounding (the OpenAI-compatible route cannot carry it).
import { MODEL_SURESI_MS, baglamSiniriniKontrolEt, hataAyrintisi } from "./modelAdaptor.mjs";
import { WEB_AZAMI, googleCikti, openaiCikti } from "./webAra.mjs";

/** The relay's own codes for a provider's HTTP status (the same ones the chat route uses). */
const durumKodu = (d) => (d === 401 || d === 403 ? "anahtar_red" : d === 429 ? "limit" : d === 400 || d === 404 || d === 422 ? "model_yok" : d >= 500 ? "saglayici_hata" : "ulasilamadi");

/** One POST with a deadline and the caller's stop signal; a redirect is never followed (the key cannot be sent elsewhere). */
async function gonder({ adres, basliklar, govde, getir, sure, sinyal }) {
  const sinyaller = [AbortSignal.timeout(sure), ...(sinyal ? [sinyal] : [])];
  return getir(adres, { method: "POST", headers: { "content-type": "application/json", ...basliklar }, body: JSON.stringify(govde), redirect: "error", signal: AbortSignal.any(sinyaller) });
}

function aktar(e, sinyal, model) {
  if (e?.kod) return e;
  const kod = sinyal?.aborted ? "durduruldu" : e?.name === "TimeoutError" ? "zaman_asimi" : "ulasilamadi";
  console.log(`web arama: ${kod} · ${model}`);
  return { kod };
}

async function hataFirlat(y, anahtar, model) {
  const kod0 = durumKodu(y.status);
  console.log(`web arama: ${kod0} · ${model} · durum ${y.status}`);
  const h = await hataAyrintisi(y, anahtar);
  throw { kod: kod0 === "limit" && h.bakiye ? "bakiye_yok" : kod0, ...(h.ayrinti ? { ayrinti: h.ayrinti } : {}) };
}

/** One question to OpenAI's Responses API with the `web_search` tool. */
export async function openaiAra({ taban, anahtar, model, istem, efor, profil = {}, yaz, sinyal, getir = fetch, sure = MODEL_SURESI_MS }) {
  const eforu = efor === "low" || efor === "medium" ? efor : "high";
  const adres = `${taban.replace(/\/$/, "")}/responses`;
  const tek = (ek) => gonder({ adres, basliklar: { authorization: `Bearer ${anahtar}` }, govde: { model, input: istem, tools: [{ type: "web_search" }], max_tool_calls: WEB_AZAMI, max_output_tokens: profil.ciktiToken ?? 16000, ...ek }, getir, sure, sinyal });
  let y;
  try {
    let ek = profil.eforDestegi === false ? {} : { reasoning: { effort: eforu } };
    y = await tek(ek);
    await baglamSiniriniKontrolEt(y);
    // an effort the model does not take is dropped, as on the chat route
    if ((y.status === 400 || y.status === 422) && profil.eforDestegi !== false) y = await tek((ek = {}));
    if (y.status >= 500) y = await tek(ek);
  } catch (e) {
    throw aktar(e, sinyal, model);
  }
  if (y.status !== 200) await hataFirlat(y, anahtar, model);
  const g = await y.json().catch(() => null);
  const c = openaiCikti(g);
  if (c.reddetti || g?.incomplete_details?.reason === "content_filter") throw { kod: "model_reddetti" };
  if (g?.status && g.status !== "completed") throw { kod: "model_yarim" };
  if (!c.text.trim()) throw { kod: "bos_yanit" };
  yaz?.(c.text);
  return { text: c.text, model: typeof g.model === "string" ? g.model : model, kullanim: { girdi: g.usage?.input_tokens ?? 0, cikti: g.usage?.output_tokens ?? 0 }, web: c.web };
}

/** The native Gemini root of a key whose program address is the OpenAI-compatible one ("…/v1beta/openai" → "…/v1beta"). */
const googleKok = (taban) => taban.replace(/\/$/, "").replace(/\/openai$/, "");

/** One question to Gemini's `generateContent` with `google_search` grounding. */
export async function googleAra({ taban, anahtar, model, istem, profil = {}, yaz, sinyal, getir = fetch, sure = MODEL_SURESI_MS }) {
  const ad = String(model).replace(/^models\//, "");
  const adres = `${googleKok(taban)}/models/${encodeURIComponent(ad)}:generateContent`;
  let y;
  try {
    y = await gonder({ adres, basliklar: { "x-goog-api-key": anahtar }, govde: { contents: [{ role: "user", parts: [{ text: istem }] }], tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: profil.ciktiToken ?? 16000 } }, getir, sure, sinyal });
    await baglamSiniriniKontrolEt(y);
    if (y.status >= 500) y = await gonder({ adres, basliklar: { "x-goog-api-key": anahtar }, govde: { contents: [{ role: "user", parts: [{ text: istem }] }], tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: profil.ciktiToken ?? 16000 } }, getir, sure, sinyal });
  } catch (e) {
    throw aktar(e, sinyal, model);
  }
  if (y.status !== 200) await hataFirlat(y, anahtar, model);
  const g = await y.json().catch(() => null);
  const c = googleCikti(g);
  if (c.engel || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"].includes(c.bitis)) throw { kod: "model_reddetti" };
  if (c.bitis && c.bitis !== "STOP") throw { kod: "model_yarim" };
  if (!c.text.trim()) throw { kod: "bos_yanit" };
  yaz?.(c.text);
  return { text: c.text, model: typeof g.modelVersion === "string" ? g.modelVersion : ad, kullanim: { girdi: g.usageMetadata?.promptTokenCount ?? 0, cikti: g.usageMetadata?.candidatesTokenCount ?? 0 }, web: c.web };
}

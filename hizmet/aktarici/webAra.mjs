// KCD aktarıcı: web search on the lawyer's own key (2.22.1). The pure parts: which providers are known to search, what a source is, and how the
// sources are read from each provider's own answer. Nothing here calls a provider; `webAraCagri.mjs` does.
//
// Search is the provider's own server-side tool, billed by the provider on the key the lawyer added. It is only ever asked for by a plain question
// of a free conversation (see `webIzni`): never in a file conversation, never in a drafting or document task.

/** Searches one answer may make (where the provider has a way to say so: Anthropic `max_uses`, OpenAI `max_tool_calls`). */
export const WEB_AZAMI = 3;
/** Sources shown under one answer. */
export const KAYNAK_AZAMI = 8;
/** The current versioned type of Anthropic's Messages API server tool (its documented `web_search_20250305`, valid on every current model). */
export const ANTHROPIC_ARAMA_ARACI = "web_search_20250305";

/**
 * Which search tool a key's provider has, or null when none is confirmed. Only the three providers whose documented API the program already
 * speaks are listed; Z.AI, Command Code and any other address ("Başka") are never sent a search tool.
 */
export function aramaSaglayicisi(kayit) {
  return kayit?.saglayici === "anthropic" ? "anthropic" : kayit?.saglayici === "openai" ? "openai" : kayit?.saglayici === "google" ? "google" : null;
}

/** Is search allowed for this request? Only a plain question (`cevap`) the page marked as free: the relay never trusts the mark alone. */
export const webIzni = (govde) => govde?.web === true && govde?.is === "cevap";

const ALAN = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i;

/** The sources of an answer: http(s) only, each address once, a title and the domain the lawyer can read. */
export function kaynakTemizle(liste, azami = KAYNAK_AZAMI) {
  const goruldu = new Set();
  const cikti = [];
  for (const k of Array.isArray(liste) ? liste : []) {
    let u;
    try {
      u = new URL(String(k?.adres ?? ""));
    } catch {
      continue;
    }
    if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password) continue;
    const adres = u.href.length <= 600 ? u.href : "";
    if (!adres || goruldu.has(adres)) continue;
    goruldu.add(adres);
    const alan = typeof k.alan === "string" && ALAN.test(k.alan.trim()) ? k.alan.trim().toLowerCase() : u.hostname.replace(/^www\./i, "").toLowerCase();
    const baslik = String(k?.baslik ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) || alan;
    cikti.push({ baslik, adres, alan });
    if (cikti.length >= azami) break;
  }
  return cikti;
}

/** What goes back to the page about a search: whether it searched, and what it read. */
export const webSonucu = (arandi, kaynaklar) => ({ arandi: arandi === true, kaynaklar: kaynakTemizle(kaynaklar) });

/** A provider with no confirmed search was asked to search: nothing was sent, and the answer says so. */
export const WEB_YOK = Object.freeze({ arandi: false, yok: true, kaynaklar: [] });

/** Anthropic: the sources of an answer (its `web_search_tool_result` blocks, then the citations of the text) and whether the model searched. */
export function anthropicKaynaklari(bloklar) {
  const liste = Array.isArray(bloklar) ? bloklar : [];
  const arandi = liste.some((b) => b?.type === "server_tool_use" && b?.name === "web_search");
  const kaynaklar = [];
  for (const b of liste) {
    if (b?.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) if (r?.type === "web_search_result") kaynaklar.push({ baslik: r.title, adres: r.url });
  }
  for (const b of liste) {
    if (b?.type === "text" && Array.isArray(b.citations)) for (const c of b.citations) if (c?.url) kaynaklar.push({ baslik: c.title, adres: c.url });
  }
  return webSonucu(arandi, kaynaklar);
}

/** OpenAI Responses: the text of the answer, the citations of its text and whether a `web_search_call` was made. `reddetti` = the model refused. */
export function openaiCikti(g) {
  const cikti = Array.isArray(g?.output) ? g.output : [];
  let text = "";
  let reddetti = false;
  const kaynaklar = [];
  for (const o of cikti) {
    if (o?.type !== "message" || !Array.isArray(o.content)) continue;
    for (const p of o.content) {
      if (p?.type === "output_text" && typeof p.text === "string") {
        text += p.text;
        for (const a of Array.isArray(p.annotations) ? p.annotations : []) if (a?.type === "url_citation") kaynaklar.push({ baslik: a.title, adres: a.url });
      } else if (p?.type === "refusal") reddetti = true;
    }
  }
  return { text, reddetti, web: webSonucu(cikti.some((o) => o?.type === "web_search_call"), kaynaklar) };
}

/** Gemini `generateContent` with `google_search`: the text, the grounding sources (a source's title is its domain) and whether it searched. */
export function googleCikti(g) {
  const aday = g?.candidates?.[0];
  const text = (Array.isArray(aday?.content?.parts) ? aday.content.parts : []).filter((p) => typeof p?.text === "string" && p.thought !== true).map((p) => p.text).join("");
  const gm = aday?.groundingMetadata;
  const parcalar = Array.isArray(gm?.groundingChunks) ? gm.groundingChunks : [];
  const kaynaklar = parcalar.filter((c) => c?.web?.uri).map((c) => ({ baslik: c.web.title, adres: c.web.uri, ...(typeof c.web.title === "string" && ALAN.test(c.web.title.trim()) ? { alan: c.web.title } : {}) }));
  return { text, bitis: aday?.finishReason, engel: g?.promptFeedback?.blockReason, web: webSonucu((Array.isArray(gm?.webSearchQueries) && gm.webSearchQueries.length > 0) || parcalar.length > 0, kaynaklar) };
}

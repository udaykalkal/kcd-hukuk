// KCD aktarıcı: "Başka (adresini yazın)" for a provider the program never heard of. The address people paste is cut back to its base, and the
// format of the service is found with FREE calls only (GET of the model list; never a chat request): OpenAI style (`Authorization: Bearer`,
// `/chat/completions`) or Anthropic style (`x-api-key` + `anthropic-version`, `/v1/messages`). What is found is stored with the key.

const SONEKLER = ["/chat/completions", "/completions", "/responses", "/messages", "/models"];
/** How long one of the detection calls may take. */
export const BULMA_SURESI_MS = 8_000;

/**
 * The base of an address a person pasted: a trailing slash, a query, a `/chat/completions`, `/models`, `/messages`, `/responses` or
 * `/completions` is cut off; a missing `https://` is added; `/v1` stays. Null when it is no address. (Whether it is safe is `tabanDogrula`'s.)
 */
export function tabanTemizle(adres) {
  let s = String(adres ?? "").trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  let yol = u.pathname.replace(/\/+$/, "");
  for (let i = 0; i < 3; i++) {
    const son = SONEKLER.find((x) => yol.toLowerCase().endsWith(x));
    if (!son) break;
    yol = yol.slice(0, -son.length).replace(/\/+$/, "");
  }
  return u.hostname.includes(".") ? `${u.protocol}//${u.host}${yol}` : null;
}

const ANTHROPIC_BASLIK = (anahtar) => ({ "x-api-key": anahtar, "anthropic-version": "2023-06-01" }); // yil-izinli: the date that names the provider's interface version, not a period

async function sor(getir, adres, basliklar, sure) {
  try {
    const y = await getir(adres, { headers: basliklar, redirect: "error", signal: AbortSignal.timeout(sure) });
    const tur = String(y.headers?.get?.("content-type") ?? "");
    const metin = await y.text().catch(() => "");
    let g = null;
    try { g = JSON.parse(metin); } catch { /* not JSON */ }
    return { durum: y.status, g, json: g !== null && typeof g === "object", tur };
  } catch {
    return { hata: true };
  }
}

/** The ids of a list in either style, or null when the answer is no model list. */
function liste(g) {
  const dizi = Array.isArray(g?.data) ? g.data : Array.isArray(g) ? g : null;
  if (!dizi) return null;
  const idler = dizi.map((m) => (typeof m === "string" ? m : m?.id)).filter((x) => typeof x === "string" && x);
  // the Anthropic style: `type: "model"` items and paging fields, no `object: "list"`
  const anthropic = g?.object !== "list" && !Array.isArray(g) && ("has_more" in g || "first_id" in g || dizi.some((m) => m?.type === "model"));
  return { idler: [...new Set(idler)].sort().slice(0, 400), anthropic };
}

/** The provider's own words from an error answer of either style. */
const mesaj = (g) => (typeof g?.error === "string" ? g.error : typeof g?.error?.message === "string" ? g.error.message : typeof g?.message === "string" ? g.message : undefined);
const anthropicHatasi = (g) => g?.type === "error" && typeof g?.error?.type === "string";

/**
 * Finds the format of the service at `taban` with GET calls only. Resolves to one of
 * `{ durum: "bulundu", taban, bicim, modeller }` (the key was accepted), `{ durum: "red", taban, bicim, ayrinti }` (the key was refused),
 * `{ durum: "liste_yok", taban, bicim: "openai" }` (the address answers like an API but gives no model list), `{ durum: "api_degil" }`, `{ durum: "ulasilamadi" }`.
 * For the Anthropic style `taban` is the root where `/v1/messages` hangs (without `/v1`).
 */
export async function saglayiciBul({ taban, anahtar, getir = fetch, sure = BULMA_SURESI_MS }) {
  const adaylar = /\/v\d+$/.test(taban) ? [taban] : [taban, `${taban}/v1`];
  let apiGibi = false;
  let cevapVar = false;
  for (const c of adaylar) {
    const kok = c.replace(/\/v1$/, "");
    const r = await sor(getir, `${c}/models`, { authorization: `Bearer ${anahtar}` }, sure);
    if (r.hata) continue;
    cevapVar = true;
    if (r.durum === 200) {
      const l = r.json ? liste(r.g) : null;
      if (l) return l.anthropic ? { durum: "bulundu", taban: kok, bicim: "anthropic", modeller: l.idler } : { durum: "bulundu", taban: c, bicim: "openai", modeller: l.idler };
      continue; // 200 but no list (a page, an empty answer): try the next place
    }
    if (r.durum === 401 || r.durum === 403) {
      // maybe the key is right and only the way of sending it is another (the Anthropic style)
      const r2 = await sor(getir, `${kok}/v1/models`, ANTHROPIC_BASLIK(anahtar), sure);
      const l2 = !r2.hata && r2.durum === 200 && r2.json ? liste(r2.g) : null;
      if (l2) return { durum: "bulundu", taban: kok, bicim: "anthropic", modeller: l2.idler };
      const ant = anthropicHatasi(r.g) || (!r2.hata && anthropicHatasi(r2.g));
      return { durum: "red", taban: ant ? kok : c, bicim: ant ? "anthropic" : "openai", ...(mesaj(r.g) ?? mesaj(r2.g) ? { ayrinti: mesaj(r.g) ?? mesaj(r2.g) } : {}) };
    }
    // 404 / 405 / others: an API says so in JSON; a web page does not
    if (r.json || /json/i.test(r.tur)) apiGibi = true;
  }
  if (!cevapVar) return { durum: "ulasilamadi" };
  return apiGibi ? { durum: "liste_yok", taban, bicim: "openai" } : { durum: "api_degil" };
}

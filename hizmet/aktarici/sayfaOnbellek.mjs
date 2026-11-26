// The program page for a signed-in member (docs/PLAN.md 5.13): compressed once, tagged with an ETag, and answered with
// 304 when the browser's copy is current, so a repeat visit revalidates instead of downloading 1.6 MB again.
import { createHash } from "node:crypto";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { icerikGuvenligi, satirIciBetikler } from "./koruma.mjs";

const bellek = new Map();

function hazirla(html) {
  let o = bellek.get(html);
  if (o) return o;
  const ham = Buffer.from(html, "utf8");
  o = {
    // the page's own inline scripts are allowed by their hash (audit R-08): a hash does not change per response, so the compressed
    // copy and the 304 answers stay valid, which a per-response nonce would have given up
    csp: icerikGuvenligi(satirIciBetikler(html).satirIci.map((b) => b.ozet)),
    etag: `"${createHash("sha256").update(ham).digest("base64url").slice(0, 27)}"`,
    ham,
    gz: gzipSync(ham, { level: 9 }),
    br: brotliCompressSync(ham, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: ham.length } }),
  };
  bellek.clear();
  bellek.set(html, o);
  return o;
}

/** @returns {{ kod: number, basliklar: Record<string,string>, govde: Buffer | null }} */
export function sayfaYaniti(html, istekBasliklari = {}) {
  const o = hazirla(html);
  const temel = { "content-type": "text/html; charset=utf-8", etag: o.etag, vary: "accept-encoding", "cache-control": "private, no-cache", "content-security-policy": o.csp };
  const eslesen = String(istekBasliklari["if-none-match"] ?? "").split(",").map((x) => x.trim().replace(/^W\//, ""));
  if (eslesen.includes(o.etag)) return { kod: 304, basliklar: temel, govde: null };
  const kabul = String(istekBasliklari["accept-encoding"] ?? "");
  if (/\bbr\b/.test(kabul)) return { kod: 200, basliklar: { ...temel, "content-encoding": "br" }, govde: o.br };
  if (/\bgzip\b/.test(kabul)) return { kod: 200, basliklar: { ...temel, "content-encoding": "gzip" }, govde: o.gz };
  return { kod: 200, basliklar: temel, govde: o.ham };
}

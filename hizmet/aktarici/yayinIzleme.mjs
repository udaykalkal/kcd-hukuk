import { createHash } from "node:crypto";

const metin = (html) =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
export function yayinKurallari(json) {
  if (!json) return [];
  const kurallar = JSON.parse(json);
  if (!Array.isArray(kurallar) || kurallar.length > 60) throw Error("Resmî yayın listesi geçersiz");
  const ids = new Set();
  return kurallar.map((k) => {
    const url = new URL(k.adres);
    if (
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".gov.tr") ||
      url.port ||
      url.username ||
      url.password ||
      String(k.tablo).startsWith("rg-") ||
      !/^[a-z0-9-]{1,60}$/.test(k.tablo) ||
      ids.has(k.tablo) ||
      ![k.bas, k.son].every((s) => typeof s === "string" && s.trim().length > 0 && s.length <= 180) ||
      k.bas === k.son
    )
      throw Error("Resmî yayın tanımı geçersiz");
    ids.add(k.tablo);
    return { tablo: k.tablo, adres: url.href, bas: k.bas, son: k.son };
  });
}
/** Keep the section last acknowledged by the office as the comparison base throughout repeated polls or source failures. */
export async function yayinlariKontrol(kurallar, once, getir) {
  const sonuc = {};
  for (const k of kurallar) {
    const eskisi = once[k.tablo];
    const eski = eskisi?.adres === k.adres && eskisi?.bas === k.bas && eskisi?.son === k.son ? eskisi : {};
    try {
      const r = await getir(k.adres, { redirect: "error", signal: AbortSignal.timeout(10000) });
      if (r.status !== 200 || !/text\/html/i.test(r.headers.get("content-type") ?? "")) throw Error();
      const reader = r.body.getReader(),
        chunks = [];
      let adet = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          adet += value.length;
          if (adet > 2000000) {
            await reader.cancel();
            throw Error();
          }
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      const body = metin(Buffer.concat(chunks).toString("utf8")),
        start = body.indexOf(k.bas);
      if (start < 0 || body.indexOf(k.bas, start + k.bas.length) !== -1) throw Error();
      const end = body.indexOf(k.son, start + k.bas.length);
      if (end < 0 || end - start > 12000) throw Error();
      const pasaj = body.slice(start, end).trim();
      if (pasaj === k.bas) throw Error();
      const surum = createHash("sha256")
        .update(k.adres + "\n" + pasaj)
        .digest("hex");
      sonuc[k.tablo] = { ...eski, ...k, kabul: eski.kabul ?? "", pasaj, surum, hata: false };
    } catch {
      sonuc[k.tablo] = { ...eski, ...k, hata: true };
    }
  }
  return sonuc;
}

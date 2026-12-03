/** One source under an answer that used web search: the page's title, its address and the domain the lawyer reads. */
export interface WebKaynagi {
  baslik: string;
  adres: string;
  alan: string;
}
/** What a search did: `arandi` = the model searched; `yok` = this key's provider has no search the program can use (nothing was sent); the sources it read. */
export interface WebSonucu {
  arandi: boolean;
  yok?: boolean;
  kaynaklar: WebKaynagi[];
}

/** The relay's `web` field, read with care: only http(s) links with a title and a domain are kept, whatever else arrives is dropped. */
export function webOku(v: unknown): WebSonucu | undefined {
  const o = v as { arandi?: unknown; yok?: unknown; kaynaklar?: unknown } | null;
  if (!o || typeof o !== "object") return undefined;
  const kaynaklar = (Array.isArray(o.kaynaklar) ? o.kaynaklar : []).flatMap((k): WebKaynagi[] => {
    const x = k as { baslik?: unknown; adres?: unknown; alan?: unknown } | null;
    return x && typeof x.baslik === "string" && typeof x.adres === "string" && /^https?:\/\//i.test(x.adres) && typeof x.alan === "string" && x.alan ? [{ baslik: x.baslik, adres: x.adres, alan: x.alan }] : [];
  });
  return { arandi: o.arandi === true, ...(o.yok === true ? { yok: true } : {}), kaynaklar };
}

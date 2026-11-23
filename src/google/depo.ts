import { red, tamam, type Sonuc } from "../cekirdek/yanit";

/**
 * Small coordination data only: the waiting list, device presence, leases, the follow-up dirty set, this device's
 * preferences (docs/MIMARI.md §8). No copy of the office's records is ever stored here. A path is
 * `collection/name`. Every call answers `Sonuc`; a store that is missing or throws is `depo_yok`, never an exception.
 */
export interface Depo {
  oku(yol: string): Promise<Sonuc<unknown | null>>;
  yaz(yol: string, deger: unknown): Promise<Sonuc<void>>;
  sil(yol: string): Promise<Sonuc<void>>;
  /** Every item under one collection, at most `sinir` (default 500). */
  liste(koleksiyon: string, sinir?: number): Promise<Sonuc<{ yol: string; deger: unknown }[]>>;
}

const SINIR = 500;

async function sar<T>(is: () => Promise<T> | T): Promise<Sonuc<T>> {
  try {
    return tamam(await is());
  } catch {
    return red("depo_yok");
  }
}

/** The path must be `collection/name`, with no empty part and no extra slash. */
export function yolGecerli(yol: string): boolean {
  const p = yol.split("/");
  return p.length === 2 && p.every((x) => x.length > 0);
}

/**
 * Every key of one device lives in its own collections, `<device>~<collection>`, because the Claude login is shared
 * by the whole office (§8). A listing asks the store for exactly that collection, so another device's items never
 * count against the limit. A device id may not contain `/` or `~`.
 */
export function cihazDeposu(depo: Depo, cihazId: string): Depo {
  const idGecerli = cihazId.length > 0 && !/[/~]/.test(cihazId);
  const dolay = (yol: string): string | null => (idGecerli && yolGecerli(yol) ? `${cihazId}~${yol}` : null);
  const hata = () => Promise.resolve(red("depo_yok"));
  return {
    oku: (y) => {
      const d = dolay(y);
      return d ? depo.oku(d) : hata();
    },
    yaz: (y, v) => {
      const d = dolay(y);
      return d ? depo.yaz(d, v) : hata();
    },
    sil: (y) => {
      const d = dolay(y);
      return d ? depo.sil(d) : hata();
    },
    async liste(koleksiyon, sinir) {
      if (!idGecerli || /\//.test(koleksiyon) || !koleksiyon) return red("depo_yok");
      const s = await depo.liste(`${cihazId}~${koleksiyon}`, sinir);
      if (!s.ok) return s;
      return tamam(s.deger.map((x) => ({ yol: x.yol.slice(cihazId.length + 1), deger: x.deger })));
    },
  };
}

/** The part of the browser's storage object the adapter needs. */
export interface TarayiciDepo {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
  readonly length: number;
  key(i: number): string | null;
}

const ONEK = "kcd2:";

/** Browser storage: keys are prefixed `kcd2:`. Any access may throw (private window, blocked site data). */
export function depoTarayici(depo: () => TarayiciDepo | null): Depo {
  const al = (): TarayiciDepo => {
    const d = depo();
    if (!d) throw new Error("depo yok");
    return d;
  };
  return {
    oku: (y) =>
      sar(() => {
        const ham = al().getItem(ONEK + y);
        return ham === null ? null : (JSON.parse(ham) as unknown);
      }),
    yaz: (y, d) => sar(() => al().setItem(ONEK + y, JSON.stringify(d))),
    sil: (y) => sar(() => al().removeItem(ONEK + y)),
    liste: (k, sinir = SINIR) =>
      sar(() => {
        const d = al();
        const on = `${ONEK}${k}/`;
        const cikti: { yol: string; deger: unknown }[] = [];
        for (let i = 0; i < d.length && cikti.length < sinir; i++) {
          const anahtar = d.key(i);
          if (!anahtar?.startsWith(on)) continue;
          const ham = d.getItem(anahtar);
          if (ham !== null) cikti.push({ yol: anahtar.slice(ONEK.length), deger: JSON.parse(ham) as unknown });
        }
        return cikti;
      }),
  };
}

/** The part of the Claude app database the adapter uses (a document store: `doc(path)` and `collection(name)`). */
export interface UygulamaDb {
  doc(yol: string): {
    get(): Promise<{ exists: boolean; data(): unknown }>;
    set(v: unknown): Promise<unknown>;
    delete(): Promise<unknown>;
  };
  collection(ad: string): {
    limit(n: number): { get(): Promise<{ docs: { data(): unknown }[] }> };
  };
}

/** A document is stored as `{ yol, deger }` so a listing never depends on the service's own document ids. */
export function depoUygulamaDb(db: () => UygulamaDb | null): Depo {
  const al = (): UygulamaDb => {
    const d = db();
    if (!d) throw new Error("db yok");
    return d;
  };
  return {
    oku: (y) =>
      sar(async () => {
        const g = await al().doc(y).get();
        return g.exists ? ((g.data() as { deger?: unknown }).deger ?? null) : null;
      }),
    yaz: (y, d) => sar(async () => void (await al().doc(y).set({ yol: y, deger: d }))),
    sil: (y) => sar(async () => void (await al().doc(y).delete())),
    liste: (k, sinir = SINIR) =>
      sar(async () => {
        const g = await al().collection(k).limit(sinir).get();
        return g.docs.map((d) => d.data() as { yol: string; deger: unknown }).filter((x) => typeof x.yol === "string" && x.yol.startsWith(`${k}/`));
      }),
  };
}

/** The Claude artifact database, attached lazily. Absent outside Claude, so every call answers `depo_yok`. */
export function depoClaude(): Depo {
  let onbellek: UygulamaDb | null = null;
  const sade = depoUygulamaDb(() => onbellek);
  const bagla = async (): Promise<void> => {
    if (onbellek) return;
    const k = (globalThis as { claude?: { use?: (ad: string) => Promise<unknown> | unknown } }).claude;
    onbellek = ((await k?.use?.("db")) as UygulamaDb | undefined) ?? null;
  };
  const once = async <T>(is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> => {
    try {
      await bagla();
    } catch {
      return red("depo_yok");
    }
    return is();
  };
  return {
    oku: (y) => once(() => sade.oku(y)),
    yaz: (y, d) => once(() => sade.yaz(y, d)),
    sil: (y) => once(() => sade.sil(y)),
    liste: (k, s) => once(() => sade.liste(k, s)),
  };
}

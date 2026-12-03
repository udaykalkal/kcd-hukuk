import type { TakvimGirdi, TakvimOlay } from "../cekirdek/takvim";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir, GetirYanit } from "./oauth";

/**
 * The Calendar plug (docs/MIMARI.md §2). Every method answers `Sonuc`; a quota or network failure is a code, never a
 * throw. Updates never send invitations again (K-225): the adapters ask for no notification.
 */
export interface TakvimPlug {
  /** The events of one calendar that overlap a range of days (`YYYY-AA-GG`, end exclusive). */
  listele(takvim: string, bas: string, bit: string): Promise<Sonuc<TakvimOlay[]>>;
  /**
   * The same range as a person sees it: every occurrence of a repeating event on its own day, hours in Istanbul time, and
   * the calendar's name as Google calls it (empty when the answer has none). Read only.
   */
  gorunenler(takvim: string, bas: string, bit: string): Promise<Sonuc<TakvimGorunumu>>;
  /** One event by id; `null` when it is gone or was cancelled. */
  al(takvim: string, id: string): Promise<Sonuc<TakvimOlay | null>>;
  /** The event whose description holds the marker line, `null` when there is none. */
  bul(takvim: string, isaret: string): Promise<Sonuc<TakvimOlay | null>>;
  /**
   * `kimlik` (R-27) is a fixed event id derived from the record's marker (`olayKimligi`): a second browser that makes the
   * same event is answered "already exists" by Calendar and gets the first one's id back, so a hearing is never doubled.
   */
  olustur(takvim: string, girdi: TakvimGirdi, kimlik?: string): Promise<Sonuc<string>>;
  guncelle(takvim: string, id: string, girdi: TakvimGirdi): Promise<Sonuc<void>>;
  sil(takvim: string, id: string): Promise<Sonuc<void>>;
}

export interface TakvimGorunumu {
  ad: string;
  olaylar: TakvimOlay[];
}

const TABAN = "https://www.googleapis.com/calendar/v3/calendars";
const SAAT_DILIMI = "Europe/Istanbul";

type Jetonlu = () => Promise<Sonuc<string>>;

interface Google {
  id?: string;
  status?: string;
  summary?: string;
  location?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { email?: string }[];
  colorId?: string;
  recurringEventId?: string;
  recurrence?: string[];
}

/** The fixed Calendar event id of a marker line: 32 hex characters (Calendar accepts a-v and 0-9, five to 1024 of them). */
export async function olayKimligi(isaret: string): Promise<string> {
  const ozet = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(isaret)));
  return [...ozet.slice(0, 16)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

const yerel = (s: string | undefined): string => (s ?? "").replace(/(\.\d+)?(Z|[+-]\d\d:\d\d)$/, "");

function olaya(takvim: string, g: Google): TakvimOlay {
  const tumGun = g.start?.date !== undefined && g.start.dateTime === undefined;
  return {
    id: g.id ?? "",
    takvim,
    baslik: g.summary ?? "",
    yer: g.location ?? "",
    baslangic: tumGun ? (g.start?.date ?? "") : yerel(g.start?.dateTime),
    bitis: tumGun ? (g.end?.date ?? "") : yerel(g.end?.dateTime),
    tumGun,
    aciklama: g.description ?? "",
    katilimcilar: (g.attendees ?? []).map((a) => a.email ?? "").filter(Boolean),
    ...(g.colorId ? { renk: g.colorId } : {}),
    tekrarli: g.recurringEventId !== undefined || (g.recurrence?.length ?? 0) > 0,
  };
}

function govde(g: TakvimGirdi): Google {
  return {
    summary: g.baslik,
    location: g.yer,
    description: g.aciklama,
    start: g.tumGun ? { date: g.baslangic } : { dateTime: g.baslangic, ...{ timeZone: SAAT_DILIMI } },
    end: g.tumGun ? { date: g.bitis } : { dateTime: g.bitis, ...{ timeZone: SAAT_DILIMI } },
    attendees: g.katilimcilar.map((email) => ({ email })),
    ...(g.renk ? { colorId: g.renk } : {}),
  } as Google;
}

/** The Calendar plug for the local page: Google's REST API with the signed-in person's token. */
export function takvimRest(jeton: Jetonlu, getir: Getir, taban: string = TABAN): TakvimPlug {
  async function cagir(yontem: string, adres: string, gov?: unknown): Promise<Sonuc<unknown> & { status?: number }> {
    const t = await jeton();
    if (!t.ok) return t;
    let y: GetirYanit;
    try {
      y = await getir(adres, { method: yontem.toUpperCase(), headers: { authorization: `Bearer ${t.deger}`, ...(gov === undefined ? {} : { "content-type": "application/json" }) }, ...(gov === undefined ? {} : { body: JSON.stringify(gov) }) });
    } catch {
      return red("baglanti_yok");
    }
    let g: unknown = null;
    try {
      g = await y.json();
    } catch {
      /* a delete has no body */
    }
    if (y.status >= 200 && y.status < 300) return { ...tamam(g), status: y.status };
    if (y.status === 401) return red("giris_yok");
    if (y.status === 404 || y.status === 410) return { ...red("kayit_yok"), status: y.status };
    const ileti = (g as { error?: { message?: string; status?: string } } | null)?.error;
    if (y.status === 429 || /rate.?limit|quota/i.test(`${ileti?.message ?? ""} ${ileti?.status ?? ""}`)) return red("kota");
    return { ...red("baglanti_yok"), status: y.status };
  }
  const yol = (takvim: string) => `${taban}/${encodeURIComponent(takvim)}/events`;
  const sorgu = (p: Record<string, string>) => new URLSearchParams(p).toString();

  async function sayfalar(takvim: string, p: Record<string, string>, ad?: (a: string) => void): Promise<Sonuc<TakvimOlay[]>> {
    const cikti: TakvimOlay[] = [];
    let sayfa: string | undefined;
    do {
      const s = await cagir("get", `${yol(takvim)}?${sorgu({ ...p, ...(sayfa ? { pageToken: sayfa } : {}) })}`);
      if (!s.ok) return s;
      const g = s.deger as { summary?: string; items?: Google[]; nextPageToken?: string } | null;
      if (g?.summary) ad?.(g.summary);
      for (const x of g?.items ?? []) if (x.status !== "cancelled") cikti.push(olaya(takvim, x));
      sayfa = g?.nextPageToken;
    } while (sayfa);
    return tamam(cikti);
  }

  return {
    listele: (takvim, bas, bit) => sayfalar(takvim, { timeMin: `${bas}T00:00:00+03:00`, timeMax: `${bit}T00:00:00+03:00`, singleEvents: "false", maxResults: "250" }),
    async gorunenler(takvim, bas, bit) {
      let ad = "";
      const s = await sayfalar(takvim, { timeMin: `${bas}T00:00:00+03:00`, timeMax: `${bit}T00:00:00+03:00`, singleEvents: "true", timeZone: SAAT_DILIMI, maxResults: "2500" }, (a) => void (ad = a));
      return s.ok ? tamam({ ad, olaylar: s.deger }) : s;
    },
    async al(takvim, id) {
      const s = await cagir("get", `${yol(takvim)}/${encodeURIComponent(id)}`);
      if (!s.ok) return s.kod === "kayit_yok" ? tamam(null) : s;
      const g = s.deger as Google;
      return tamam(g.status === "cancelled" ? null : olaya(takvim, g));
    },
    async bul(takvim, isaret) {
      const s = await sayfalar(takvim, { q: isaret, maxResults: "20" });
      return s.ok ? tamam(s.deger.find((o) => o.aciklama.includes(isaret)) ?? null) : s;
    },
    async olustur(takvim, girdi, kimlik) {
      const s = await cagir("post", `${yol(takvim)}?${sorgu({ sendUpdates: "none" })}`, kimlik ? { ...govde(girdi), id: kimlik } : govde(girdi));
      if (!s.ok && kimlik && s.status === 409) {
        // R-27: the event with this id exists already (another browser was first, or it was removed and is in Calendar's bin)
        const var_ = await cagir("get", `${yol(takvim)}/${encodeURIComponent(kimlik)}`);
        if (!var_.ok) return var_;
        if ((var_.deger as Google | null)?.status !== "cancelled") return tamam(kimlik);
        const geri = await cagir("patch", `${yol(takvim)}/${encodeURIComponent(kimlik)}?${sorgu({ sendUpdates: "none" })}`, { ...govde(girdi), status: "confirmed" });
        return geri.ok ? tamam(kimlik) : geri;
      }
      const id = (s.ok ? (s.deger as Google | null)?.id : undefined) ?? "";
      return s.ok ? (id ? tamam(id) : red("baglanti_yok")) : s;
    },
    async guncelle(takvim, id, girdi) {
      const s = await cagir("patch", `${yol(takvim)}/${encodeURIComponent(id)}?${sorgu({ sendUpdates: "none" })}`, govde(girdi));
      return s.ok ? tamam(undefined) : s;
    },
    async sil(takvim, id) {
      const s = await cagir("delete", `${yol(takvim)}/${encodeURIComponent(id)}?${sorgu({ sendUpdates: "none" })}`);
      return s.ok || s.kod === "kayit_yok" ? tamam(undefined) : s;
    },
  };
}

export type { TakvimGirdi, TakvimOlay };

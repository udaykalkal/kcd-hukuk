import type { Sonuc } from "../cekirdek/yanit";
import { red, tamam } from "../cekirdek/yanit";

/**
 * Google sign-in for the local page (docs/KARARLAR.md Y-31): authorization code with PKCE. The client id comes from
 * settings or `.env.local`. A client secret, if the client type needs one, is typed into settings and kept on this
 * computer only. Nothing here is a Vite variable, so nothing ends up in the built page.
 */

export const KAPSAM = {
  tablo: "https://www.googleapis.com/auth/spreadsheets",
  surucu: "https://www.googleapis.com/auth/drive",
  takvim: "https://www.googleapis.com/auth/calendar.events",
  posta: "https://www.googleapis.com/auth/gmail.compose",
} as const;

export const TUM_KAPSAMLAR: readonly string[] = [KAPSAM.tablo, KAPSAM.surucu, KAPSAM.takvim, KAPSAM.posta];

const YETKI_ADRESI = "https://accounts.google.com/o/oauth2/v2/auth";
const JETON_ADRESI = "https://oauth2.googleapis.com/token";

export interface OAuthAyar {
  istemciId: string;
  istemciSirri?: string;
  /** The page's own address, registered at Google as the redirect. */
  yonlendirme: string;
}

export interface Jeton {
  erisim: string;
  yenileme?: string;
  /** Epoch milliseconds when `erisim` stops working. */
  bitis: number;
}

/** Where the token lives on this computer. The real store is the `depo` plug (step 1.5). */
export interface JetonDeposu {
  oku(): Promise<Jeton | null>;
  yaz(jeton: Jeton | null): Promise<void>;
}

export interface GetirYanit {
  status: number;
  json(): Promise<unknown>;
  /** The raw body, for a file download. Absent on a stub that only answers JSON. */
  arrayBuffer?(): Promise<ArrayBuffer>;
  /** The body as it arrives, for an answer that is read piece by piece. Absent on a stub. */
  body?: ReadableStream<Uint8Array> | null;
}
export type Getir = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<GetirYanit>;

/** Settings → config. The id must look like a Google client id; the secret is optional. */
export function ayarOku(girdi: { istemciId?: string; istemciSirri?: string }, yonlendirme: string): Sonuc<OAuthAyar> {
  const id = (girdi.istemciId ?? "").trim();
  if (!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(id)) return red("istemci_yok");
  const sir = (girdi.istemciSirri ?? "").trim();
  return tamam(sir ? { istemciId: id, istemciSirri: sir, yonlendirme } : { istemciId: id, yonlendirme });
}

export function base64Url(bayt: Uint8Array): string {
  let s = "";
  for (const b of bayt) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface Pkce {
  dogrulayici: string;
  meydanOkuma: string;
  durum: string;
}

/** Random bytes and SHA-256 are injected so the flow is testable. The page passes `crypto`. */
export async function pkceUret(rastgele: (n: number) => Uint8Array, ozet: (b: Uint8Array) => Promise<Uint8Array>): Promise<Pkce> {
  const dogrulayici = base64Url(rastgele(48));
  const hash = await ozet(new TextEncoder().encode(dogrulayici));
  return { dogrulayici, meydanOkuma: base64Url(hash), durum: base64Url(rastgele(16)) };
}

export function yetkiAdresi(ayar: OAuthAyar, pkce: Pkce, kapsamlar: readonly string[] = TUM_KAPSAMLAR, eposta?: string): string {
  const p = new URLSearchParams({
    client_id: ayar.istemciId,
    redirect_uri: ayar.yonlendirme,
    response_type: "code",
    scope: kapsamlar.join(" "),
    code_challenge: pkce.meydanOkuma,
    code_challenge_method: "S256",
    state: pkce.durum,
    access_type: "offline",
    prompt: "consent",
  });
  if (eposta) p.set("login_hint", eposta);
  return `${YETKI_ADRESI}?${p.toString()}`;
}

/** The address Google sends the browser back to. The state must match what this page made, or the answer is refused. */
export function geriDonusOku(arama: string, beklenenDurum: string): Sonuc<string> {
  const p = new URLSearchParams(arama);
  if (p.get("error")) return red("giris_red");
  const kod = p.get("code");
  if (!kod || !beklenenDurum || p.get("state") !== beklenenDurum) return red("giris_red");
  return tamam(kod);
}

async function jetonIstegi(govde: Record<string, string>, getir: Getir, simdi: number, eskiYenileme?: string): Promise<Sonuc<Jeton>> {
  let yanit: GetirYanit;
  try {
    yanit = await getir(JETON_ADRESI, {
      method: "post",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(govde).toString(),
    });
  } catch {
    return red("baglanti_yok");
  }
  let g: { access_token?: string; refresh_token?: string; expires_in?: number; error?: string } = {};
  try {
    g = (await yanit.json()) as typeof g;
  } catch {
    /* an unreadable body is handled by the status below */
  }
  if (yanit.status === 429) return red("kota");
  if (yanit.status >= 500) return red("baglanti_yok");
  if (yanit.status !== 200 || !g.access_token) return red("giris_red");
  const yenileme = g.refresh_token ?? eskiYenileme;
  return tamam({ erisim: g.access_token, ...(yenileme ? { yenileme } : {}), bitis: simdi + (g.expires_in ?? 3600) * 1000 });
}

function ortak(ayar: OAuthAyar): Record<string, string> {
  return ayar.istemciSirri ? { client_id: ayar.istemciId, client_secret: ayar.istemciSirri } : { client_id: ayar.istemciId };
}

/** Exchange the code from the redirect for tokens. */
export function kodTakas(ayar: OAuthAyar, kod: string, dogrulayici: string, getir: Getir, simdi: number): Promise<Sonuc<Jeton>> {
  return jetonIstegi({ ...ortak(ayar), grant_type: "authorization_code", code: kod, code_verifier: dogrulayici, redirect_uri: ayar.yonlendirme }, getir, simdi);
}

const PAYI = 60_000;

/**
 * A working access token: the stored one while it has a minute left, else a refreshed one. A refused refresh
 * (the person revoked access, or it expired) clears the store so the page asks for a new sign-in.
 */
export async function jetonAl(ayar: OAuthAyar, depo: JetonDeposu, getir: Getir, simdi: number): Promise<Sonuc<string>> {
  const j = await depo.oku();
  if (!j) return red("giris_yok");
  if (j.bitis - PAYI > simdi) return tamam(j.erisim);
  if (!j.yenileme) {
    await depo.yaz(null);
    return red("giris_yok");
  }
  const s = await jetonIstegi({ ...ortak(ayar), grant_type: "refresh_token", refresh_token: j.yenileme }, getir, simdi, j.yenileme);
  if (s.ok) {
    await depo.yaz(s.deger);
    return tamam(s.deger.erisim);
  }
  if (s.kod === "giris_red") {
    await depo.yaz(null);
    return red("giris_yok");
  }
  return s;
}

export function bellekDeposu(ilk: Jeton | null = null): JetonDeposu & { simdiki(): Jeton | null } {
  let j = ilk;
  return {
    oku: async () => j,
    yaz: async (y) => {
      j = y;
    },
    simdiki: () => j,
  };
}

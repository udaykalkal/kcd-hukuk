import { describe, expect, it } from "vitest";
import { ayarOku, bellekDeposu, geriDonusOku, jetonAl, kodTakas, KAPSAM, pkceUret, yetkiAdresi, type Getir, type OAuthAyar } from "./oauth";

const ID = "123456-abcdef.apps.googleusercontent.com";
const AYAR: OAuthAyar = { istemciId: ID, yonlendirme: "http://localhost:5173/" };

const bayt = (n: number) => Uint8Array.from({ length: n }, (_, i) => i + 1);
const ozet = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(b)));

function sunucu(yanitlar: { status: number; govde?: unknown }[]) {
  const istekler: { adres: string; govde: URLSearchParams }[] = [];
  const getir: Getir = async (adres, init) => {
    istekler.push({ adres, govde: new URLSearchParams(init.body ?? "") });
    const y = yanitlar.shift() ?? { status: 500 };
    return { status: y.status, json: async () => y.govde ?? {} };
  };
  return { getir, istekler };
}

describe("settings", () => {
  it("accepts a Google client id and refuses anything else", () => {
    expect(ayarOku({ istemciId: ` ${ID} ` }, "http://localhost:5173/")).toEqual({ ok: true, deger: AYAR });
    expect(ayarOku({ istemciId: "abc" }, "x")).toEqual({ ok: false, kod: "istemci_yok" });
    expect(ayarOku({}, "x")).toEqual({ ok: false, kod: "istemci_yok" });
  });

  it("keeps a typed secret only when one is typed", () => {
    expect(ayarOku({ istemciId: ID, istemciSirri: " s " }, "u")).toEqual({ ok: true, deger: { istemciId: ID, istemciSirri: "s", yonlendirme: "u" } });
    expect(ayarOku({ istemciId: ID, istemciSirri: "  " }, "u")).toEqual({ ok: true, deger: { istemciId: ID, yonlendirme: "u" } });
  });
});

describe("PKCE and the sign-in address", () => {
  it("makes a verifier, an S256 challenge and a state", async () => {
    const p = await pkceUret(bayt, ozet);
    expect(p.dogrulayici).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(p.meydanOkuma).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const beklenen = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.dogrulayici)));
    expect(p.meydanOkuma).toBe(btoa(String.fromCharCode(...beklenen)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
    expect(p.durum.length).toBeGreaterThan(10);
  });

  it("asks for offline access with consent and the four scopes", async () => {
    const p = await pkceUret(bayt, ozet);
    const u = new URL(yetkiAdresi(AYAR, p, undefined, "a@b.com"));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("client_id")).toBe(ID);
    expect(u.searchParams.get("redirect_uri")).toBe("http://localhost:5173/");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("login_hint")).toBe("a@b.com");
    expect(u.searchParams.get("scope")?.split(" ")).toEqual(Object.values(KAPSAM));
    expect(u.searchParams.get("state")).toBe(p.durum);
  });
});

describe("the redirect", () => {
  it("returns the code only when the state matches", () => {
    expect(geriDonusOku("?code=K1&state=S", "S")).toEqual({ ok: true, deger: "K1" });
    expect(geriDonusOku("?code=K1&state=X", "S")).toEqual({ ok: false, kod: "giris_red" });
    expect(geriDonusOku("?code=K1", "S")).toEqual({ ok: false, kod: "giris_red" });
    expect(geriDonusOku("?error=access_denied&state=S", "S")).toEqual({ ok: false, kod: "giris_red" });
    expect(geriDonusOku("?code=K1&state=", "")).toEqual({ ok: false, kod: "giris_red" });
  });
});

describe("tokens", () => {
  it("exchanges the code, sending the verifier and no secret unless typed", async () => {
    const s = sunucu([{ status: 200, govde: { access_token: "A", refresh_token: "R", expires_in: 3600 } }]);
    const r = await kodTakas(AYAR, "K1", "V", s.getir, 1000);
    expect(r).toEqual({ ok: true, deger: { erisim: "A", yenileme: "R", bitis: 1000 + 3_600_000 } });
    const g = s.istekler[0]?.govde;
    expect(g?.get("code_verifier")).toBe("V");
    expect(g?.get("grant_type")).toBe("authorization_code");
    expect(g?.has("client_secret")).toBe(false);
  });

  it("sends the typed secret", async () => {
    const s = sunucu([{ status: 200, govde: { access_token: "A", expires_in: 10 } }]);
    await kodTakas({ ...AYAR, istemciSirri: "S" }, "K", "V", s.getir, 0);
    expect(s.istekler[0]?.govde.get("client_secret")).toBe("S");
  });

  it("maps a refusal, a quota and a server failure", async () => {
    expect(await kodTakas(AYAR, "K", "V", sunucu([{ status: 400, govde: { error: "invalid_grant" } }]).getir, 0)).toEqual({ ok: false, kod: "giris_red" });
    expect(await kodTakas(AYAR, "K", "V", sunucu([{ status: 429 }]).getir, 0)).toEqual({ ok: false, kod: "kota" });
    expect(await kodTakas(AYAR, "K", "V", sunucu([{ status: 503 }]).getir, 0)).toEqual({ ok: false, kod: "baglanti_yok" });
    const kopuk: Getir = async () => {
      throw new Error("offline");
    };
    expect(await kodTakas(AYAR, "K", "V", kopuk, 0)).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("answers giris_yok when nobody signed in", async () => {
    const s = sunucu([]);
    expect(await jetonAl(AYAR, bellekDeposu(), s.getir, 0)).toEqual({ ok: false, kod: "giris_yok" });
    expect(s.istekler).toEqual([]);
  });

  it("uses the stored token while it has more than a minute left", async () => {
    const s = sunucu([]);
    const d = bellekDeposu({ erisim: "A", yenileme: "R", bitis: 200_000 });
    expect(await jetonAl(AYAR, d, s.getir, 100_000)).toEqual({ ok: true, deger: "A" });
    expect(s.istekler).toEqual([]);
  });

  it("refreshes an old token, stores it, and keeps the refresh token Google does not repeat", async () => {
    const s = sunucu([{ status: 200, govde: { access_token: "B", expires_in: 3600 } }]);
    const d = bellekDeposu({ erisim: "A", yenileme: "R", bitis: 100_000 });
    expect(await jetonAl(AYAR, d, s.getir, 100_000)).toEqual({ ok: true, deger: "B" });
    expect(d.simdiki()).toEqual({ erisim: "B", yenileme: "R", bitis: 100_000 + 3_600_000 });
    expect(s.istekler[0]?.govde.get("grant_type")).toBe("refresh_token");
  });

  it("clears the store when Google refuses the refresh, so the page asks to sign in again", async () => {
    const s = sunucu([{ status: 400, govde: { error: "invalid_grant" } }]);
    const d = bellekDeposu({ erisim: "A", yenileme: "R", bitis: 0 });
    expect(await jetonAl(AYAR, d, s.getir, 100_000)).toEqual({ ok: false, kod: "giris_yok" });
    expect(d.simdiki()).toBeNull();
  });

  it("keeps the store when the failure is only the network", async () => {
    const s = sunucu([{ status: 503 }]);
    const d = bellekDeposu({ erisim: "A", yenileme: "R", bitis: 0 });
    expect(await jetonAl(AYAR, d, s.getir, 100_000)).toEqual({ ok: false, kod: "baglanti_yok" });
    expect(d.simdiki()?.yenileme).toBe("R");
  });

  it("asks to sign in again when an expired token has no refresh token", async () => {
    const d = bellekDeposu({ erisim: "A", bitis: 0 });
    expect(await jetonAl(AYAR, d, sunucu([]).getir, 100_000)).toEqual({ ok: false, kod: "giris_yok" });
    expect(d.simdiki()).toBeNull();
  });
});

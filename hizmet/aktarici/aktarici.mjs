#!/usr/bin/env node
// KCD aktarıcı (relay): serves the page and passes its Google requests on with the office account's access.
// One file, no packages. It stores no record: only the office sign-in (veri/jeton.json) and its settings (veri/ayar.json).
// docs/KARARLAR.md Y-48. Run: node hizmet/aktarici/aktarici.mjs
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BURASI = dirname(fileURLToPath(import.meta.url));
const VERI = process.env.KCD_AKTARICI_VERI ?? join(BURASI, "veri");
const SAYFA = process.env.KCD_AKTARICI_SAYFA ?? join(BURASI, "..", "..", "dist", "index.html");
const PORT = Number(process.env.PORT ?? process.env.KCD_AKTARICI_PORT ?? 8787);
const KOK = "/aktarici";

export const KAPSAMLAR = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/calendar.events",
];

/** The only places a request may be passed on to. Anything else is refused before Google is called. */
const HEDEFLER = [
  { on: `${KOK}/sheets/`, taban: "https://sheets.googleapis.com/", izin: /^v4\/spreadsheets\/[A-Za-z0-9_-]+(\/values(\/[^/]+|:batchGet|:batchUpdate)|:batchUpdate)?$/ },
  { on: `${KOK}/drive/`, taban: "https://www.googleapis.com/drive/", izin: /^v3\/files(\/[A-Za-z0-9_-]+(\/copy)?)?$/ },
  { on: `${KOK}/takvim/`, taban: "https://www.googleapis.com/calendar/", izin: /^v3\/calendars\/[^/]+\/events(\/[^/]+)?$/ },
];

/** `/aktarici/sheets/v4/spreadsheets/ID/values/A1?x=1` → the Google address, or null when the path is not allowed. */
export function hedefAdres(yolVeSorgu) {
  const soru = yolVeSorgu.indexOf("?");
  const yol = soru < 0 ? yolVeSorgu : yolVeSorgu.slice(0, soru);
  const sorgu = soru < 0 ? "" : yolVeSorgu.slice(soru);
  for (const h of HEDEFLER) {
    if (!yol.startsWith(h.on)) continue;
    const kalan = yol.slice(h.on.length);
    if (kalan.includes("..") || !h.izin.test(kalan)) return null;
    return h.taban + kalan + sorgu;
  }
  return null;
}

/** The spreadsheet a Sheets path touches, for the per-file allow-list. */
export function tabloKimligi(yol) {
  return new RegExp(`^${KOK}/sheets/v4/spreadsheets/([A-Za-z0-9_-]+)`).exec(yol)?.[1] ?? null;
}

/** A write must come from this page itself, never from another site open in the same browser. */
export function kaynakUygun(yontem, origin, kendi) {
  if (yontem === "GET" || yontem === "HEAD") return !origin || origin === kendi;
  return origin === kendi;
}

function jsonOku(yol) {
  try {
    return JSON.parse(readFileSync(yol, "utf8"));
  } catch {
    return null;
  }
}

function jsonYaz(yol, deger) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, JSON.stringify(deger, null, 1));
  chmodSync(yol, 0o600);
}

export function aktariciKur({ veri = VERI, sayfa = SAYFA, port = PORT, getir = fetch } = {}) {
  const ayarYolu = join(veri, "ayar.json");
  const jetonYolu = join(veri, "jeton.json");
  const kendi = `http://localhost:${port}`;
  const yonlendirme = `${kendi}${KOK}/geri`;
  const durumlar = new Set();
  let erisim = null; // { deger, bitis }

  const ayar = () => jsonOku(ayarYolu) ?? {};
  const jeton = () => jsonOku(jetonYolu);

  async function jetonIste(govde) {
    const a = ayar();
    const y = await getir("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: a.istemciId ?? "", client_secret: a.istemciSirri ?? "", ...govde }).toString(),
    });
    const g = await y.json().catch(() => ({}));
    return y.status === 200 && g.access_token ? g : null;
  }

  async function erisimAl() {
    if (erisim && erisim.bitis - 60_000 > Date.now()) return erisim.deger;
    const j = jeton();
    if (!j?.yenileme) return null;
    const g = await jetonIste({ grant_type: "refresh_token", refresh_token: j.yenileme });
    if (!g) return null;
    erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
    return erisim.deger;
  }

  function yanit(res, kod, govde, basliklar = {}) {
    const b = typeof govde === "string" ? govde : JSON.stringify(govde);
    res.writeHead(kod, { "content-type": typeof govde === "string" ? "text/html; charset=utf-8" : "application/json; charset=utf-8", "cache-control": "no-store", ...basliklar });
    res.end(b);
  }

  async function govdeOku(req) {
    const parca = [];
    let boyut = 0;
    for await (const c of req) {
      boyut += c.length;
      if (boyut > 30_000_000) throw new Error("buyuk");
      parca.push(c);
    }
    return Buffer.concat(parca);
  }

  async function isle(req, res) {
    const u = new URL(req.url ?? "/", kendi);
    const yol = u.pathname;
    if (!kaynakUygun(req.method ?? "GET", req.headers.origin, kendi)) return yanit(res, 403, { kod: "kaynak_red" });

    if (yol === "/" || yol === "/index.html") {
      if (!existsSync(sayfa)) return yanit(res, 503, "<p>Sayfa henüz derlenmedi (npm run build).</p>");
      return yanit(res, 200, readFileSync(sayfa, "utf8"));
    }
    if (yol === `${KOK}/durum`) {
      const a = ayar();
      return yanit(res, 200, { aktarici: true, kurulu: Boolean(a.istemciId && a.istemciSirri), giris: Boolean(jeton()?.yenileme), baglanti: a.baglanti ?? null });
    }
    if (yol === `${KOK}/giris`) {
      const a = ayar();
      if (!a.istemciId || !a.istemciSirri) return yanit(res, 503, "<p>Aktarıcı kurulmadı: veri/ayar.json içinde istemciId ve istemciSirri yok.</p>");
      const durum = randomBytes(16).toString("hex");
      durumlar.add(durum);
      const p = new URLSearchParams({ client_id: a.istemciId, redirect_uri: yonlendirme, response_type: "code", scope: KAPSAMLAR.join(" "), state: durum, access_type: "offline", prompt: "consent" });
      res.writeHead(302, { location: `https://accounts.google.com/o/oauth2/v2/auth?${p}` });
      return res.end();
    }
    if (yol === `${KOK}/geri`) {
      const durum = u.searchParams.get("state") ?? "";
      const kod = u.searchParams.get("code");
      if (!kod || !durumlar.delete(durum)) return yanit(res, 400, "<p>Google girişi tamamlanmadı. Yeniden deneyin.</p>");
      const g = await jetonIste({ grant_type: "authorization_code", code: kod, redirect_uri: yonlendirme });
      if (!g?.refresh_token) return yanit(res, 400, "<p>Google kalıcı izin vermedi. Yeniden deneyin.</p>");
      jsonYaz(jetonYolu, { yenileme: g.refresh_token, alindi: new Date().toISOString() });
      erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
      res.writeHead(302, { location: "/" });
      return res.end();
    }

    const hedef = hedefAdres(yol + u.search);
    if (!hedef) return yanit(res, 404, { kod: "adres_yok" });
    const izinli = ayar().tablolar;
    const tablo = tabloKimligi(yol);
    if (Array.isArray(izinli) && tablo && !izinli.includes(tablo)) return yanit(res, 403, { kod: "tablo_izinli_degil" });
    const t = await erisimAl();
    if (!t) return yanit(res, 401, { kod: "giris_yok" });
    const yontem = req.method ?? "GET";
    const govde = yontem === "GET" || yontem === "HEAD" ? undefined : await govdeOku(req);
    const y = await getir(hedef, {
      method: yontem,
      headers: { authorization: `Bearer ${t}`, ...(req.headers["content-type"] ? { "content-type": req.headers["content-type"] } : {}) },
      ...(govde && govde.length ? { body: govde } : {}),
    });
    const b = Buffer.from(await y.arrayBuffer());
    res.writeHead(y.status, { "content-type": y.headers.get("content-type") ?? "application/json", "cache-control": "no-store" });
    res.end(b);
  }

  const sunucu = createServer((req, res) => {
    isle(req, res).catch(() => {
      if (!res.headersSent) yanit(res, 502, { kod: "baglanti_yok" });
      else res.end();
    });
  });
  return { sunucu, kendi, yonlendirme };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { sunucu, kendi, yonlendirme } = aktariciKur();
  sunucu.listen(PORT, "localhost", () => {
    console.log(`KCD aktarıcı: ${kendi}\nGoogle girişi: ${kendi}${KOK}/giris\nYönlendirme adresi (Google'a kayıtlı olmalı): ${yonlendirme}`);
  });
}

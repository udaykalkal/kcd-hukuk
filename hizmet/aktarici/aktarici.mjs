#!/usr/bin/env node
// KCD aktarıcı (relay): serves the page, keeps the office records in the database (tabloDeposu.mjs) and reaches Drive and
// Calendar with the office account's access. On disk: the office sign-in (veri/jeton.json) and settings (veri/ayar.json).
// docs/KARARLAR.md Y-48. Run: node hizmet/aktarici/aktarici.mjs
import { modelProfili } from "./modelProfili.mjs";
import { createServer } from "node:http";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { gzipSync, inflateRawSync } from "node:zlib";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { lookup as dnsAra } from "node:dns/promises";
import { fileURLToPath } from "node:url";
import { OFIS_ORTAMI, ORTAMLAR, veritabaniKapisi } from "./veritabani.mjs";
import { beklenenOzeti, tabloDeposu, tabloIstegi, yanitDurumu } from "./tabloDeposu.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { buroKur } from "./buroKur.mjs";
import { klasorBagla } from "./klasorBagla.mjs";
import { ikinciKopyaKur } from "./ikinciKopya.mjs";

export { beklenenOzeti };
import { ictihatUyku } from "./ictihatUyku.mjs";
import { acikNumara } from "./numaraDenetimi.mjs";
import { yayinKurallari, yayinlariKontrol } from "./yayinIzleme.mjs";
import { oranDeposu } from "./oranDeposu.mjs";
import { hesapGazeteleri } from "./hesapGazete.mjs";
import { hesapDayanaklariniKontrol, gibTarifeOnerileri } from "./hesapDayanaklari.mjs";
import { asgariGetir } from "./asgariKaynak.mjs";
import { SAYFADAN_OKUNAN, endeksSerileri, oranlariGetir, sayfalariGetir, yeniOneriler } from "./resmiOran.mjs";
import { sayfaYaniti } from "./sayfaOnbellek.mjs";
import { GUVENLIK_BASLIKLARI, baglantiDuzenlemesiDenetle, baglantiYazimlariDenetle, driveIstegiDenetle, kotaKur, silmeIstegiMi, tabanDogrula, takvimIstegiHazirla } from "./koruma.mjs";

export { silmeIstegiMi };
import { EFORLAR, MODELLER, SAGLAYICILAR, SAGLAYICI_YANITSIZ, VARSAYILAN_EFOR, modelCagir, modelListesi, saglayiciTani, tabanGecerli, tabani, uyumluAkis, uyumluCagir } from "./modelAdaptor.mjs";

export * from "./modelAdaptor.mjs";
import { ANAHTAR_AZAMI, anahtarDeposu, jsonOku, jsonYaz, kilitKur, ofisDeposu } from "./kasa.mjs";

export { ANAHTAR_AZAMI, anahtarDeposu, kilitKur, ofisDeposu } from "./kasa.mjs";
import { KURULUM_BILDIRIMI, DUGME, GIRIS_SAYFASI, GIZLILIK_SAYFASI, KACIS, KLASOR_NEDENI, KLASOR_SATIRI, SAYFA_KABUGU, kurulumEkle } from "./sayfalar.mjs";
import { DURUM_AZAMI, DURUM_OMRU_MS, KAPSAMLAR, OFIS_KAPSAMLARI_EK, OTURUM_BOSTA_MS, OTURUM_MUTLAK_MS, OTURUM_YENILEME_ARASI_MS, adresDenetle, b64, cerezOku, ekipListesi, kaynakUygun, kucuk, olay, oturumAyrinti, oturumImzala } from "./oturum.mjs";

export { KURULUM_BILDIRIMI, kurulumEkle } from "./sayfalar.mjs";
import { oturumDeposuKur } from "./oturum.mjs";
import { fotoKur } from "./fotoYolu.mjs";
import { taslakKur } from "./taslakYolu.mjs";
import { belgeKur } from "./belgeYolu.mjs";
import { DIS_CAGRI_SURESI } from "./sure.mjs";
import { ictihatKur } from "./ictihatYolu.mjs";
import { modelKur } from "./modeller.mjs";
import { rolSatiriniBul } from "./roller.mjs";
import { oranlarKur } from "./oranlar.mjs";
import { DOSYA_SINIRI, KLASOR, driveKur, udfMetni } from "./drive.mjs";

export { BELGE_ROLLERI, ZIP_AZAMI_CIKTI, ZIP_AZAMI_GIRIS, ZIP_AZAMI_TOPLAM, klasorKokleri, takvimSatirlari, udfMetni, zipOku } from "./drive.mjs";
export { DURUM_AZAMI, DURUM_OMRU_MS, KAPSAMLAR, OFIS_KAPSAMLARI_EK, OTURUM_BOSTA_MS, OTURUM_MUTLAK_MS, OTURUM_YENILEME_ARASI_MS, adresDenetle, ekipEpostalari, ekipListesi, kaynakUygun, olay, oturumAyrinti, oturumImzala, oturumOku } from "./oturum.mjs";

const BURASI = dirname(fileURLToPath(import.meta.url));
const VERI = process.env.KCD_AKTARICI_VERI ?? join(BURASI, "veri");
const SAYFA = process.env.KCD_AKTARICI_SAYFA ?? join(BURASI, "..", "..", "dist", "index.html");
const SIMGE = process.env.KCD_AKTARICI_SIMGE ?? join(BURASI, "simge");

const PORT = Number(process.env.PORT ?? process.env.KCD_AKTARICI_PORT ?? 8787);
const KOK = "/aktarici";
/** The backup routes under `db/tablo/`: a yönetici's, by POST (yedek.mjs). */
const YEDEK_ISLERI = new Set(["yedek", "yedek-durum", "yedek-liste", "yedek-indir", "geri-yukle", "bakim"]);




export function aktariciKur({ veri = VERI, sayfa = SAYFA, port = PORT, getir = fetch, adres = process.env.KCD_ADRES, gizliAd = process.env.KCD_OFIS_GIZLISI, anahtarGizlisi = process.env.KCD_ANAHTAR_GIZLISI, model = modelCagir, simdi = () => Date.now(), cozucu = (ad) => dnsAra(ad, { all: true }), disCagriSuresi = DIS_CAGRI_SURESI } = {}) {
  const kota = kotaKur({ simdi });
  let saglikOnbellek = null;
  const ayarYolu = join(veri, "ayar.json");
  const jetonYolu = join(veri, "jeton.json");
  const kendi = (adres || `http://localhost:${port}`).replace(/\/$/, "");
  const ofis = ofisDeposu({ jetonYolu, gizliAd, getir });
  const anahtarlar = anahtarDeposu({ yol: join(veri, "anahtarlar.json"), gizliAd: anahtarGizlisi, getir });
  // the office database (docs/VERITABANI.md): only the trial environment may be written until the configuration opens the real one
  const db = veritabaniKapisi({ getir });
  // the office's tables kept in the database as they are (docs/VERITABANI.md §8.6): same door, same ceiling; the copy-in
  // reads Google with the office access this relay already holds (`erisimAl`), and the allow-list of workbooks applies
  const tabloDepo = tabloDeposu({ kapi: db, tablolar: () => ayar().tablolar, canliAcik: () => ayar().dbCanli === true, saat: () => new Date(simdi()) });
  const { DRIVE, ust, driveIste, koklerAl, koklerUnut, takvimlerAl, takvimleriUnut, yedekKlasorleri, bilgiAl, kokuBul, ogeYap, tirnak, yuklemedenMetin, metinOku, baytOku } = driveKur({ getir, ayar: () => ayar(), tabloDepo, erisimAl: () => erisimAl() });
  const ikinciKopya = ikinciKopyaKur({ getir, kova: () => ayar().yedekKovasi, saat: () => new Date(simdi()) });
  const yedekler = yedekHizmeti({ ikinci: ikinciKopya, depo: tabloDepo, drive: yedekDrive({ iste: driveIste }), klasor: async () => (await yedekKlasorleri())[0] ?? null, baglanti: () => ayar().baglanti, izinli: (ortam) => tabloDepo.izinliListe(ortam, ayar().tablolar), surum: process.env.K_REVISION ?? "yerel", saat: () => new Date(simdi()) });
  /** While maintenance is on nothing is written for the office, Drive and Calendar included. An unreachable database does not block. */
  /** "acik", "kapali" or "bilinmiyor": a state that cannot be read is NOT "off" (a write must not slip through a restore). */
  const bakimDurumu = async () => {
    try {
      return (await tabloDepo.bakimOku(ayar().dbOrtam ?? OFIS_ORTAMI)).acik === true ? "acik" : "kapali";
    } catch {
      return "bilinmiyor";
    }
  };
  /** The refusal a protected Drive or Calendar write gets while maintenance is on, or while it cannot be known; null when the write may go on. */
  const bakimRedi = async (res) => {
    const d = await bakimDurumu();
    if (d === "acik") return yanit(res, 423, { kod: "bakimda" });
    if (d === "bilinmiyor") return yanit(res, 503, { kod: "bakim_okunamadi" });
    return null;
  };
  async function yedekIstegi(res, { alt, yontem, kisi, govde }) {
    if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
    if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
    const g = govde && typeof govde === "object" && !Array.isArray(govde) ? govde : {};
    // the environment the relay is set to is the one that counts; the page's own word only where none is set
    const ortam = ayar().dbOrtam ?? g.ortam ?? OFIS_ORTAMI;
    const dosyaId = typeof g.dosyaId === "string" ? g.dosyaId : "";
    // audit R-16: a folder the page names must be one the office bound for backups and allowed to be written
    if (g.klasor !== undefined && !(await yedekKlasorleri()).includes(g.klasor)) return yanit(res, 403, { kod: "izin_yok" });
    if (alt === "yedek-indir") {
      const s = await yedekler.indir(ortam, kisi, dosyaId);
      if (!s.ok) return yanit(res, yanitDurumu(s.kod), { kod: s.kod });
      res.writeHead(200, { "content-type": "application/zip", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(s.ad)}`, "content-length": String(s.icerik.length), "cache-control": "no-store" });
      return void res.end(s.icerik);
    }
    const s = await (alt === "yedek" ? yedekler.al(ortam, { kim: kisi, otomatik: g.otomatik === true })
      : alt === "yedek-durum" ? yedekler.durum(ortam)
      : alt === "yedek-liste" ? yedekler.liste(ortam)
      : alt === "geri-yukle" ? yedekler.geriYukle(ortam, kisi, dosyaId, g.onay, { onceYedeksiz: g.onceYedeksiz === true })
      : yedekler.bakim(ortam, kisi, g.acik));
    if (alt === "geri-yukle" || alt === "bakim") olay(alt === "bakim" ? "bakim" : "geri_yukleme", kisi, { sonuc: s.ok ? "tamam" : s.kod });
    const { ok, ...gerisi } = s;
    return yanit(res, ok ? 200 : yanitDurumu(s.kod), gerisi);
  }
  const yonlendirme = `${kendi}${KOK}/geri`;
  const durumlar = new Map(); // state nonce → { tur: "ofis" | "kisi", bitis } (audit R-06: expires, capped)
  const { iptalYukle, iptalKaydet, oturumlariIptalEt, oturumGecerliMi, kapaliOturumlar } = oturumDeposuKur({ veri, simdi, ayar: () => ayar(), tabloDepo });
  let erisim = null; // { deger, bitis }
  let ekip = null; // { epostalar, bitis }

  /** Settings come from the environment on a host and from veri/ayar.json on a developer's computer; the cookie secret is made once. */
  const ayar = () => {
    const a = jsonOku(ayarYolu) ?? {};
    const e = process.env;
    if (e.KCD_ISTEMCI_ID) a.istemciId = e.KCD_ISTEMCI_ID;
    if (e.KCD_ISTEMCI_SIRRI) a.istemciSirri = e.KCD_ISTEMCI_SIRRI;
    if (e.KCD_BAGLANTI) a.baglanti = e.KCD_BAGLANTI;
    if (e.KCD_TABLOLAR) a.tablolar = e.KCD_TABLOLAR.split(",").map((x) => x.trim()).filter(Boolean);
    if (e.KCD_YONETICILER) a.yoneticiler = e.KCD_YONETICILER.split(",").map((x) => x.trim()).filter(Boolean);
    if (e.KCD_OTURUM_SIRRI) a.oturumSirri = e.KCD_OTURUM_SIRRI;
    if (e.KCD_OFIS_HESABI) a.ofisHesabi = e.KCD_OFIS_HESABI;
    if (e.KCD_DB_ORTAM) a.dbOrtam = e.KCD_DB_ORTAM;
    if (e.KCD_DB_CANLI === "1") a.dbCanli = true; // the real environment opens only by this variable (the data folder of a Cloud Run instance does not persist)
    if (e.KCD_YEDEK_KLASORU) a.yedekKlasoru = e.KCD_YEDEK_KLASORU;
    // 19-S-06: the bucket of the second backup copy; empty or missing = the feature is off (nothing leaves)
    if (e.KCD_YEDEK_KOVASI) a.yedekKovasi = e.KCD_YEDEK_KOVASI.trim();
    if (!a.oturumSirri) {
      a.oturumSirri = randomBytes(32).toString("base64url");
      try {
        jsonYaz(ayarYolu, { ...(jsonOku(ayarYolu) ?? {}), oturumSirri: a.oturumSirri });
      } catch {
        /* a read-only disk: the secret lives as long as this process; a host sets KCD_OTURUM_SIRRI */
      }
    }
    return a;
  };
  const yoneticiMi = (eposta) => (ayar().yoneticiler ?? []).map(kucuk).includes(kucuk(eposta));

  /** Who may sign in: the owner(s) named in the settings, and every active EKİP row of the connection file (read at most once a minute). */
  async function izinliMi(eposta) {
    if (yoneticiMi(eposta)) return true;
    const liste = await ekipOku();
    return liste ? liste.includes(kucuk(eposta)) : false;
  }

  /** A signed-in person who is no longer on the team: true only when the list was read and the address is not on it (a passing
   * Google error never signs anyone out). Checked on every request, so a removed member loses access within a minute. */
  async function ekiptenCikmis(eposta) {
    if (yoneticiMi(eposta) || !ayar().baglanti) return false;
    const liste = await ekipOku();
    // an empty list means the sheet could not be understood (renamed tab, missing heading): nobody is signed out on that
    return liste && liste.length > 0 ? !liste.includes(kucuk(eposta)) : false;
  }

  /** The team's addresses, read at most once a minute; null when they could not be read. */
  async function ekipOku() {
    const a = ayar();
    if (!a.baglanti) return null;
    if (!ekip || ekip.bitis < simdi()) {
      const epostalar = await ekipListesi({ ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti, depo: tabloDepo });
      if (!epostalar) return null;
      ekip = { epostalar, bitis: simdi() + 60_000 };
    }
    return ekip.epostalar;
  }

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
    const yenileme = await ofis.oku();
    if (!yenileme) return null;
    const g = await jetonIste({ grant_type: "refresh_token", refresh_token: yenileme });
    if (!g) return null;
    erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
    return erisim.deger;
  }

  function yanit(res, kod, govde, basliklar = {}) {
    const b = typeof govde === "string" ? (govde.startsWith("<!doctype") ? kurulumEkle(govde) : govde) : JSON.stringify(govde);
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

  const { oranIstegi } = oranlarKur({ veri, getir, simdi, db, anahtarlar, yanit, govdeOku, yoneticiMi });

  /** The text of the roles row of the office's AYARLAR tab (19-S-01); null when the office set none or it cannot be read. */
  const rolAyari = async () => {
    const a = ayar();
    if (!a.baglanti) return null;
    const r = await tabloDepo.okuCok(a.dbOrtam ?? OFIS_ORTAMI, a.baglanti, ["'AYARLAR'!A1:B500"]).catch(() => null);
    return r?.ok ? rolSatiriniBul(r.degerler?.[0]) : null;
  };

  const { modelIstegi } = modelKur({ getir, model, cozucu, kota, anahtarlar, yanit, govdeOku, yoneticiMi, rolAyari, simdi });

  const { ictihatIstegi } = ictihatKur({ getir, sure: disCagriSuresi, kota, yanit, govdeOku, yoneticiMi, metinOku, yuklemedenMetin });

  const { belgeIstegi } = belgeKur({ getir, sure: disCagriSuresi, yanit, govdeOku, erisimAl, bakimRedi, ekipOku, drive: { DRIVE, ust, driveIste, koklerAl, takvimlerAl, bilgiAl, kokuBul, ogeYap, tirnak, metinOku, baytOku, yuklemedenMetin } });

  const { fotoIstegi, fotoDonustur } = fotoKur({ tabloDepo, yanit, govdeOku, yoneticiMi });
  const { taslakIstegi } = taslakKur({ tabloDepo, yanit, govdeOku, simdi });

  async function isle(req, res) {
    const u = new URL(req.url ?? "/", kendi);
    const yol = u.pathname;
    if (!kaynakUygun(req.method ?? "GET", req.headers.origin, kendi)) return yanit(res, 403, { kod: "kaynak_red" });
    const a = ayar();
    const simdiMs = simdi();
    const oturum = oturumAyrinti(a.oturumSirri, cerezOku(req.headers.cookie, "kcd_o"), simdiMs);
    // only a relay that is connected to the office database keeps the ended sessions there (`baglanti` is set on every real host)
    if (oturum && a.baglanti) await iptalYukle();
    let kisi = oturum && oturumGecerliMi(oturum) ? oturum.e : null;
    const cerez = (deger, omur) => `kcd_o=${deger}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${omur}${kendi.startsWith("https:") ? "; Secure" : ""}`;
    const durumCerezi = (deger, omur) => `kcd_s=${deger}; Path=${KOK}; HttpOnly; SameSite=Lax; Max-Age=${omur}${kendi.startsWith("https:") ? "; Secure" : ""}`;
    // removed from the team since signing in: the session ends now, not when the cookie expires, and every cookie the person
    // held stays dead even if they are added again later (audit R-07)
    if (kisi && (await ekiptenCikmis(kisi))) {
      await oturumlariIptalEt(kisi);
      kisi = null;
      res.setHeader("set-cookie", cerez("", 0));
    }
    // the idle part slides with use (at most every 5 minutes); the absolute end never moves
    if (kisi && oturum.g !== undefined && (yol === "/" || yol.startsWith(`${KOK}/`)) && oturum.g - simdiMs < OTURUM_BOSTA_MS - OTURUM_YENILEME_ARASI_MS) {
      const g = Math.min(oturum.b, simdiMs + OTURUM_BOSTA_MS);
      res.setHeader("set-cookie", cerez(oturumImzala(a.oturumSirri, oturum.e, oturum.b, { i: oturum.i, g, s: oturum.s }), Math.max(1, Math.floor((oturum.b - simdiMs) / 1000))));
    }
    const googleaGit = (tur, kapsam, ek) => {
      // the state is signed, lives ten minutes and is tied to this browser by a cookie, so a callback opened in another browser fails
      const nonce = randomBytes(16).toString("hex");
      const bitis = simdiMs + DURUM_OMRU_MS;
      for (const [k, v] of durumlar) if (v.bitis <= simdiMs) durumlar.delete(k);
      while (durumlar.size >= DURUM_AZAMI) durumlar.delete(durumlar.keys().next().value);
      durumlar.set(nonce, { tur, bitis });
      const govde = b64(JSON.stringify({ r: nonce, t: tur, b: bitis }));
      const durum = `${govde}.${createHmac("sha256", a.oturumSirri).update(govde).digest("base64url")}`;
      const p = new URLSearchParams({ client_id: a.istemciId, redirect_uri: yonlendirme, response_type: "code", scope: kapsam, state: durum, ...ek });
      res.writeHead(302, { location: `https://accounts.google.com/o/oauth2/v2/auth?${p}`, "set-cookie": durumCerezi(nonce, DURUM_OMRU_MS / 1000) });
      res.end();
    };

    if (yol === "/gizlilik") return yanit(res, 200, GIZLILIK_SAYFASI);
    // public: the install manifest and the icons (no office data in them)
    if (yol === "/kurulum.webmanifest") {
      res.writeHead(200, { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=3600" });
      return res.end(JSON.stringify(KURULUM_BILDIRIMI));
    }
    const simge = /^\/(simge-(?:180|192|512)\.png)$/.exec(yol)?.[1];
    if (simge) {
      const dosya = join(SIMGE, simge);
      if (!existsSync(dosya)) return yanit(res, 404, { kod: "adres_yok" });
      res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=86400" });
      return res.end(readFileSync(dosya));
    }
    // The page itself is given only to a signed-in member: a stranger gets the sign-in page and nothing of the program.
    if (yol === "/" || yol === "/index.html") {
      if (!kisi) return yanit(res, 200, GIRIS_SAYFASI("Devam etmek için ofis ekibindeki Google hesabınızla giriş yapın."));
      // signed in, but the office account has not approved yet: say so plainly instead of opening an empty program
      if (!(await ofis.oku())) {
        return yoneticiMi(kisi)
          ? yanit(res, 200, SAYFA_KABUGU("Son bir adım: ofis Google hesabının Drive'a ve takvime erişimini bir kez onaylayın. Bunu yalnız yönetici yapar.", DUGME("/aktarici/giris", "Ofis bağlantısını onayla")))
          : yanit(res, 200, SAYFA_KABUGU("Ofis bağlantısı henüz kurulmadı. Yöneticiniz onayladığında program açılacak.", DUGME("/", "Yeniden dene")));
      }
      if (!existsSync(sayfa)) return yanit(res, 503, "<p>Sayfa henüz derlenmedi (npm run build).</p>");
      // compressed once, tagged, and answered 304 when the browser's copy is current (5.13)
      const sy = sayfaYaniti(kurulumEkle(readFileSync(sayfa, "utf8")), req.headers);
      res.writeHead(sy.kod, sy.basliklar);
      return res.end(sy.govde ?? undefined);
    }
    if (yol === `${KOK}/durum`) {
      return yanit(res, 200, { aktarici: true, kurulu: Boolean(a.istemciId && a.istemciSirri), giris: Boolean(await ofis.oku()), baglanti: kisi ? (a.baglanti ?? null) : null, kisi, yonetici: kisi ? yoneticiMi(kisi) : false });
    }
    // R-30: the check a new version must pass before traffic moves to it: can it read the database? No sign-in, and the
    // answer is one true/false and nothing else. The result is kept for 30 s (5 s when it failed), so a crowd of callers costs two reads a minute.
    if (yol === `${KOK}/saglik`) {
      const an = simdi();
      if (!saglikOnbellek || an - saglikOnbellek.zaman > (saglikOnbellek.db ? 30_000 : 5_000)) {
        let db = false;
        try {
          await tabloDepo.ozet(a.dbOrtam ?? OFIS_ORTAMI);
          db = true;
        } catch {
          /* false */
        }
        saglikOnbellek = { zaman: an, db };
      }
      return yanit(res, saglikOnbellek.db ? 200 : 503, { db: saglikOnbellek.db });
    }
    if (!a.istemciId || !a.istemciSirri) return yanit(res, 503, "<p>Aktarıcı kurulmadı: istemci kimliği ve sırrı yok.</p>");
    // A member signs in: identity only (no access to their Drive, mail or calendar is asked).
    if (yol === `${KOK}/oturum/giris`) return googleaGit("kisi", "openid email", { prompt: "select_account" });
    if (yol === `${KOK}/klasorler`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      const is = klasorBagla({ depo: tabloDepo, iste: driveIste, ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti });
      if ((req.method ?? "GET") === "GET") {
        const s = await is.liste();
        if (!s.ok) return yanit(res, 200, SAYFA_KABUGU(KLASOR_NEDENI[s.kod] ?? `Okunamadı (${s.kod}).`, DUGME("/", "Programa dön")));
        return yanit(res, 200, SAYFA_KABUGU("Programın Drive klasörleri. Yeni klasörün bağlantısını yapıştırıp Bağla’ya basın. Drive’da hiçbir şey değişmez.", `${s.klasorler.map(KLASOR_SATIRI).join("")}${DUGME("/", "Programa dön")}`));
      }
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      const form = new URLSearchParams((await govdeOku(req)).toString("utf8"));
      const s = await is.bagla(kisi, form.get("rol") ?? "", form.get("klasor") ?? "");
      if (s.ok) koklerUnut(); // the next request reads the new folders
      olay("klasor_bagla", kisi, { sonuc: s.ok ? "tamam" : s.kod });
      return yanit(res, 200, SAYFA_KABUGU(s.ok ? `Bağlandı: ${KACIS(form.get("rol"))} → ${KACIS(s.ad)}` : (KLASOR_NEDENI[s.kod] ?? `Bağlanamadı (${s.kod}).`), DUGME(`${KOK}/klasorler`, "Klasörlere dön")));
    }
    // Signing out changes state, so it is a POST from the page itself (the Origin check above): a link, a prefetch or an image on
    // another site cannot sign anybody out. A GET only shows the button. The session is ended on the server too, not only in the browser.
    if (yol === `${KOK}/oturum/cikis`) {
      if ((req.method ?? "GET") === "GET") return yanit(res, 200, SAYFA_KABUGU("Çıkış yapmak istiyor musunuz?", `<form method="post" action="${KOK}/oturum/cikis"><button class="dugme" type="submit" style="width:100%;border:0;font:inherit;font-weight:600;cursor:pointer">Çıkış yap</button></form>`));
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let kalici = true;
      if (oturum?.s) {
        kapaliOturumlar.set(oturum.s, oturum.b);
        kalici = await iptalKaydet();
      }
      if (kisi) olay("cikis", kisi, {});
      // the page asks for JSON and tells the lawyer when the sign-out is not yet in the database (R-46); a plain form post is redirected as before
      if (/json/i.test(String(req.headers.accept ?? ""))) return yanit(res, 200, kalici ? { iptal: true } : { iptal: true, kalici: false }, { "set-cookie": cerez("", 0) });
      res.writeHead(303, { location: "/", "set-cookie": cerez("", 0) });
      return res.end();
    }
    // "Sign out everywhere" for oneself, and a yönetici ending somebody's sessions at once
    if (yol === `${KOK}/oturum/hepsini-kapat` || yol === `${KOK}/oturum/iptal`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let hedefKisi = kisi;
      if (yol.endsWith("/iptal")) {
        if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        let g = null;
        try {
          g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          /* refused below */
        }
        hedefKisi = typeof g?.eposta === "string" && /^[^\s@]+@[^\s@]+$/.test(g.eposta.trim()) && g.eposta.length <= 200 ? kucuk(g.eposta) : "";
        if (!hedefKisi) return yanit(res, 400, { kod: "eposta_gecersiz" });
      }
      // R-46: the other devices are only sure to be signed out when the database holds it; say so when it did not
      const kalici = await oturumlariIptalEt(hedefKisi);
      olay("oturum_iptal", kisi, { hedef: hedefKisi, kalici });
      return yanit(res, 200, kalici ? { iptal: true } : { iptal: true, kalici: false }, hedefKisi === kucuk(kisi) ? { "set-cookie": cerez("", 0) } : {});
    }
    // The office account approves once; only an owner named in the settings may start it.
    if (yol === `${KOK}/giris`) {
      if (!kisi || !yoneticiMi(kisi)) return yanit(res, 403, GIRIS_SAYFASI("Ofis bağlantısını yalnız yönetici yenileyebilir."));
      return googleaGit("ofis", [...KAPSAMLAR, ...OFIS_KAPSAMLARI_EK].join(" "), { access_type: "offline", prompt: "consent" });
    }
    if (yol === `${KOK}/geri`) {
      const kod = u.searchParams.get("code");
      // the state must be ours (signature), unexpired, unused and the one this browser started (its cookie)
      let tur = null;
      const [sGovde, sImza] = String(u.searchParams.get("state") ?? "").split(".");
      try {
        const beklenen = createHmac("sha256", a.oturumSirri).update(sGovde ?? "").digest();
        const gelen = Buffer.from(sImza ?? "", "base64url");
        if (gelen.length === beklenen.length && timingSafeEqual(gelen, beklenen)) {
          const o = JSON.parse(Buffer.from(sGovde, "base64url").toString("utf8"));
          const kayit = durumlar.get(o.r);
          if (kayit && kayit.bitis === o.b && o.b > simdiMs && kayit.tur === o.t && cerezOku(req.headers.cookie, "kcd_s") === o.r) {
            tur = kayit.tur;
            durumlar.delete(o.r);
          }
        }
      } catch {
        /* an unreadable state is no state */
      }
      if (!kod || !tur) return yanit(res, 400, GIRIS_SAYFASI("Google girişi tamamlanmadı. Yeniden deneyin."));
      const g = await jetonIste({ grant_type: "authorization_code", code: kod, redirect_uri: yonlendirme });
      // who Google says signed in (the id_token comes straight from Google's token endpoint over TLS; never accepted from a browser)
      let k = null;
      try {
        k = JSON.parse(Buffer.from(String(g?.id_token ?? "").split(".")[1] ?? "", "base64url").toString("utf8"));
      } catch {
        /* no identity → refused below */
      }
      const eposta = k && k.aud === a.istemciId && k.email_verified === true ? kucuk(k.email) : "";
      if (tur === "kisi") {
        if (!eposta || !(await izinliMi(eposta))) {
          olay("giris_red", eposta || null, {});
          return yanit(res, 403, GIRIS_SAYFASI("Bu Google hesabı ofis ekibinde kayıtlı değil. Yöneticinizden EKİP listesine eklemesini isteyin."));
        }
        olay("giris", eposta, {});
        res.writeHead(302, { location: "/", "set-cookie": [cerez(oturumImzala(a.oturumSirri, eposta, simdiMs + OTURUM_MUTLAK_MS, { i: simdiMs, g: simdiMs + OTURUM_BOSTA_MS, s: randomBytes(12).toString("base64url") }), OTURUM_MUTLAK_MS / 1000), durumCerezi("", 0)] });
        return res.end();
      }
      if (!kisi || !yoneticiMi(kisi)) return yanit(res, 403, GIRIS_SAYFASI("Ofis bağlantısını yalnız yönetici yenileyebilir."));
      if (!g?.refresh_token) return yanit(res, 400, "<p>Google kalıcı izin vermedi. Yeniden deneyin.</p>");
      // audit R-11: the approval is for the office's own Google account; a personal account must not become "the office"
      if (a.ofisHesabi) {
        if (eposta !== kucuk(a.ofisHesabi)) {
          olay("ofis_onay_red", kisi, { gelen: eposta || null });
          return yanit(res, 403, GIRIS_SAYFASI("Bu onay, büronun Google hesabıyla verilmedi. Büro hesabıyla yeniden onaylayın."));
        }
      } else olay("ofis_hesabi_tanimsiz", kisi, { onaylanan: eposta || null });
      await ofis.yaz(g.refresh_token);
      erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
      res.writeHead(302, { location: "/" });
      return res.end();
    }

    {
      const r = await oranIstegi({ req, res, u, yol, kisi });
      if (r !== false) return r;
    }

    {
      const r = await modelIstegi({ req, res, u, yol, kisi });
      if (r !== false) return r;
    }

    {
      const r = await ictihatIstegi({ req, res, u, yol, kisi, a });
      if (r !== false) return r;
    }

    // ---- Büro ekle: a yönetici binds a büro's calendars and folders, each only after Google confirms the office reaches it ----
    if (yol === `${KOK}/buro`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      if (!a.baglanti) return yanit(res, 503, { kod: "baglanti_yok" });
      let govde;
      try {
        govde = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
      } catch {
        return yanit(res, 400, { kod: "istek_bozuk" });
      }
      const takvimIste = async (adres) => {
        const t = await erisimAl();
        if (!t) throw { kod: "giris_yok" };
        try {
          return await getir(adres, { signal: AbortSignal.timeout(30_000), headers: { authorization: `Bearer ${t}` } });
        } catch {
          throw { kod: "baglanti_yok" };
        }
      };
      const is = buroKur({ depo: tabloDepo, iste: driveIste, takvimIste, ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti });
      const yazar = govde?.is === "kaydet" || govde?.is === "anahtar";
      if (yazar) {
        const red = await bakimRedi(res);
        if (red !== null) return red;
      }
      const s = govde?.is === "takvim-dene" ? await is.takvimDene(govde.takvim)
        : govde?.is === "klasor-dene" ? await is.klasorDene(govde.adres, govde.tur, govde.kod)
        : govde?.is === "kaydet" ? await is.kaydet(kisi, govde)
        : govde?.is === "anahtar" ? await is.anahtar(kisi, govde)
        : { ok: false, kod: "istek_bozuk" };
      if (yazar) {
        // whatever came of it: the next request reads the folders and calendars again
        koklerUnut();
        takvimleriUnut();
        olay("buro_kur", kisi, { is: govde.is, sonuc: s.ok ? "tamam" : s.kod });
      }
      return yanit(res, s.ok ? 200 : 409, s);
    }

    // ---- Calendar: only the calendars the office bound in TAKVİMLER; a write only where YAZMA says VAR ----
    // The tab store: the office records, in the database. Any signed-in member reads and writes; the connection file's
    // control tabs are guarded below. A removal is refused inside the store.
    if (yol.startsWith(`${KOK}/db/tablo/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      let govde = {};
      if (yontem === "POST") {
        try {
          govde = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          return yanit(res, 400, { kod: "istek_bozuk" });
        }
      }
      const alt = yol.slice(`${KOK}/db/tablo/`.length);
      const istenen = yontem === "GET" ? u.searchParams.get("ortam") : govde?.ortam;
      // the relay serves the folder it is set up for and no other: a page left open across a move can not write the old one
      if (a.dbOrtam && istenen && istenen !== a.dbOrtam) return yanit(res, 409, { kod: "sayfa_eski" });
      // audit R-01: the connection file's control tabs are not for a member to write
      let takvimYazimi = null; // the ranges of an allowed calendar switch, for the log and the list
      const baglantiDenetle = async ({ tur, ortam, dosya, yazimlar, istekler, yonetici }) => {
        if (!a.baglanti || dosya !== a.baglanti) return { ok: true };
        if (tur === "duzenle") {
          const b = await tabloDepo.bilgi(ortam, dosya);
          return baglantiDuzenlemesiDenetle({ istekler, yonetici, sekmeler: b?.ok ? b.bilgi.sekmeler : null });
        }
        const karar = await baglantiYazimlariDenetle({
          yazimlar,
          yonetici,
          kisi,
          oku: async (aralik) => {
            const r = await tabloDepo.okuCok(ortam, dosya, [aralik]);
            if (!r?.ok) throw new Error("okunamadi");
            return r.degerler?.[0] ?? [];
          },
        });
        if (karar.takvim && !karar.ok) olay("takvim_baglama", kisi, { sonuc: "red" });
        if (karar.takvim && karar.ok) takvimYazimi = yazimlar.map((y) => y.aralik).join(" ");
        return karar;
      };
      if (YEDEK_ISLERI.has(alt)) return yedekIstegi(res, { alt, yontem, kisi, govde });
      // record numbers come only from the connection file this relay is set up for: the page cannot point the counter elsewhere
      if (alt === "numara" && (!a.baglanti || govde?.dosya !== a.baglanti)) return yanit(res, 400, { kod: "numara_istegi_gecersiz" });
      const s = await tabloIstegi(tabloDepo, { alt, yontem, kisi, yonetici: yoneticiMi(kisi), sorgu: u.searchParams, govde, baglantiDenetle, baglanti: a.baglanti ?? null, yazimDonustur: a.baglanti ? (g) => fotoDonustur({ ...g, baglanti: a.baglanti }) : null });
      if (alt === "masraf-defteri-ac") olay("masraf_defteri_ac", kisi, { yil: Number.isInteger(govde?.yil) ? govde.yil : null, sonuc: s.durum === 200 ? (s.govde?.acildi ? "acildi" : "zaten_var") : (s.govde?.kod ?? s.durum) });
      if (takvimYazimi) {
        // whatever came of it: the next calendar request reads the list again instead of waiting out the five minutes
        takvimleriUnut();
        olay("takvim_baglama", kisi, { sonuc: s.durum === 200 ? "tamam" : (s.govde?.kod ?? s.durum), hucreler: takvimYazimi });
      }
      if (alt === "ofis" && s.durum === 200 && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""))) {
        res.writeHead(200, { "content-type": "application/json; charset=utf-8", "content-encoding": "gzip", "cache-control": "no-store" });
        return void res.end(gzipSync(JSON.stringify(s.govde)));
      }
      return yanit(res, s.durum, s.govde);
    }

    {
      const r = await fotoIstegi({ req, res, yol, kisi, a });
      if (r !== false) return r;
    }

    {
      const r = await taslakIstegi({ req, res, yol, kisi, a });
      if (r !== false) return r;
    }

    {
      const r = await belgeIstegi({ req, res, u, yol, kisi, a });
      if (r !== false) return r;
    }

    return yanit(res, 404, { kod: "adres_yok" });
  }

  const sunucu = createServer((req, res) => {
    // audit R-08: the security headers are on before anything is decided, so every answer carries them (an error, a redirect,
    // a download, a stream); a route may still write its own `cache-control` or, for the page, its own policy
    for (const [ad, deger] of Object.entries(GUVENLIK_BASLIKLARI)) res.setHeader(ad, deger);
    isle(req, res).catch((e) => {
      if (res.headersSent) res.end();
      else if (e?.kod === "anahtar_kasasi") yanit(res, 503, { kod: "anahtar_kasasi" });
      else yanit(res, 502, { kod: "baglanti_yok" });
    });
  });
  return { sunucu, kendi, yonlendirme };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!adresDenetle(process.env.KCD_ADRES).ok) {
    console.error("KCD_ADRES https:// ile başlamalı (oturum çerezi yalnız https'te güvenlidir). Hizmet açılmadı.");
    process.exit(1);
  }
  const { sunucu, kendi, yonlendirme } = aktariciKur();
  // on a host (an address is given) every interface is listened on; on a developer's computer only this machine
  sunucu.listen(PORT, process.env.KCD_ADRES ? "0.0.0.0" : "localhost", () => {
    console.log(`KCD aktarıcı: ${kendi}\nGoogle girişi: ${kendi}${KOK}/giris\nYönlendirme adresi (Google'a kayıtlı olmalı): ${yonlendirme}`);
  });
}

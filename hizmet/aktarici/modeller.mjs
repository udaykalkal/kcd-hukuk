// KCD aktarıcı: the model keys and the model itself, for signed-in members. Keys are listed (never in full), added, replaced and
// removed; a key's models are listed; one question goes with one chosen key to the provider (a plain answer or a stream).
// Per-person limits (`kota`) and the usage counts (a count, never a word of the text) live here. Moved out of aktarici.mjs
// unchanged (17-S-01).
import { acikNumara } from "./numaraDenetimi.mjs";
import { tabanDogrula } from "./koruma.mjs";
import { ANAHTAR_AZAMI } from "./kasa.mjs";
import { olay } from "./oturum.mjs";
import { EFORLAR, MODELLER, SAGLAYICILAR, SAGLAYICI_YANITSIZ, VARSAYILAN_EFOR, modelListesi, saglayiciTani, tabanGecerli, tabani, uyumluAkis, uyumluCagir } from "./modelAdaptor.mjs";
import { modelProfili } from "./modelProfili.mjs";

const KOK = "/aktarici";

/** What the model routes need from the relay: the way out, the model caller, the name resolver, the limits, the key vault and the answer helpers. */
export function modelKur({ getir, model, cozucu, kota, anahtarlar, yanit, govdeOku, yoneticiMi }) {
  /** One question with one stored key: Anthropic through its SDK, every other provider through the common shape. */
  /** A record saved before providers existed has no provider: it is told from the key itself. */
  const tam = (kayit) => (kayit.saglayici ? kayit : { ...kayit, saglayici: saglayiciTani(kayit.anahtar) ?? "anthropic" });
  /** The person's own choice of model and effort comes with each question; the record's model is only the fallback. */
  const sorKayitla = (ham, istem, istenenModel, efor, akis = null) => {
    const kayit = tam(ham);
    const secilen = typeof istenenModel === "string" && istenenModel.trim() ? istenenModel.trim().slice(0, 200) : kayit.model;
    if (kayit.saglayici === "anthropic" && secilen && !MODELLER.includes(secilen)) throw { kod: "model_yok" };
    const profil = modelProfili(kayit.saglayici,secilen || MODELLER[0],istem);
    if (kayit.saglayici === "anthropic") return model({ ...(profil.ciktiToken ? {profil} : {}), anahtar: kayit.anahtar, model: MODELLER.includes(secilen) ? secilen : MODELLER[0], istem, efor: EFORLAR.includes(efor) ? efor : VARSAYILAN_EFOR, ...(akis ?? {}) });
    if (!secilen) return Promise.reject({ kod: "model_sec" });
    return (async () => {
      // audit R-12: an address an owner typed is checked again before EVERY call (a name can be moved into the private network later)
      if (kayit.saglayici === "diger" && !(await tabanDogrula(tabani(kayit), cozucu)).ok) throw { kod: "ulasilamadi" };
      return akis ? uyumluAkis({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir, ...akis }) : uyumluCagir({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir });
    })();
  };
  /** The model names of a key; an address that no longer resolves to a public one lists nothing. */
  const modelListesiGuvenli = async (t) => (t.saglayici === "diger" && !(await tabanDogrula(tabani(t), cozucu)).ok ? [] : modelListesi(t, getir));
  const kullanim = new Map(); // "gün|e-posta" → { cagri, girdi, cikti }: counts only, never a word of the text
  /** One call: answers the key and model routes, or `false` when the path is not theirs. */
  async function modelIstegi({ req, res, u, yol, kisi }) {
    // ---- model keys and the model itself: signed-in members only ----
    if (yol === `${KOK}/anahtar` || yol === `${KOK}/anahtar/modeller` || yol === `${KOK}/anahtar/dene` || yol === `${KOK}/model` || yol === `${KOK}/kullanim`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      const govdeJson = async () => {
        try {
          return JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          return null;
        }
      };
      if (yol === `${KOK}/kullanim`) {
        if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        return yanit(res, 200, { kullanim: [...kullanim].map(([k, v]) => ({ gun: k.split("|")[0], kisi: k.split("|")[1], ...v })) });
      }
      const hataDurumu = (kod) => (kod === "anahtar_red" ? 401 : kod === "limit" ? 429 : kod === "model_reddetti" || kod === "model_yok" || kod === "model_sec" ? 422 : kod === "zaman_asimi" ? 504 : 502);
      const kapsam = u.searchParams.get("kapsam") === "ofis" ? "ofis" : "kendi";
      const kim = kapsam === "ofis" ? "ofis" : kisi;
      if (yol === `${KOK}/anahtar`) {
        if (yontem === "GET") {
          // an unreadable store is said, not refused: the screens also learn from this answer who is a yönetici
          const okunamadi = await anahtarlar.denetle().then(() => false, () => true);
          return yanit(res, 200, { ...(okunamadi ? { kasaOkunamadi: true } : {}), kendi: await anahtarlar.ozet(kisi), ofis: await anahtarlar.ozet("ofis"), kendiListe: await anahtarlar.ozetler(kisi), ofisListe: await anahtarlar.ozetler("ofis"), azami: ANAHTAR_AZAMI, yonetici: yoneticiMi(kisi), eforlar: EFORLAR, saglayicilar: Object.entries(SAGLAYICILAR).map(([id, v]) => ({ id, ad: v.ad })) });
        }
        if (kapsam === "ofis" && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        const kimlik = (x) => (typeof x === "string" && /^[A-Za-z0-9]{1,16}$/.test(x) ? x : undefined);
        if (yontem === "DELETE" || yontem === "PUT") olay("anahtar_degisti", kisi, { kapsam, islem: yontem === "DELETE" ? "sil" : "koy" });
        if (yontem === "DELETE") {
          // ?id= removes that one key; without it, every key of this owner
          const id = u.searchParams.get("id");
          if (id !== null && !kimlik(id)) return yanit(res, 400, { kod: "anahtar_yok" });
          const silindi = await anahtarlar.sil(kim, id ?? undefined);
          return id !== null && !silindi ? yanit(res, 404, { kod: "anahtar_yok" }) : yanit(res, 200, { silindi: true, liste: await anahtarlar.ozetler(kim) });
        }
        if (yontem !== "PUT") return yanit(res, 405, { kod: "yontem_yok" });
        const g = await govdeJson();
        // only the model changes: the key stays where it is
        if (g && g.anahtar === undefined && typeof g.model === "string") {
          const m = g.model.trim();
          if (!m || m.length > 200) return yanit(res, 400, { kod: "model_yok" });
          return (await anahtarlar.modelSec(kim, m, kimlik(g.id))) ? yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) }) : yanit(res, 409, { kod: "anahtar_yok" });
        }
        const a2 = typeof g?.anahtar === "string" ? g.anahtar.trim() : "";
        if (a2.length < 20 || a2.length > 400 || /\s/.test(a2)) return yanit(res, 400, { kod: "anahtar_bicimi" });
        const saglayici = typeof g.saglayici === "string" && g.saglayici in SAGLAYICILAR ? g.saglayici : saglayiciTani(a2);
        if (!saglayici) return yanit(res, 400, { kod: "saglayici_sec" });
        const kayit = { saglayici, anahtar: a2, ad: typeof g.ad === "string" ? g.ad.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40) : "", model: typeof g.model === "string" ? g.model.trim().slice(0, 200) : (SAGLAYICILAR[saglayici].model ?? ""), tarih: new Date().toISOString().slice(0, 10) };
        if (saglayici === "diger") {
          // another address means the relay calls a place nobody vetted: owners only, and never a private one
          if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          if (typeof g.taban !== "string" || !tabanGecerli(g.taban.trim()) || !(await tabanDogrula(g.taban.trim(), cozucu)).ok) return yanit(res, 400, { kod: "adres_gecersiz" });
          kayit.taban = g.taban.trim();
        }
        // "ekle": beside the keys already there; without it the old behaviour, this key replaces what the owner had
        if (g.ekle === true) {
          const e = await anahtarlar.ekle(kim, kayit);
          if (e.kod) return yanit(res, 409, { kod: e.kod });
          return yanit(res, 200, { kaydedildi: true, id: e.id, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) });
        }
        await anahtarlar.koy(kim, kayit);
        return yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) });
      }
      /**
       * The key a request names: "kendi:<id>" is one of this person's own, "ofis:<id>" one of the office's. Nobody can
       * name another person's key. No name = the person's first key, else the office's first.
       */
      const anahtarBul = async (ref) => {
        const m = typeof ref === "string" ? /^(kendi|ofis):([A-Za-z0-9]{1,16})$/.exec(ref) : null;
        if (ref !== undefined && ref !== null && ref !== "" && !m) return null;
        if (m) return anahtarlar.al(m[1] === "ofis" ? "ofis" : kisi, m[2]);
        return (await anahtarlar.al(kisi)) ?? (await anahtarlar.al("ofis"));
      };
      if (yol === `${KOK}/anahtar/modeller` || yol === `${KOK}/anahtar/dene`) {
        const d = yontem === "POST" ? ((await govdeJson()) ?? {}) : {};
        const ham = await anahtarBul(yontem === "POST" ? d.anahtar : u.searchParams.get("anahtar") ?? undefined);
        if (!ham) return yanit(res, 409, { kod: "anahtar_yok" });
        const kayit = tam(ham);
        try {
          if (yol.endsWith("/modeller")) {
            // every key this person may use, each with its own model list; a list that cannot be fetched is empty, not an error
            const grup = async (kapsam, k) => {
              const t = tam(k);
              let modeller = [];
              try { modeller = await modelListesiGuvenli(t); } catch { /* shown as a key without models */ }
              return { anahtar: `${kapsam}:${k.id}`, kapsam, ad: k.ad || SAGLAYICILAR[t.saglayici]?.ad || t.saglayici, saglayici: t.saglayici, son4: String(k.anahtar).slice(-4), varsayilan: t.model || SAGLAYICILAR[t.saglayici]?.model || "", modeller };
            };
            // every list is asked at the same moment, so the whole answer waits at most one limit (16-S-04)
            const [kendiG, ofisG, anaModeller] = await Promise.all([
              (async () => Promise.all((await anahtarlar.ozetler(kisi)).map(async (o) => grup("kendi", await anahtarlar.al(kisi, o.id)))))(),
              (async () => Promise.all((await anahtarlar.ozetler("ofis")).map(async (o) => grup("ofis", await anahtarlar.al("ofis", o.id)))))(),
              modelListesiGuvenli(kayit),
            ]);
            const hepsiK = [...kendiG, ...ofisG];
            return yanit(res, 200, { saglayici: kayit.saglayici, varsayilan: kayit.model || SAGLAYICILAR[kayit.saglayici]?.model || "", eforlar: EFORLAR, modeller: anaModeller, gruplar: hepsiK });
          }
          if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          // a key test is a model call too: it counts against the same limits
          const izin = kota.modelIzni({ kisi, istemBayt: 40 });
          if (!izin.ok) return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
          try {
            const y = await sorKayitla(kayit, "Yalnız şu kelimeyi yaz: tamam", d.model, kota.eforSinirla(d.efor, yoneticiMi(kisi)));
            return yanit(res, 200, { calisiyor: true, model: y.model });
          } finally {
            izin.birak();
          }
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          return yanit(res, hataDurumu(kod), { kod });
        }
      }
      if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      const g = await govdeJson();
      if (!g || typeof g.istem !== "string" || !g.istem.trim()) return yanit(res, 400, { kod: "istem_yok" });
      const acik = acikNumara(g.istem);
      if (acik) {
        olay("numara_red", kisi, { kod: acik });
        return yanit(res, 400, { kod: "gizlenmemis_numara" });
      }
      const kayit = await anahtarBul(g.anahtar);
      if (!kayit) return yanit(res, 409, { kod: "anahtar_yok" });
      // audit R-05: per-person limits (calls a minute and a day, size of the question, at the same time) and the effort a member may use
      const izin = kota.modelIzni({ kisi, istemBayt: Buffer.byteLength(g.istem) });
      if (!izin.ok) {
        olay("kota_red", kisi, { kod: izin.kod });
        return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
      }
      g.efor = kota.eforSinirla(g.efor, yoneticiMi(kisi), g.is);
      const say = (y) => {
        const k = `${new Date().toISOString().slice(0, 10)}|${kisi}`;
        const o = kullanim.get(k) ?? { cagri: 0, girdi: 0, cikti: 0 };
        kullanim.set(k, { cagri: o.cagri + 1, girdi: o.girdi + (y.kullanim?.girdi ?? 0), cikti: o.cikti + (y.kullanim?.cikti ?? 0) });
      };
      if (g.akis === true) {
        // one JSON object per line: {"p": piece} as the answer is written, {"c":1} while it is silent, then
        // {"bitti":true,"model":…} or {"kod":…}. The status is 200 from the first byte; the last line says how it ended.
        res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no", "x-content-type-options": "nosniff" });
        const satir = (o) => { if (!res.writableEnded) res.write(`${JSON.stringify(o)}\n`); };
        const kes = new AbortController();
        res.on("close", () => { if (!res.writableEnded) kes.abort(); });
        let yazildi = false;
        const nabiz = setInterval(() => satir({ c: 1 }), 10_000);
        satir({ c: 1 });
        try {
          let sonDusun = 0;
          const dusun = () => { if (Date.now() - sonDusun > 2000) { sonDusun = Date.now(); satir({ d: 1 }); } };
          const y = await sorKayitla(kayit, g.istem, g.model, g.efor, { yaz: (p) => { yazildi = true; satir({ p }); }, dusun, sinyal: kes.signal });
          say(y);
          satir({ bitti: true, model: y.model });
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          if (!yazildi && SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
          satir({ kod });
        } finally {
          clearInterval(nabiz);
          izin.birak();
          res.end();
        }
        return;
      }
      try {
        const y = await sorKayitla(kayit, g.istem, g.model, g.efor);
        say(y);
        return yanit(res, 200, { text: y.text, model: y.model });
      } catch (e) {
        const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
        if (SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
        return yanit(res, hataDurumu(kod), { kod });
      } finally {
        izin.birak();
      }
    }

    return false;
  }
  return { modelIstegi };
}

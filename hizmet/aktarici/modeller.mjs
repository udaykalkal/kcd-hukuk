// KCD aktarıcı: the model keys and the model itself, for signed-in members. Keys are listed (never in full), added, replaced and
// removed; a key's models are listed; one question goes with one chosen key to the provider (a plain answer or a stream).
// Per-person limits (`kota`) and the usage counts (a count, never a word of the text) live here. Moved out of aktarici.mjs
// unchanged (17-S-01).
import { acikNumara } from "./numaraDenetimi.mjs";
import { tabanDogrula } from "./koruma.mjs";
import { ANAHTAR_AZAMI } from "./kasa.mjs";
import { olay } from "./oturum.mjs";
import { saglayiciBul, tabanTemizle } from "./saglayiciBul.mjs";
import { sabitAdresliGetir } from "./sabitGetir.mjs";
import { ANTHROPIC_MODEL_ADI, anthropicBicimi, guvenliAyrinti, EFORLAR, MODELLER, SAGLAYICILAR, SAGLAYICI_YANITSIZ, VARSAYILAN_EFOR, modelListesi, saglayiciTani, tabanGecerli, tabani, ucretsizDene, uyumluAkis, uyumluCagir } from "./modelAdaptor.mjs";
import { modelProfili } from "./modelProfili.mjs";
import { denemeler, rolleriCoz } from "./roller.mjs";
import { rolCalistir } from "./rolCalistir.mjs";
import { saglikKur } from "./anahtarSaglik.mjs";
import { ARAMA_ADI, ARAMA_RED_SURESI_MS, ARAMA_SIRASI, TAVILY_ADI, WEB_YOK, aramaBlogu, aramaDeneme, aramaIstemi, aramaSahibi, aramaSaglayicisi, soruAyikla, tavilyAnahtariMi, webIzni } from "./webAra.mjs";
import { googleAra, openaiAra, tavilyAra, uyumluAra, zaiAra } from "./webAraCagri.mjs";

const KOK = "/aktarici";

/** What the model routes need from the relay: the way out, the model caller, the name resolver, the limits, the key vault and the answer helpers. */
export function modelKur({ getir, model, cozucu, kota, anahtarlar, yanit, govdeOku, yoneticiMi, rolAyari = async () => null, simdi = () => Date.now() }) {
  // R-45: calls to an address an owner typed connect to the address that was checked (see sabitGetir.mjs); with the real `fetch` only
  const digerGetir = getir === globalThis.fetch ? sabitAdresliGetir({ cozucu }) : getir;
  const getirOf = (saglayici) => (saglayici === "diger" ? digerGetir : getir);
  /** One question with one stored key: Anthropic through its SDK, every other provider through the common shape. */
  /** A record saved before providers existed has no provider: it is told from the key itself. */
  const tam = (kayit) => (kayit.saglayici ? kayit : { ...kayit, saglayici: saglayiciTani(kayit.anahtar) ?? "anthropic" });
  /** The person's own choice of model and effort comes with each question; the record's model is only the fallback. */
  const sorKayitla0 = (ham, istem, istenenModel, efor, akis = null, kisa = false, arama = null) => {
    const kayit = tam(ham);
    const secilen = typeof istenenModel === "string" && istenenModel.trim() ? istenenModel.trim().slice(0, 200) : kayit.model;
    // a name of the shape of Anthropic's own (the provider lists its models, 19-S-03); anything else is no Claude model
    if (kayit.saglayici === "anthropic" && secilen && !MODELLER.includes(secilen) && !ANTHROPIC_MODEL_ADI.test(secilen)) throw { kod: "model_yok" };
    // a provider that takes no effort field (Z.AI) is never sent one; an office policy for the exact model still wins
    const profil = { ...(SAGLAYICILAR[kayit.saglayici]?.eforYok ? { eforDestegi: false } : {}), ...modelProfili(kayit.saglayici,secilen || MODELLER[0],istem), ...(kisa ? { ciktiToken: 5, eforDestegi: false } : {}) };
    // another address found to speak the Anthropic style: the Anthropic interface at that root, no effort field, the address checked before EVERY call
    if (kayit.saglayici === "diger" && anthropicBicimi(kayit)) {
      if (!secilen) return Promise.reject({ kod: "model_sec" });
      return (async () => {
        if (!(await tabanDogrula(tabani(kayit), cozucu)).ok) throw { kod: "ulasilamadi" };
        return model({ getir: digerGetir, profil, taban: tabani(kayit), eforYok: true, tekDeneme: kisa, ...(arama === "anthropicBicim" ? { web: true } : {}), anahtar: kayit.anahtar, model: secilen, istem, efor: EFORLAR.includes(efor) ? efor : VARSAYILAN_EFOR, ...(akis ?? {}) });
      })();
    }
    if (kayit.saglayici === "anthropic") return model({ ...(profil.ciktiToken ? {profil} : {}), ...(arama === "anthropic" ? { web: true } : {}), anahtar: kayit.anahtar, model: secilen || MODELLER[0], istem, efor: EFORLAR.includes(efor) ? efor : VARSAYILAN_EFOR, ...(akis ?? {}) });
    if (!secilen) return Promise.reject({ kod: "model_sec" });
    return (async () => {
      // audit R-12: an address an owner typed is checked again before EVERY call (a name can be moved into the private network later)
      if (kayit.saglayici === "diger" && !(await tabanDogrula(tabani(kayit), cozucu)).ok) throw { kod: "ulasilamadi" };
      // web search (2.22.1): the provider's own search tool on this same key; only the providers `aramaSaglayicisi` knows
      if (arama === "openai") return openaiAra({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir: getirOf(kayit.saglayici), yaz: akis?.yaz, sinyal: akis?.sinyal });
      if (arama === "google") return googleAra({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, getir: getirOf(kayit.saglayici), yaz: akis?.yaz, sinyal: akis?.sinyal });
      if (arama === "zai") return zaiAra({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, getir: getirOf(kayit.saglayici), yaz: akis?.yaz, sinyal: akis?.sinyal });
      if (arama === "uyumlu") return uyumluAra({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, getir: getirOf(kayit.saglayici), yaz: akis?.yaz, sinyal: akis?.sinyal });
      return akis ? uyumluAkis({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir: getirOf(kayit.saglayici), ...akis }) : uyumluCagir({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir: getirOf(kayit.saglayici) });
    })();
  };
  /** Providers that refused the search tool offered on trust, by key, until this time (ms): remembered in memory for a day, never written anywhere. */
  const aramaRed = new Map();
  const aramaReddedilmis = (anahtar) => (aramaRed.get(anahtar) ?? 0) > simdi();
  /** Every other key this person may use that can search, in the order Claude, OpenAI, Gemini, Z.AI (the person's own before the office's within a kind). */
  const aramaAdaylari = async (kisi, secilenAnahtar) => {
    const liste = [...(await anahtarlar.tamListe(kisi).catch(() => [])), ...(await anahtarlar.tamListe("ofis").catch(() => []))].map(tam);
    const bak = (k) => ARAMA_SIRASI.indexOf(aramaSaglayicisi(k));
    return liste.filter((k) => aramaSaglayicisi(k) !== null && k.anahtar !== secilenAnahtar).sort((a, b) => bak(a) - bak(b));
  };
  /** One search on another key: asks that key's own search to look up the question (not to answer it); its text and pages come back. */
  const aramaKos = (k, istem) => {
    const tur = aramaSaglayicisi(k);
    const ortak = { istem: aramaIstemi(istem), profil: { ciktiToken: 4000 }, getir: getirOf(k.saglayici), efor: "low" };
    if (tur === "anthropic") return model({ anahtar: k.anahtar, model: k.model && ANTHROPIC_MODEL_ADI.test(k.model) ? k.model : MODELLER[2], istem: ortak.istem, profil: ortak.profil, efor: "low", web: true });
    if (tur === "openai") return openaiAra({ ...ortak, taban: tabani(k), anahtar: k.anahtar, model: k.model || "gpt-5-mini" });
    if (tur === "google") return googleAra({ ...ortak, taban: tabani(k), anahtar: k.anahtar, model: k.model || "gemini-2.5-flash" });
    return zaiAra({ ...ortak, taban: tabani(k), anahtar: k.anahtar, model: k.model || SAGLAYICILAR.zai.modeller[2] });
  };
  /** The search-only key this person's questions go to: their own, else the office's. */
  const aramaAnahtari = async (kisi) => (await anahtarlar.al(aramaSahibi(kisi)).catch(() => null)) ?? (await anahtarlar.al(aramaSahibi("ofis")).catch(() => null));
  /** One search of a question on the search-only key: what was found, or why nothing was. */
  const sozleAra = async (anahtar, istem, sinyal) => {
    const soru = soruAyikla(istem);
    if (!soru) return { bulgu: null, neden: "soz_yok" };
    try {
      const b = await tavilyAra({ anahtar, soru, getir, sinyal });
      return b.web.kaynaklar.length ? { bulgu: b } : { bulgu: null, neden: "bos" };
    } catch (e) {
      if (e?.kod === "durduruldu") throw e;
      return { bulgu: null, neden: e?.kod === "anahtar_red" || e?.kod === "limit" ? e.kod : "ulasilamadi" };
    }
  };
  /**
   * A question searched on the search-only key (2.22.3, owner: "web search goes only there"): its question block is searched and the chosen
   * model answers from what was found. No other key and no provider tool searches; a search that fails is said and the answer comes without it.
   * One search per request: a role that hands over to its next model uses what was already found.
   */
  const aramaAnahtariyla = async (web, ara, ham, istem, istenenModel, efor, akis, kisa) => {
    akis?.dusun?.();
    web.sonuc ??= await sozleAra(ara.anahtar, istem, akis?.sinyal);
    const { bulgu, neden } = web.sonuc;
    const y = await sorKayitla0(ham, bulgu ? `${istem}${aramaBlogu(TAVILY_ADI, bulgu.text, bulgu.web.kaynaklar)}` : istem, istenenModel, efor, akis, kisa, null);
    return { ...y, web: bulgu ? { arandi: true, anahtarAdi: TAVILY_ADI, kaynaklar: bulgu.web.kaynaklar } : { ...WEB_YOK, neden } };
  };
  /**
   * One question; with `web` (a plain question of a free conversation, decided by `webIzni`) the provider's own search tool goes with it:
   * the confirmed tools (Anthropic, OpenAI, Gemini, Z.AI), or the tool of the API shape the program speaks to any other provider, offered on
   * trust. A provider that refuses it is remembered for a day and the program searches first with another key that can (Claude, OpenAI,
   * Gemini, Z.AI), then answers with the chosen key from those results; with no such key the answer comes without a search and says so.
   */
  const sorKayitla = async (ham, istem, istenenModel, efor, akis = null, kisa = false, web = false) => {
    if (!web) return sorKayitla0(ham, istem, istenenModel, efor, akis, kisa, null);
    const ara = await aramaAnahtari(web.kisi);
    if (ara) return aramaAnahtariyla(web, ara, ham, istem, istenenModel, efor, akis, kisa);
    const k = tam(ham);
    // the answer a provider gave to the tool it took on trust but never used (2.22.2: Command Code accepts `web_search` and answers from memory)
    let ilk = null;
    if (!aramaReddedilmis(k.anahtar)) {
      try {
        const deneme = aramaDeneme(k);
        const guvenilmez = deneme === "uyumlu" || deneme === "anthropicBicim";
        // such an answer is held back until it is known to have cited something, so a second answer never streams after it
        const y = await sorKayitla0(ham, istem, istenenModel, efor, guvenilmez && akis ? { ...akis, yaz: undefined } : akis, kisa, deneme);
        // a provider whose search is not confirmed that cites nothing did not search: the same as refusing the tool, for this question
        if (!guvenilmez) return y;
        if (y.web?.arandi === true) { akis?.yaz?.(y.text); return y; }
        ilk = y;
      } catch (e) {
        if (e?.kod !== "arama_araci_yok") throw e;
        aramaRed.set(k.anahtar, simdi() + ARAMA_RED_SURESI_MS);
      }
    }
    // another key searches with the question only (2.22.3): the history, the rules and the file block stay with the chosen key. A text
    // without the page's blocks is itself the question
    const soz = soruAyikla(istem) || (istem.includes("\n\nSORU\n") ? "" : istem);
    for (const a of soz ? await aramaAdaylari(web.kisi, k.anahtar) : []) {
      let bulgu;
      try {
        akis?.dusun?.();
        bulgu = await aramaKos(a, soz);
      } catch {
        continue; // this key could not search just now: the next one
      }
      const ad = ARAMA_ADI[aramaSaglayicisi(a)];
      const y = await sorKayitla0(ham, `${istem}${aramaBlogu(ad, bulgu.text, bulgu.web?.kaynaklar ?? [])}`, istenenModel, efor, akis, kisa, null);
      return { ...y, web: { arandi: true, anahtarAdi: ad, kaynaklar: bulgu.web?.kaynaklar ?? [] } };
    }
    if (ilk) akis?.yaz?.(ilk.text);
    return { ...(ilk ?? (await sorKayitla0(ham, istem, istenenModel, efor, akis, kisa, null))), web: WEB_YOK };
  };
  /** The model names of a key; an address that no longer resolves to a public one lists nothing. */
  const modelListesiGuvenli = async (t) => (t.saglayici === "diger" && !(await tabanDogrula(tabani(t), cozucu)).ok ? [] : modelListesi(t, getirOf(t.saglayici)));
  /** The try of a key (19-S-03): ONLY the provider's free list call; never a question to a model. An address someone typed is checked first. */
  const anahtariDene = async (ham) => {
    const k = tam(ham);
    if (k.saglayici === "diger" && !(await tabanDogrula(tabani(k), cozucu)).ok) throw { kod: "ulasilamadi" };
    await ucretsizDene(k, getirOf(k.saglayici));
  };
  const saglik = saglikKur({ dene: anahtariDene, simdi });
  const yarisla = async (is, ms) => {
    let t;
    try {
      return await Promise.race([is, new Promise((r) => { t = setTimeout(r, ms); })]);
    } finally {
      clearTimeout(t);
    }
  };
  /** The key list of an owner with each office key's verdict (never the key). */
  const listele = async (kim) => (await anahtarlar.ozetler(kim)).map((o) => (kim === "ofis" ? { ...o, saglik: saglik.oku("ofis", o.id) } : o));
  /** The office's roles (C-rol), read from the office's own settings each time (the table store holds them in memory). */
  const rolleriYukle = async () => {
    const metin = await rolAyari().catch(() => null);
    if (!metin) return [];
    const ofisKeys = await anahtarlar.tamListe("ofis");
    return rolleriCoz(metin, (ref) => {
      const m = /^ofis:([A-Za-z0-9]{1,16})$/.exec(ref);
      const k = m ? ofisKeys.find((x) => x.id === m[1]) : null;
      return k ? tam(k).saglayici : null;
    });
  };
  const kullanim = new Map(); // "gün|e-posta" → { cagri, girdi, cikti }: counts only, never a word of the text
  /** One call: answers the key and model routes, or `false` when the path is not theirs. */
  async function modelIstegi({ req, res, u, yol, kisi }) {
    // ---- model keys and the model itself: signed-in members only ----
    if (yol === `${KOK}/anahtar` || yol === `${KOK}/anahtar/modeller` || yol === `${KOK}/anahtar/dene` || yol === `${KOK}/model` || yol === `${KOK}/kullanim` || yol === `${KOK}/roller`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      const govdeJson = async () => {
        try {
          return JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          return null;
        }
      };
      if (yol === `${KOK}/roller`) {
        if (yontem !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
        const ofisKeys = await anahtarlar.tamListe("ofis");
        // what a screen may know: the role, its candidates and whether a usable key stands behind each; never a key
        return yanit(res, 200, { roller: (await rolleriYukle()).map((r) => ({ ...r, adaylar: r.adaylar.map((a) => ({ ...a, kullanilabilir: denemeler({ adaylar: [a] }, ofisKeys, (id) => saglik.oku("ofis", id)?.durum).length > 0 })) })) });
      }
      if (yol === `${KOK}/kullanim`) {
        if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        return yanit(res, 200, { kullanim: [...kullanim].map(([k, v]) => ({ gun: k.split("|")[0], kisi: k.split("|")[1], ...v })) });
      }
      const hataDurumu = (kod) => (kod === "anahtar_red" ? 401 : kod === "limit" || kod === "bakiye_yok" ? 429 : kod === "model_reddetti" || kod === "model_yok" || kod === "model_sec" ? 422 : kod === "zaman_asimi" ? 504 : 502);
      const kapsam = u.searchParams.get("kapsam") === "ofis" ? "ofis" : "kendi";
      const kim = kapsam === "ofis" ? "ofis" : kisi;
      if (yol === `${KOK}/anahtar`) {
        if (yontem === "GET") {
          // an unreadable store is said, not refused: the screens also learn from this answer who is a yönetici
          const okunamadi = await anahtarlar.denetle().then(() => false, () => true);
          // 19-S-03: the first administrator visit of the day tries every office key (the answer waits for it only a few seconds)
          if (!okunamadi && yoneticiMi(kisi) && saglik.gunlukGerekli()) await yarisla(saglik.hepsiniDene("ofis", await anahtarlar.tamListe("ofis")), 3000);
          const ofisListe = await listele("ofis");
          const arama = okunamadi ? [] : (await Promise.all([["kendi", kisi], ["ofis", "ofis"]].map(async ([k, sahip]) => (await anahtarlar.ozetler(aramaSahibi(sahip))).map((o) => ({ kapsam: k, son4: o.son4, tarih: o.tarih }))))).flat();
          return yanit(res, 200, { arama, ...(okunamadi ? { kasaOkunamadi: true } : {}), kendi: await anahtarlar.ozet(kisi), ofis: ofisListe[0] ?? null, kendiListe: await anahtarlar.ozetler(kisi), ofisListe, azami: ANAHTAR_AZAMI, yonetici: yoneticiMi(kisi), eforlar: EFORLAR, saglayicilar: Object.entries(SAGLAYICILAR).map(([id, v]) => ({ id, ad: v.ad })) });
        }
        if (kapsam === "ofis" && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        const kimlik = (x) => (typeof x === "string" && /^[A-Za-z0-9]{1,16}$/.test(x) ? x : undefined);
        const g = yontem === "PUT" ? await govdeJson() : null;
        if (yontem === "DELETE" || yontem === "PUT") olay("anahtar_degisti", kisi, { kapsam, islem: yontem === "DELETE" ? "sil" : g?.yenile === true ? "yenile" : "koy" });
        if (yontem === "DELETE") {
          // ?id= removes that one key; without it, every key of this owner
          const id = u.searchParams.get("id");
          if (id !== null && !kimlik(id)) return yanit(res, 400, { kod: "anahtar_yok" });
          // the search-only key is kept apart from the model keys; "every key of this owner" takes it too
          if (id === "tavily") return (await anahtarlar.sil(aramaSahibi(kim))) ? yanit(res, 200, { silindi: true, liste: await listele(kim) }) : yanit(res, 404, { kod: "anahtar_yok" });
          if (id === null) await anahtarlar.sil(aramaSahibi(kim));
          const onceki = kim === "ofis" ? await anahtarlar.ozetler("ofis") : [];
          const silindi = await anahtarlar.sil(kim, id ?? undefined);
          if (silindi) for (const o of onceki) if (id === null || o.id === id) saglik.unut("ofis", o.id);
          return id !== null && !silindi ? yanit(res, 404, { kod: "anahtar_yok" }) : yanit(res, 200, { silindi: true, liste: await listele(kim) });
        }
        if (yontem !== "PUT") return yanit(res, 405, { kod: "yontem_yok" });
        // only the model changes: the key stays where it is
        if (g && g.anahtar === undefined && typeof g.model === "string") {
          const m = g.model.trim();
          if (!m || m.length > 200) return yanit(res, 400, { kod: "model_yok" });
          return (await anahtarlar.modelSec(kim, m, kimlik(g.id))) ? yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await listele(kim) }) : yanit(res, 409, { kod: "anahtar_yok" });
        }
        const a2 = typeof g?.anahtar === "string" ? g.anahtar.trim() : "";
        if (a2.length < 20 || a2.length > 400 || /\s/.test(a2)) return yanit(res, 400, { kod: "anahtar_bicimi" });
        // a search-only key (2.22.3): one per owner, replaced by adding again; never a model key, never tried with a question
        if (g.saglayici === "tavily" || tavilyAnahtariMi(a2)) {
          if (!tavilyAnahtariMi(a2)) return yanit(res, 400, { kod: "tavily_anahtari" });
          if (g.yenile === true) return yanit(res, 400, { kod: "saglayici_uyumsuz" });
          await anahtarlar.koy(aramaSahibi(kim), { id: "tavily", saglayici: "tavily", anahtar: a2, ad: "", model: "", tarih: new Date().toISOString().slice(0, 10) });
          return yanit(res, 200, { kaydedildi: true, id: "tavily", ozet: (await anahtarlar.ozet(aramaSahibi(kim))), liste: await listele(kim) });
        }
        const saglayici = typeof g.saglayici === "string" && g.saglayici in SAGLAYICILAR ? g.saglayici : saglayiciTani(a2);
        if (!saglayici) return yanit(res, 400, { kod: "saglayici_sec" });
        // "Anahtarı yenile" (19-S-01): only the secret of one key changes; the name, the model and every role stay
        if (g.yenile === true) {
          const hedef = kimlik(g.id) ? await anahtarlar.al(kim, g.id) : null;
          if (!hedef) return yanit(res, 409, { kod: "anahtar_yok" });
          // a key of another provider is no renewal of this one (a role names the provider)
          if (saglayiciTani(a2) !== null && saglayiciTani(a2) !== tam(hedef).saglayici) return yanit(res, 400, { kod: "saglayici_uyumsuz" });
          const y = await anahtarlar.yenile(kim, hedef.id, a2);
          if (y.kod) return yanit(res, 409, { kod: y.kod });
          if (kim === "ofis") {
            saglik.unut("ofis", hedef.id);
            await yarisla(saglik.dene("ofis", await anahtarlar.al("ofis", hedef.id)), 3000);
          }
          return yanit(res, 200, { kaydedildi: true, id: hedef.id, ozet: await anahtarlar.ozet(kim), liste: await listele(kim) });
        }
        const kayit = { saglayici, anahtar: a2, ad: typeof g.ad === "string" ? g.ad.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40) : "", model: typeof g.model === "string" ? g.model.trim().slice(0, 200) : (SAGLAYICILAR[saglayici].model ?? ""), tarih: new Date().toISOString().slice(0, 10) };
        let bulgu = null;
        if (saglayici === "diger") {
          // another address means the relay calls a place nobody vetted: owners only, https and a public host only
          if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          // what people paste ("…/v1/chat/completions", a trailing slash, no https://) is cut back to the base; the guard is unchanged
          const temiz = typeof g.taban === "string" ? tabanTemizle(g.taban) : null;
          if (!temiz || !tabanGecerli(temiz) || !(await tabanDogrula(temiz, cozucu)).ok) return yanit(res, 400, { kod: "adres_gecersiz" });
          // the format is found with FREE calls only (GET of the model list); no chat request is sent here
          const b = await saglayiciBul({ taban: temiz, anahtar: a2, getir: digerGetir });
          if (b.durum === "red") return yanit(res, 400, { kod: "anahtar_red", ...(b.ayrinti ? { ayrinti: guvenliAyrinti(b.ayrinti, a2) } : {}) });
          if (b.durum === "api_degil") return yanit(res, 400, { kod: "adres_api_degil" });
          if (b.durum === "ulasilamadi") return yanit(res, 400, { kod: "adres_ulasilamadi" });
          if (b.durum === "liste_yok" && !kayit.model) return yanit(res, 400, { kod: "model_gerek" });
          // the found address is checked again (a found "/v1" is on the same host, but a name is never trusted twice)
          if (!tabanGecerli(b.taban) || !(await tabanDogrula(b.taban, cozucu)).ok) return yanit(res, 400, { kod: "adres_gecersiz" });
          kayit.taban = b.taban;
          kayit.bicim = b.bicim;
          if (b.durum === "liste_yok") kayit.liste = false;
          bulgu = { durum: b.durum, ...(b.durum === "bulundu" ? { modelSayisi: b.modeller.length } : {}) };
        }
        // "ekle": beside the keys already there; without it the old behaviour, this key replaces what the owner had
        if (g.ekle === true) {
          const e = await anahtarlar.ekle(kim, kayit);
          if (e.kod) return yanit(res, 409, { kod: e.kod });
          // 19-S-03: an office key is tried when it is added
          if (kim === "ofis") await yarisla(saglik.dene("ofis", await anahtarlar.al("ofis", e.id)), 3000);
          // `ozet` is the NEW key (the window that follows an add lists ITS models, not the first key's)
          return yanit(res, 200, { kaydedildi: true, id: e.id, ozet: (await anahtarlar.ozetler(kim)).find((o) => o.id === e.id) ?? null, ...(bulgu ? { bulgu } : {}), liste: await listele(kim) });
        }
        await anahtarlar.koy(kim, kayit);
        if (kim === "ofis") {
          for (const o of await anahtarlar.ozetler("ofis")) saglik.unut("ofis", o.id);
          await yarisla(saglik.dene("ofis", await anahtarlar.al("ofis")), 3000);
        }
        return yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await listele(kim) });
      }
      /**
       * The key a request names: "kendi:<id>" is one of this person's own, "ofis:<id>" one of the office's. Nobody can
       * name another person's key. No name = the person's first key, else the office's first.
       */
      // 19-S-08: whose key a request used ("ofis" | "kendi"), so a refusal can say whose key to look at; never the key or its name
      let anahtarSahibi = null;
      const redGovdesi = (kod, ayrinti) => ({ kod, ...(kod === "anahtar_red" && anahtarSahibi ? { anahtarSahibi } : {}), ...(typeof ayrinti === "string" && ayrinti ? { ayrinti } : {}) });
      const anahtarBul = async (ref) => {
        const m = typeof ref === "string" ? /^(kendi|ofis):([A-Za-z0-9]{1,16})$/.exec(ref) : null;
        if (ref !== undefined && ref !== null && ref !== "" && !m) return null;
        if (m) {
          anahtarSahibi = m[1];
          return anahtarlar.al(m[1] === "ofis" ? "ofis" : kisi, m[2]);
        }
        const kendi = await anahtarlar.al(kisi);
        anahtarSahibi = kendi ? "kendi" : "ofis";
        return kendi ?? (await anahtarlar.al("ofis"));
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
              return { anahtar: `${kapsam}:${k.id}`, kapsam, ad: k.ad || SAGLAYICILAR[t.saglayici]?.ad || t.saglayici, saglayici: t.saglayici, son4: String(k.anahtar).slice(-4), varsayilan: t.model || SAGLAYICILAR[t.saglayici]?.model || "", modeller, ...(SAGLAYICILAR[t.saglayici]?.ucretsiz ? { ucretsiz: SAGLAYICILAR[t.saglayici].ucretsiz.filter((m) => modeller.includes(m)) } : {}) };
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
          // "Dene" on a key row: ONLY the provider's free list call, never a question to a model (so no paid model is ever used by a try).
          // A provider with no such call (Z.AI) says "denenemedi"; the key is then judged by its first real use.
          if (d.ucretsiz === true) {
            const oKim = anahtarSahibi === "ofis" ? "ofis" : null;
            const isaretle = (durum) => { if (oKim && ham.id) saglik.isaretle("ofis", ham.id, durum); };
            try {
              await anahtariDene(kayit);
              isaretle("calisiyor");
              return yanit(res, 200, { calisiyor: true, model: "" });
            } catch (e) {
              if (e?.kod === "deneme_yok") return yanit(res, 200, { denenemedi: true });
              if (e?.kod === "kredi_yok") return yanit(res, 200, { denenemedi: true, kredi: true });
              const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
              if (kod === "anahtar_red" || kod === "limit") isaretle(kod === "limit" ? "limit_dolu" : "reddedildi");
              return yanit(res, hataDurumu(kod), redGovdesi(kod, e?.ayrinti));
            }
          }
          // a key test is a model call too: it counts against the same limits
          const izin = kota.modelIzni({ kisi, istemBayt: 40 });
          if (!izin.ok) return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
          try {
            // "Kısa bir soruyla dene" (`kisa`): the person's explicit click; ONE real request of at most 5 output tokens, which the provider may charge
            const kisa = d.kisa === true;
            const secim = kisa && !(typeof d.model === "string" && d.model.trim()) ? (kayit.model || SAGLAYICILAR[kayit.saglayici]?.ucretsiz?.[0] || "") : d.model;
            const y = await sorKayitla(kayit, "Yalnız şu kelimeyi yaz: tamam", secim, kota.eforSinirla(d.efor, yoneticiMi(kisi)), null, kisa);
            if (kisa && anahtarSahibi === "ofis" && ham.id) saglik.isaretle("ofis", ham.id, "calisiyor");
            return yanit(res, 200, { calisiyor: true, model: y.model });
          } finally {
            izin.birak();
          }
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          // a provider that cuts its 5-token answer short ("length") has answered: the key and the model work
          if (kod === "model_yarim" && d.kisa === true) {
            if (anahtarSahibi === "ofis" && ham.id) saglik.isaretle("ofis", ham.id, "calisiyor");
            return yanit(res, 200, { calisiyor: true, model: typeof d.model === "string" ? d.model : "" });
          }
          if (kod === "anahtar_red" && d.kisa === true && anahtarSahibi === "ofis" && ham.id) saglik.isaretle("ofis", ham.id, "reddedildi");
          return yanit(res, hataDurumu(kod), redGovdesi(kod, e?.ayrinti));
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
      // 19-S-01/02: a request may name a ROLE instead of a key and a model; the relay then finds the office keys itself and may hand over
      // to the next model of that role only. The request's own `model` and `anahtar` are not looked at.
      let rol = null;
      let kayit = null;
      let sira = null;
      if (g.rol !== undefined && g.rol !== null && g.rol !== "") {
        rol = typeof g.rol === "string" ? (await rolleriYukle()).find((r) => r.id === g.rol) : null;
        if (!rol) return yanit(res, 404, { kod: "rol_yok" });
        sira = denemeler(rol, await anahtarlar.tamListe("ofis"), (id) => saglik.oku("ofis", id)?.durum);
        anahtarSahibi = "ofis"; // a role uses the office's keys only
        if (!sira.length) return yanit(res, 409, { kod: "anahtar_yok", anahtarSahibi });
      } else {
        kayit = await anahtarBul(g.anahtar);
        if (!kayit) return yanit(res, 409, { kod: "anahtar_yok", ...(anahtarSahibi ? { anahtarSahibi } : {}) });
      }
      // audit R-05: per-person limits (calls a minute and a day, size of the question, at the same time) and the effort a member may use
      const izin = kota.modelIzni({ kisi, istemBayt: Buffer.byteLength(g.istem) });
      if (!izin.ok) {
        olay("kota_red", kisi, { kod: izin.kod });
        return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
      }
      // the role's own default effort stands in for the job's when the person chose none ("ise_gore" leaves it to the job);
      // below both, the screen's estimate of this one question (never above "high": only a chosen effort asks for more)
      const oneri = ["low", "medium", "high"].includes(g.eforOnerisi) ? g.eforOnerisi : undefined;
      g.efor = kota.eforSinirla(g.efor ?? (rol && rol.varsayilanEfor !== "ise_gore" ? rol.varsayilanEfor : undefined) ?? oneri, yoneticiMi(kisi), g.is);
      /** One question: with the named key and model, or through the role's list. `ek` goes onto the last line of the answer. */
      // a refused real request marks an office key "reddedildi" (a provider with no free call is judged only this way)
      const ofisAnahtari = rol !== null || /^ofis:/.test(String(g.anahtar ?? ""));
      const kullan = async (k, ...a) => {
        try {
          return await sorKayitla(k, ...a);
        } catch (e) {
          if (e?.kod === "anahtar_red" && ofisAnahtari && k?.id) saglik.isaretle("ofis", k.id, "reddedildi");
          throw e;
        }
      };
      // web search only for a plain question the page marked as free; the whole prompt has passed the number check above (R-22)
      const web = webIzni(g) ? { kisi } : false;
      const calistir = async (akisEk) => {
        if (!rol) return { y: await kullan(kayit, g.istem, g.model, g.efor, akisEk, false, web), ek: {} };
        const r = await rolCalistir({ denemeler: sira, akis: akisEk !== null, yaz: akisEk?.yaz, dusun: akisEk?.dusun, sinyal: akisEk?.sinyal, cagir: (d, e) => kullan(d.kayit, g.istem, d.aday.model, g.efor, akisEk ? { yaz: e.yaz, dusun: e.dusun, sinyal: e.sinyal } : null, false, web) });
        return { y: r.sonuc, ek: { rolAdi: rol.ad, yedek: r.yedek } };
      };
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
          const { y, ek } = await calistir({ yaz: (p) => { yazildi = true; satir({ p }); }, dusun, sinyal: kes.signal });
          say(y);
          satir({ bitti: true, model: y.model, ...ek, ...(y.web ? { web: y.web } : {}) });
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          if (!yazildi && SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
          satir(redGovdesi(kod, e?.ayrinti));
        } finally {
          clearInterval(nabiz);
          izin.birak();
          res.end();
        }
        return;
      }
      try {
        const { y, ek } = await calistir(null);
        say(y);
        return yanit(res, 200, { text: y.text, model: y.model, ...ek, ...(y.web ? { web: y.web } : {}) });
      } catch (e) {
        const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
        if (SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
        return yanit(res, hataDurumu(kod), redGovdesi(kod, e?.ayrinti));
      } finally {
        izin.birak();
      }
    }

    return false;
  }
  return { modelIstegi };
}

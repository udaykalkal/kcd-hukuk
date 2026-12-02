// KCD aktarıcı: official rates and the Resmî Gazete. The yönetici adds the key of the free TCMB data service and may ask
// the sources now; the relay only fetches and keeps PROPOSALS (memory and the database, `veri/oran.json` on a developer's
// computer), a person approves them on the page and the page writes the table. The gazette's public issue page is fetched
// once and kept. Moved out of aktarici.mjs unchanged (17-S-01).
import { join } from "node:path";
import { jsonOku, jsonYaz } from "./kasa.mjs";
import { ORTAMLAR } from "./veritabani.mjs";
import { oranDeposu } from "./oranDeposu.mjs";
import { yayinKurallari, yayinlariKontrol } from "./yayinIzleme.mjs";
import { gunDegistir, hesapGazeteleri, TARIFE_AILELERI } from "./hesapGazete.mjs";
import { createHash } from "node:crypto";
import { IZLENEN_KANUNLAR, TABLO_IZLEME, adayAnahtari, adresiEksikKaynaklar, hesapDayanaklariniKontrol, gibTarifeOnerileri, metindenOneriler, okuyuculariCalistir, okuyucusuVar } from "./hesapDayanaklari.mjs";
import { asgariGetir } from "./asgariKaynak.mjs";
import { SAYFADAN_OKUNAN, endeksSerileri, oneriAnahtari, oranlariGetir, sayfalariGetir, yeniOneriler } from "./resmiOran.mjs";

const KOK = "/aktarici";

/** What the rates need from the relay: the way out, the clock, the database door, the key vault and the answer helpers. */
export function oranlarKur({ veri, getir, simdi, db, anahtarlar, yanit, govdeOku, yoneticiMi }) {
  /** The gazette pages already fetched, by the day that was asked for. */
  const gazeteler = new Map();
  const gazeteYok = new Map();
  // official rates: the key of the free TCMB data service is the office's, set by a yönetici; the relay only
  // fetches and keeps PROPOSALS (memory and veri/oran.json), a person approves them on the page and the page writes the table
  const ORAN_ANAHTARI = "tcmb-evds";

  const oranYolu = join(veri, "oran.json");
  const oranOrtam = process.env.KCD_DB_ORTAM;
  const kaliciOran = ORTAMLAR.includes(oranOrtam) && (oranOrtam !== "canli" || process.env.KCD_DB_CANLI === "1") ? oranDeposu(db, oranOrtam) : null;
  let oranZamani = null, oranOkundu = 0, oranOkuma = null;
  const oranKayit = jsonOku(oranYolu) ?? {};
  const yayinlar = yayinKurallari(process.env.KCD_RESMI_YAYINLAR);
  const oran = { eksikKaynaklar: oranKayit.eksikKaynaklar ?? [], yayinlar: oranKayit.yayinlar ?? {}, asgariHata: oranKayit.asgariHata ?? null, sonDeneme: oranKayit.sonDeneme ?? null, reddedilenler: Array.isArray(oranKayit.reddedilenler) ? oranKayit.reddedilenler : [], islenenler: Array.isArray(oranKayit.islenenler) ? oranKayit.islenenler : [], adaylar: Array.isArray(oranKayit.adaylar) ? oranKayit.adaylar : [], ilanlar: Array.isArray(oranKayit.ilanlar) ? oranKayit.ilanlar : [], ilanKararlari: oranKayit.ilanKararlari ?? {}, sonKontrol: oranKayit.surum === 3 ? oranKayit.sonKontrol : null, hata: oranKayit.hata ?? null, oneriler: oranKayit.surum === 3 && Array.isArray(oranKayit.oneriler) ? oranKayit.oneriler : [], calisiyor: null };
  const oranYukle = async () => {
    if (!kaliciOran || (oranOkundu && Date.now() - oranOkundu < 60000)) return;
    oranOkuma ??= (async () => {
      const k = await kaliciOran.oku();
      oranZamani = k.zaman;
      const veri = k.veri ?? {};
      Object.assign(oran, { eksikKaynaklar: veri.eksikKaynaklar ?? [], yayinlar: veri.yayinlar ?? {}, asgariHata: veri.asgariHata ?? null, sonDeneme: veri.sonDeneme ?? null, reddedilenler: Array.isArray(veri.reddedilenler) ? veri.reddedilenler : [], islenenler: Array.isArray(veri.islenenler) ? veri.islenenler : [], adaylar: Array.isArray(veri.adaylar) ? veri.adaylar : [], ilanlar: Array.isArray(veri.ilanlar) ? veri.ilanlar : [], ilanKararlari: veri.ilanKararlari ?? {},
        sonKontrol: veri.surum === 3 ? veri.sonKontrol : null, hata: veri.hata ?? null, oneriler: veri.surum === 3 ? (veri.oneriler ?? []) : [] });
      oranOkundu = Date.now();
    })().finally(() => { oranOkuma = null; });
    await oranOkuma;
  };
  const oranKaydet = async () => {
    const veri = { surum: 3, eksikKaynaklar: oran.eksikKaynaklar, yayinlar: oran.yayinlar, asgariHata: oran.asgariHata, sonDeneme: oran.sonDeneme, reddedilenler: oran.reddedilenler, islenenler: oran.islenenler, adaylar: oran.adaylar, ilanlar: oran.ilanlar, ilanKararlari: oran.ilanKararlari, sonKontrol: oran.sonKontrol, hata: oran.hata, oneriler: oran.oneriler };
    if (kaliciOran) {
      try { oranZamani = await kaliciOran.yaz(veri, oranZamani); oranOkundu = Date.now(); }
      catch (e) { oranOkundu = 0; throw e; }
    } else jsonYaz(oranYolu, veri);
  };
  /** Keep one unfiltered source snapshot across simultaneous checks. Filter only the requesting client’s reply. */
  const oranKontrol = () => {
    oran.calisiyor ??= (async () => {
      try {
        await oranYukle();
        const k = await anahtarlar.al(ORAN_ANAHTARI);
        const [sayfa, evds, ucret] = await Promise.all([
          sayfalariGetir({ getir }),
          k ? oranlariGetir({ anahtar: k.anahtar, getir }) : { oranlar: [] },
          asgariGetir(getir),
        ]);
        // Published percentages take precedence over values derived from an index.
        const oranlar = new Map();
        for (const item of [...evds.oranlar, ...sayfa.oranlar]) oranlar.set(item.tablo + "|" + item.a, item);
        oran.eksikKaynaklar = [...SAYFADAN_OKUNAN.filter(id=>!sayfa.oranlar.some(o=>o.tablo===id)),
          ...(k ? endeksSerileri().filter(s=>!evds.oranlar.some(o=>o.tablo===s.tablo)).map(s=>s.tablo) : [])];
        oran.asgariHata = ucret ? null : "ÇSGB dönem ve tutarı doğrulanamadı.";
        const bugunYili = Number(new Intl.DateTimeFormat("en", { year:"numeric", timeZone:"Europe/Istanbul" }).format(new Date(simdi())));
        const [izlenen, gazeteler, dayanaklar] = await Promise.all([

          yayinlariKontrol(yayinlar, oran.yayinlar, getir),
          hesapGazeteleri(oran.yayinlar, getir, new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date(simdi())), IZLENEN_KANUNLAR),
          hesapDayanaklariniKontrol(oran.yayinlar, getir, bugunYili),
        ]);
        // 20-S-02: the readers that exist (kıdem tavanı, arabuluculuk, bilirkişi) read their pages; a page that was read replaces that
        // source's candidates (an unchanged layout gives the same rows, a changed one gives none), a page that could not be read keeps them
        // 20-S-05: tariffs the gazette's index announced (title match, the index's own link); each is kept once (day + address)
        // 20-S-06: only the last 14 Istanbul days are kept; a decision already taken on an older item is remembered by its id
        const sinir = gunSiniri();
        const ilanHaritasi = new Map(oran.ilanlar.map((i) => [i.gun + "|" + i.adres, i]));
        for (const g of Object.values(gazeteler)) for (const i of g.ilanlar ?? []) ilanHaritasi.set(i.gun + "|" + i.adres, i);
        oran.ilanlar = [...ilanHaritasi.values()].filter((i) => i.gun >= sinir).sort((x, y) => (x.gun < y.gun ? -1 : 1)).slice(-60);
        for (const [id, y] of Object.entries(oran.yayinlar)) if (id.startsWith("ilan-") && y.kabul) oran.ilanKararlari[id] = y.kabul;
        oran.ilanKararlari = Object.fromEntries(Object.entries(oran.ilanKararlari).slice(-200));
        const okunan = await okuyuculariCalistir(getir, bugunYili, oran.ilanlar);
        oran.adaylar = [...oran.adaylar.filter((x) => !okunan.okunanlar.includes(x.kaynak)), ...okunan.adaylar];
        const ilanKayitlari = {};
        for (const i of oran.ilanlar.filter((x) => x.tur !== "kanun")) {
          const id = "ilan-" + i.adres.split("/").at(-1).replace(/\.htm$/, ""), f = TARIFE_AILELERI.find((x) => x.aile === i.aile), onceki = oran.yayinlar[id];
          const gg = i.gun.split("-").reverse().join(".");
          const ad = `${i.aile} yayımlandı: ${i.baslik} (${gg})`;
          const not = !f.tablolar.length ? "rakamlar GİB tarifesinden önerilir" : f.kaynak && okuyucusuVar(f.kaynak) ? "önerilen rakamlar karar bekliyor" : "rakamlar elle girilecek: " + f.tablolar.join(", ");
          const pasaj = ad + " · " + not;
          ilanKayitlari[id] = { ...onceki, tablo: id, ad, adres: i.adres, gruplar: [], kabul: onceki?.kabul ?? oran.ilanKararlari[id] ?? "", pasaj, surum: createHash("sha256").update(i.adres + "\n" + pasaj).digest("hex"), hata: false,
            ilan: { aile: i.aile, gun: i.gun, tablolar: f.tablolar, rakamlar: !f.tablolar.length ? "gib" : f.kaynak && okuyucusuVar(f.kaynak) ? "onerildi" : "elle" } };
        }
        // the index days older than two weeks leave the store (unless a review of the day is still open)
        for (const [id, y] of Object.entries(gazeteler)) if (id.startsWith("rg-") && id.slice(3) < sinir && !y.acikIs) delete gazeteler[id];
        oran.yayinlar = { ...izlenen, ...gazeteler, ...dayanaklar, ...ilanKayitlari };
        oran.sonKontrol = new Date(simdi()).toISOString();
        oran.hata = oranlar.size ? null : (evds.hata ?? sayfa.hata ?? "ulasilamadi");
        oran.oneriler = [...oranlar.values(), ...(ucret ?? []), ...Object.values(dayanaklar).filter(d => /^gib-tarife-\d{4}$/.test(d.tablo) && Number(d.tablo.slice(-4)) >= bugunYili).flatMap(gibTarifeOnerileri)];
        await oranKaydet();
      } catch {
        oran.hata = "ulasilamadi";
      } finally {
        oran.calisiyor = null;
      }
    })();
    return oran.calisiyor;
  };
  /**
   * 20-S-01 (contract C-oran): the daily check that costs nothing. No timer: a signed-in session asks once, and a check that began (or
   * finished) in the last six hours is not made again. The claim is the last-attempt time written with the store's version
   * precondition (the daily backup's guard, `yedek.mjs` `al`), so two sessions or two copies of the service make ONE check; a
   * failed source leaves the claim in place, so it is tried again after six hours, never in a loop.
   */
  const istanbulGunu = (ms) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date(ms));
  /** The oldest day still shown: today and the 13 days before it (two weeks). */
  const gunSiniri = () => gunDegistir(istanbulGunu(simdi()), -13);
  const KONTROL_ARASI_MS = 6 * 3600 * 1000;
  const sonAn = () => Math.max(Date.parse(oran.sonDeneme ?? "") || 0, Date.parse(oran.sonKontrol ?? "") || 0);
  const kilitliMi = () => sonAn() > 0 && simdi() - sonAn() < KONTROL_ARASI_MS;
  let otomatikIs = null;
  const otomatikKontrol = () => {
    otomatikIs ??= (async () => {
      if (oran.calisiyor) return void await oran.calisiyor;
      if (kilitliMi()) return;
      // looks free: read the store afresh before claiming, another copy may have claimed meanwhile
      if (kaliciOran) { oranOkundu = 0; await oranYukle(); }
      if (oran.calisiyor || kilitliMi()) return;
      const onceki = oran.sonDeneme;
      oran.sonDeneme = new Date(simdi()).toISOString();
      try { await oranKaydet(); } catch { oran.sonDeneme = onceki; oranOkundu = 0; return; } // the other copy won the claim
      await oranKontrol();
    })().finally(() => { otomatikIs = null; });
    return otomatikIs;
  };
  /** A rejection belongs to the office (20-S-03): the proposals nobody has set aside yet. */
  /**
   * 2.20.1: ONE rule for "waiting": not rejected, not decided (`islenenler`), and not a row that only fills a PAST period of a table
   * (those are a group of their own, `gecmisDonemler`). The member's summary, the number of the daily check and the administrator's
   * status all count the same way.
   */
  const karardaMi = () => new Set([...oran.reddedilenler, ...oran.islenenler].map((r) => r.anahtar));
  const gecmisHaritasi = () => {
    const bugun = istanbulGunu(simdi());
    const yururluk = new Map();
    for (const x of oran.oneriler) if (!x.alan && !x.bitis && x.a <= bugun && x.a > (yururluk.get(x.tablo) ?? "")) yururluk.set(x.tablo, x.a);
    return (x) => (x.bitis ? x.bitis < bugun : !x.alan && x.a < (yururluk.get(x.tablo) ?? ""));
  };
  const bekleyenler = () => { const red = karardaMi(), gecmisMi = gecmisHaritasi(); return [...oran.oneriler.filter((x) => !red.has(oneriAnahtari(x)) && !gecmisMi(x)), ...oran.adaylar.filter((x) => !red.has(x.anahtar))]; };
  const bekleyenSayisi = () => bekleyenler().length;
  const durumGovdesi = async () => {
        const o = await anahtarlar.ozet(ORAN_ANAHTARI);
        const okunan = [...new Set(oran.oneriler.map(x => x.tablo))];
        const sinir = gunSiniri(), red = karardaMi();
        // 20-S-06: the page gets the gazette only as items that concern the office (a tariff family or a watched law), two weeks at most
        const gazeteOgeleri = oran.ilanlar.filter((i) => i.gun >= sinir).sort((x, y) => (x.gun < y.gun ? 1 : -1)).map((i) => {
          const f = TARIFE_AILELERI.find((x) => x.aile === i.aile);
          return { aile: i.aile, baslik: i.baslik, gun: i.gun, adres: i.adres, tablolar: f?.tablolar ?? [], neAnlama: f?.neAnlama ?? "Dayandığımız bir kanunda değişiklik yayımlandı; ilgili hesaplar ve süreler gözden geçirilmeli" };
        });
        const yayinlar = Object.values(oran.yayinlar).filter((y) => !y.tablo.startsWith("rg-") && (!y.ilan || y.ilan.gun >= sinir));
        // rows that only fill PAST periods of a table are one group per table; the period in force and later ones stay proposals
        const gecmisMi = gecmisHaritasi();
        const gecmis = new Map();
        for (const x of oran.oneriler) if (gecmisMi(x) && !red.has(oneriAnahtari(x))) gecmis.set(x.tablo, [...(gecmis.get(x.tablo) ?? []), x]);
        const gecmisDonemler = [...gecmis].map(([tablo, satirlar]) => ({ tablo, adet: satirlar.length, satirlar }));
        return { acik: true, eksikKaynaklar:oran.eksikKaynaklar, anahtarli: Boolean(o), yayinlar, gazeteOgeleri, gecmisDonemler, asgariHata: oran.asgariHata, okunan, son4: o?.son4 ?? "", sonKontrol: oran.sonKontrol, hata: oran.hata, oneriler: oran.oneriler.filter((x) => !gecmisMi(x)), adaylar: oran.adaylar, reddedilenler: oran.reddedilenler, islenenler: oran.islenenler, adresiEksik: adresiEksikKaynaklar(Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(simdi()))), oran.ilanlar), tabloKaynaklari: TABLO_IZLEME };
  };
  /** One call: answers the rates and gazette routes, or `false` when the path is not theirs. */
  async function oranIstegi({ req, res, u, yol, kisi }) {
    // 17-S-03 (contract C-4.6): the proposed rows of one known source, read from its published text on request. Nothing is written.
    if (yol === `${KOK}/oran/metinden-adaylar`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let g = null;
      try {
        g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
      } catch {
        return yanit(res, 400, { kod: "istek_bozuk" });
      }
      try { if (!oran.calisiyor) await oranYukle(); } catch { return yanit(res, 503, { kod: "oran_deposu" }); }
      // only a source the review already holds, and its address is the relay's own, never one the caller names
      if (typeof g?.tablo !== "string" || !Object.hasOwn(oran.yayinlar, g.tablo)) return yanit(res, 404, { kod: "kaynak_yok" });
      const yil = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(simdi())));
      const s = await metindenOneriler(g.tablo, getir, yil);
      if (!s.ok) return yanit(res, s.kod === "kaynak_yok" ? 404 : 502, { kod: s.kod });
      return yanit(res, 200, s.satirlar);
    }
    if (yol === `${KOK}/oran/otomatik-kontrol`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      // no body is read: the check takes no parameter, it reads only the relay's fixed sources
      try { await otomatikKontrol(); } catch { return yanit(res, 503, { kod: "oran_deposu" }); }
      const bekleyen = bekleyenSayisi();
      if (!yoneticiMi(kisi)) return yanit(res, 200, { bekleyen, sonKontrol: oran.sonKontrol ?? "" });
      return yanit(res, 200, { ...(await durumGovdesi()), bekleyen });
    }
    if (yol === KOK + "/oran/kural-durumu") {
      if (!kisi) return yanit(res,401,{kod:"giris_yok"});
      if (req.method !== "GET") return yanit(res,405,{kod:"yontem_yok"});
      try { await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); }
      const incelemeler = Object.values(oran.yayinlar).filter(y => y.acikIs).map(y =>
        ({gruplar:y.gruplar ?? [], not:y.acikIs.not}));
      return yanit(res,200,{incelemeler});
    }
    // ---- official rates: the yönetici adds the key and may ask now; proposals are never written into a table here ----
    if (yol === `${KOK}/oran/yayin-incele` || yol === `${KOK}/oran/reddet` || yol === `${KOK}/oran/red-geri-al` || yol === `${KOK}/oran/islendi` || yol === `${KOK}/oran/anahtar` || yol === `${KOK}/oran/durum` || yol === `${KOK}/oran/kontrol`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      // Contract C-3.6: a member may read a summary of the pending figures (table names and counts, last check), nothing else.
      const sadeceOzet = !yoneticiMi(kisi) && yol === `${KOK}/oran/durum` && yontem === "GET";
      if (!sadeceOzet && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      try { if (!oran.calisiyor) await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); }
      if (sadeceOzet) {
        const sayac = new Map();
        for (const x of bekleyenler()) sayac.set(x.tablo, (sayac.get(x.tablo) ?? 0) + 1);
        return yanit(res, 200, { ozet: { tablolar: [...sayac].map(([ad, bekleyen]) => ({ ad, bekleyen })), sonKontrol: oran.sonKontrol ?? "" } });
      }
      const durum = durumGovdesi;
      if (yol === `${KOK}/oran/durum`) {
        if (yontem !== "GET") return yanit(res,405,{kod:"yontem_yok"});
        if (u.searchParams.get("kesin") === "1") {
          if (oran.calisiyor) await oran.calisiyor;
          if (kaliciOran) { oranOkundu = 0; try { await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); } }
          const officeDay = new Intl.DateTimeFormat("sv-SE", { timeZone:"Europe/Istanbul" });
          if (!oran.sonKontrol || officeDay.format(new Date(oran.sonKontrol)) !== officeDay.format(Date.now()))
            return yanit(res,409,{kod:"yeniden_kontrol"});
        }
        return yanit(res,200,await durum());
      }
      if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let g = null;
      try {
        g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
      } catch {
        /* handled below */
      }
      if (yol === `${KOK}/oran/anahtar`) {
        const k = typeof g?.anahtar === "string" ? g.anahtar.trim() : "";
        if (k.length < 8 || k.length > 200 || /\s/.test(k)) return yanit(res, 400, { kod: "anahtar_bicimi" });
        await anahtarlar.koy(ORAN_ANAHTARI, { saglayici: "tcmb", anahtar: k, ad: "TCMB EVDS", model: "", tarih: new Date().toISOString().slice(0, 10) });
        oran.sonKontrol = null;
        oran.hata = null;
        oran.oneriler = [];
        return yanit(res, 200, await durum());
      }
      if (yol === KOK + "/oran/yayin-incele") {
        if (oran.calisiyor) await oran.calisiyor;
        const kayit=Object.hasOwn(oran.yayinlar,g?.tablo) ? oran.yayinlar[g.tablo] : null;
        if (!kayit || kayit.hata || !kayit.surum || kayit.surum!==g?.surum) return yanit(res,409,{kod:"cakisma"});
        const eylem = g?.eylem ?? "incele";
        const not = typeof g?.not === "string" ? g.not.trim() : "";
        if (!["incele","kural","coz"].includes(eylem) || (eylem !== "incele" && (!not || not.length > 500)))
          return yanit(res,400,{kod:"inceleme_bilgisi"});
        if (kayit.acikIs ? eylem !== "coz" : eylem === "coz")
          return yanit(res,409,{kod:"bekleyen_yontem"});
        const oncekiKayit = { ...kayit };
        const tarih = new Date().toISOString();
        if (eylem === "kural") kayit.acikIs = {not,kim:kisi,tarih,surum:kayit.surum};
        if (eylem === "coz") {
          kayit.sonCozum = {istek:kayit.acikIs, not, kim:kisi, tarih, surum:kayit.surum};
          delete kayit.acikIs;
        }
        kayit.kabul=kayit.pasaj; kayit.inceleyen=kisi; kayit.inceleme=tarih;
        try { await oranKaydet(); } catch {
          oran.yayinlar[g.tablo] = oncekiKayit;
          return yanit(res,409,{kod:"oran_kayit_cakismasi"});
        }
        return yanit(res,200,await durum());
      }
      if (yol === `${KOK}/oran/islendi`) {
        // 2.20.1: a person decided these proposals (approved, corrected and saved, or wrote the row by hand): done for the whole office.
        // A key no proposal has is ignored; a different day or figure has another key and is a new proposal.
        const anahtarlar = g?.anahtarlar;
        if (!Array.isArray(anahtarlar) || anahtarlar.length === 0 || anahtarlar.length > 200 || anahtarlar.some((x) => typeof x !== "string" || !x || x.length > 800))
          return yanit(res, 400, { kod: "islendi_bilgisi" });
        if (oran.calisiyor) await oran.calisiyor;
        const onceki = oran.islenenler;
        const bilinen = new Set(onceki.map((x) => x.anahtar));
        const yeni = [];
        for (const anahtar of new Set(anahtarlar)) {
          if (bilinen.has(anahtar)) continue;
          const oneri = oran.oneriler.find((x) => oneriAnahtari(x) === anahtar);
          const aday = oneri ? null : oran.adaylar.find((x) => x.anahtar === anahtar);
          if (!oneri && !aday) continue;
          const { tablo, a, b } = oneri ?? { tablo: aday.tablo, a: aday.satir.a, b: aday.satir.b };
          yeni.push({ anahtar, tablo, a, b, kim: kisi, tarih: new Date(simdi()).toISOString() });
        }
        if (yeni.length) {
          oran.islenenler = [...onceki, ...yeni].slice(-500);
          try { await oranKaydet(); } catch {
            oran.islenenler = onceki;
            oranOkundu = 0;
            return yanit(res, 409, { kod: "oran_kayit_cakismasi" });
          }
        }
        return yanit(res, 200, await durum());
      }
      if (yol === `${KOK}/oran/reddet` || yol === `${KOK}/oran/red-geri-al`) {
        const anahtar = typeof g?.anahtar === "string" ? g.anahtar : "";
        const neden = g?.neden === undefined ? "" : g.neden;
        if (!anahtar || anahtar.length > 800 || typeof neden !== "string" || neden.trim().length > 500) return yanit(res, 400, { kod: "red_bilgisi" });
        if (oran.calisiyor) await oran.calisiyor;
        const onceki = oran.reddedilenler;
        if (yol === `${KOK}/oran/reddet`) {
          const oneri = oran.oneriler.find((x) => oneriAnahtari(x) === anahtar);
          const aday = oneri ? null : oran.adaylar.find((x) => x.anahtar === anahtar);
          if (!oneri && !aday) return yanit(res, 404, { kod: "oneri_yok" });
          if (onceki.some((r) => r.anahtar === anahtar)) return yanit(res, 200, await durum());
          const { tablo, a, b, alan, bitis, kaynak } = oneri ?? { tablo: aday.tablo, a: aday.satir.a, b: aday.satir.b, kaynak: aday.kaynakAdresi };
          oran.reddedilenler = [...onceki, { anahtar, tablo, a, b, ...(alan ? { alan } : {}), ...(bitis ? { bitis } : {}), kaynak, kim: kisi, tarih: new Date(simdi()).toISOString(), neden: neden.trim() }].slice(-500);
        } else {
          if (!onceki.some((r) => r.anahtar === anahtar)) return yanit(res, 404, { kod: "red_yok" });
          oran.reddedilenler = onceki.filter((r) => r.anahtar !== anahtar);
        }
        try { await oranKaydet(); } catch {
          oran.reddedilenler = onceki;
          oranOkundu = 0;
          return yanit(res, 409, { kod: "oran_kayit_cakismasi" });
        }
        return yanit(res, 200, await durum());
      }
      const mevcut = g && typeof g.mevcut === "object" && g.mevcut !== null && !Array.isArray(g.mevcut) ? g.mevcut : undefined;
      await oranKontrol();
      const son = await durum();
      if (mevcut) son.oneriler = yeniOneriler(mevcut, son.oneriler.filter(x => x.tablo !== "asgari-ucret")).concat(son.oneriler.filter(x => x.tablo === "asgari-ucret"));
      return yanit(res, 200, son);
    }

    // ---- Resmî Gazete: the day's public issue page, fetched once and kept; the page itself picks the titles out ----
    if (yol === `${KOK}/gazete`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const istenen = u.searchParams.get("gun") ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(istenen)) return yanit(res, 400, { kod: "gazete_okunamadi" });
      // an issue is kept under ITS OWN date. A day with no issue (not out yet, or a holiday) is remembered for ten minutes, so the
      // page asks again later instead of showing yesterday's issue as today's until the service restarts
      // 20-S-06: the Gündem shows today and two weeks back, no more
      if (istenen < gunSiniri()) return yanit(res, 404, { kod: "gazete_yok" });
      let gun = istenen;
      for (let i = 0; i < 6; i++) {
        if (gun < gunSiniri()) break;
        if (gazeteler.has(gun)) return yanit(res, 200, gazeteler.get(gun));
        const [yil, ay, no] = gun.split("-");
        if (!((gazeteYok.get(gun) ?? 0) > simdi() - 600_000)) {
          try {
            const y = await getir(`https://www.resmigazete.gov.tr/eskiler/${yil}/${ay}/${yil}${ay}${no}.htm`, { signal: AbortSignal.timeout(20_000) });
            if (y.status === 200) {
              const bayt = Buffer.from(await y.arrayBuffer()).subarray(0, 2_000_000);
              const sonuc = { tarih: gun, govde: bayt.toString("base64") };
              gazeteler.set(gun, sonuc);
              gazeteYok.delete(gun);
              if (gazeteler.size > 12) gazeteler.delete(gazeteler.keys().next().value);
              return yanit(res, 200, sonuc);
            }
            gazeteYok.set(gun, simdi());
          } catch {
            return yanit(res, 502, { kod: "gazete_okunamadi" });
          }
        }
        gun = new Date(new Date(`${gun}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
      }
      return yanit(res, 404, { kod: "gazete_yok" });
    }

    return false;
  }
  return { oranIstegi };
}

// A yönetici adds a büro, or completes one that is there (Ayarlar › Ofis). The page's own write rules stay closed: every
// row goes through here, and a calendar or a folder is bound only after Google itself confirms the office account reaches
// it. Whether it may be written is what Google answers, never what the page says. Nothing is deleted, in the database,
// in Drive or in a calendar: a büro is switched off, a replaced folder or calendar stays where it is.
import { klasorKimligi } from "./klasorBagla.mjs";
import { beklenenOzeti } from "./tabloDeposu.mjs";
import { BELGE_ROLLERI } from "./drive.mjs";

const KLASOR = "application/vnd.google-apps.folder";
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const TAKVIM = "https://www.googleapis.com/calendar/v3/calendars";
export const BURO_KLASORLERI = { muvekkil: "müvekkil kökü", sablon: "uygulama şablonları" };
const TAKVIM_ROLLERI = { durusma: "duruşma", gorev: "görev" };
/** The relay reads TAKVİMLER to row 50 and KLASÖRLER to row 200: a row past that would be bound to nothing. */
const SON_SATIR = { "TAKVİMLER": 50, "KLASÖRLER": 200, "BÜROLAR": 50 };
// "Büro" and "Müvekkil" are the other choices of "who paid"
const AYRILMIS = ["BURO", "MUVEKKIL", "HEPSI"];

const yazi = (v) => String(v ?? "").trim();
const buyuk = (v) => yazi(v).toLocaleUpperCase("tr-TR");
/** Headings and codes compared without Turkish dots and cedillas. */
const katla = (v) => buyuk(v).replace(/İ/g, "I").replace(/Ö/g, "O").replace(/Ü/g, "U").replace(/Ş/g, "S").replace(/Ç/g, "C").replace(/Ğ/g, "G");
const harf = (i) => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26)));
const kodlari = (hucre) => yazi(hucre).split(/[+;,]/).map((x) => x.trim()).filter(Boolean);

const don = (kod, ek = {}) => ({ ok: false, kod, ...ek });
const firlat = (kod, ek) => {
  throw don(kod, ek);
};

export function buroKur({ depo, iste, takvimIste, ortam, baglanti }) {
  const sar = async (is) => {
    try {
      return await is();
    } catch (e) {
      if (e && typeof e.kod === "string") return don(e.kod, e.neden ? { neden: e.neden } : {});
      throw e;
    }
  };

  /** One tab of the settings: its rows, where each heading stands, and the writes planned on it. */
  async function sekmeAl(ad, zorunlu) {
    const r = await depo.oku(ortam, baglanti, `'${ad}'`);
    if (!r.ok) firlat(r.kod);
    const satirlar = r.degerler[0] ?? [];
    const bas = (satirlar[0] ?? []).map(katla);
    const sutun = (a) => bas.indexOf(katla(a));
    if (zorunlu.some((a) => sutun(a) < 0)) firlat("sekme_yok");
    let genislik = bas.length;
    const yazimlar = new Map(); // "row:column" → value
    let bosSatir = satirlar.reduce((son, s, n) => (s.some((h) => yazi(h) !== "") ? n + 1 : son), 0);
    const s = {
      ad,
      satirlar,
      sutun,
      yazimlar,
      get genislik() {
        return genislik;
      },
      /** The column of this heading, added at the right edge when the tab does not have it yet. */
      sutunAc(a) {
        const i = bas.indexOf(katla(a));
        if (i >= 0) return i;
        bas.push(katla(a));
        yazimlar.set(`0:${genislik}`, a);
        return genislik++;
      },
      yeniSatir() {
        if (bosSatir + 1 > SON_SATIR[ad]) firlat("buro_dolu");
        return bosSatir++;
      },
      yaz(satir, i, deger) {
        if (i >= 0 && yazi(satirlar[satir]?.[i]) !== deger) yazimlar.set(`${satir}:${i}`, deger);
      },
      hucre(satir, i) {
        return i < 0 ? "" : yazi(yazimlar.get(`${satir}:${i}`) ?? satirlar[satir]?.[i]);
      },
    };
    return s;
  }

  /** Everything planned, in one write: the cells are read again right before it and their fingerprint goes with it. */
  async function yazHepsini(kim, sekmeler) {
    const yazimlar = sekmeler.flatMap((s) => [...s.yazimlar].map(([yer, deger]) => {
      const [satir, sutun] = yer.split(":").map(Number);
      return { aralik: `'${s.ad}'!${harf(sutun)}${satir + 1}`, degerler: [[deger]], sekme: s.ad, satir, sutun };
    }));
    if (!yazimlar.length) return;
    await izgaraAc(kim, sekmeler.filter((s) => s.yazimlar.size));
    const araliklar = yazimlar.map((x) => x.aralik);
    const okunan = await depo.okuCok(ortam, baglanti, araliklar);
    if (!okunan.ok) firlat(okunan.kod);
    // a new row is planned on a row that was empty: somebody else's row in the meantime refuses the whole write
    if (okunan.degerler.some((d, i) => yazi(d?.[0]?.[0]) !== yazi(sekmeler.find((s) => s.ad === yazimlar[i].sekme).satirlar[yazimlar[i].satir]?.[yazimlar[i].sutun]))) firlat("cakisma");
    const y = await depo.yazCok(ortam, baglanti, String(kim ?? ""), yazimlar.map(({ aralik, degerler }) => ({ aralik, degerler })), { r: araliklar, h: beklenenOzeti(okunan.degerler) });
    if (!y.ok) firlat(y.kod);
  }

  /** A tab that is too small for the planned cells is made larger first (rows and columns are only ever added). */
  async function izgaraAc(kim, sekmeler) {
    const b = await depo.bilgi(ortam, baglanti);
    if (!b.ok) firlat(b.kod);
    const istekler = [];
    for (const s of sekmeler) {
      const t = b.bilgi.sekmeler.find((x) => x.ad === s.ad);
      if (!t) firlat("sekme_yok");
      const yerler = [...s.yazimlar.keys()].map((k) => k.split(":").map(Number));
      const satir = Math.max(...yerler.map((x) => x[0])) + 1;
      const sutun = Math.max(...yerler.map((x) => x[1])) + 1;
      if (satir > t.satirSayisi) istekler.push({ appendDimension: { sheetId: t.sekmeId, dimension: "ROWS", length: satir - t.satirSayisi } });
      if (sutun > t.sutunSayisi) istekler.push({ appendDimension: { sheetId: t.sekmeId, dimension: "COLUMNS", length: sutun - t.sutunSayisi } });
    }
    if (!istekler.length) return;
    const y = await depo.duzenle(ortam, baglanti, String(kim ?? ""), istekler);
    if (!y.ok) firlat(y.kod);
  }

  // ---------- what Google says ----------

  async function takvimBilgisi(girdi) {
    const id = yazi(girdi);
    if (!/^[^\s/\\?#%]{1,200}@[A-Za-z0-9.-]{3,200}$/.test(id)) firlat("buro_takvim_adresi");
    // the list of a calendar's entries also names it and says what this account may do with it; nothing is written
    const y = await takvimIste(`${TAKVIM}/${encodeURIComponent(id)}/events?maxResults=1&fields=${encodeURIComponent("summary,accessRole")}`);
    if (y.status === 404 || y.status === 403) firlat("buro_takvim_bulunamadi");
    if (y.status !== 200) firlat(y.status === 401 ? "giris_yok" : "baglanti_yok");
    const g = await y.json();
    return { id, ad: yazi(g.summary).slice(0, 200) || id, yazilir: ["writer", "owner"].includes(g.accessRole) };
  }

  function dosyaOkuyucu() {
    const bellek = new Map();
    return async (id) => {
      if (!bellek.has(id)) {
        const y = await iste(`${DRIVE}/${encodeURIComponent(id)}?fields=${encodeURIComponent("name,mimeType,trashed,parents,capabilities(canAddChildren)")}&supportsAllDrives=true`);
        if (y.status !== 200 && y.status !== 404 && y.status !== 403) firlat(y.status === 401 ? "giris_yok" : "baglanti_yok");
        bellek.set(id, y.status === 200 ? await y.json() : null);
      }
      return bellek.get(id);
    };
  }
  async function ustleri(dosyaAl, id) {
    const out = [];
    let simdiki = (await dosyaAl(id))?.parents?.[0];
    for (let n = 0; n < 16 && simdiki; n++) {
      out.push(simdiki);
      simdiki = (await dosyaAl(simdiki))?.parents?.[0];
    }
    return out;
  }

  /** A folder that may become a büro's: living, not the drive's top, and neither inside the office's private folders nor around a bound one. */
  async function klasorBilgisi(girdi, tur, klasorler, kod) {
    const rol = BURO_KLASORLERI[tur];
    if (!rol) firlat("buro_klasor_turu");
    const id = klasorKimligi(girdi);
    if (!id) firlat("buro_klasor_adresi");
    const s = { rol: klasorler.sutun("ROL"), buro: klasorler.sutun("BÜRO"), id: klasorler.sutun("KLASÖR ID") };
    const bagli = klasorler.satirlar.slice(1).map((r) => ({ rol: yazi(r[s.rol]), buro: yazi(r[s.buro]), id: yazi(r[s.id]) })).filter((x) => x.id);
    // the same folder given again for the same place changes nothing and is welcome
    const ayni = bagli.filter((x) => x.id === id);
    if (ayni.some((x) => katla(x.rol) !== katla(rol) || katla(x.buro) !== katla(kod))) firlat("buro_klasor_bagli");
    const dosyaAl = dosyaOkuyucu();
    const f = await dosyaAl(id);
    if (!f) firlat("buro_klasor_yok");
    if (f.mimeType !== KLASOR) firlat("buro_klasor_degil");
    if (f.trashed) firlat("buro_klasor_copte");
    if (!(f.parents ?? []).length) firlat("buro_klasor_kok");
    if (!ayni.length) {
      const acikRol = (x) => BELGE_ROLLERI.some((r) => katla(r) === katla(x)) || (tur === "sablon" && katla(x) === katla("uygulama"));
      const yukari = await ustleri(dosyaAl, id);
      if (bagli.some((x) => !acikRol(x.rol) && yukari.includes(x.id))) firlat("buro_klasor_ozel");
      for (const x of bagli) if ((await ustleri(dosyaAl, x.id)).includes(id)) firlat("buro_klasor_kapsiyor");
    }
    return { id, ad: yazi(f.name).slice(0, 200), yazilir: f.capabilities?.canAddChildren === true };
  }

  const sekmeler = async () => ({
    buro: await sekmeAl("BÜROLAR", ["KOD", "AD", "RENK", "ANA BÜRO"]),
    takvim: await sekmeAl("TAKVİMLER", ["BÜRO", "ROL", "TAKVİM ID", "YAZMA"]),
    klasor: await sekmeAl("KLASÖRLER", ["ROL", "BÜRO", "KLASÖR ID", "YAZMA"]),
  });
  const anaSatir = (t) => {
    const i = t.satirlar.findIndex((r, n) => n > 0 && /^(E|EVET)$/.test(katla(r[t.sutun("ANA BÜRO")])));
    return i > 0 ? i : 1;
  };
  const buroSatiri = (t, kod) => t.satirlar.findIndex((r, n) => n > 0 && katla(r[t.sutun("KOD")]) === katla(kod));

  return {
    takvimDene: (id) => sar(async () => ({ ok: true, ...(await takvimBilgisi(id)) })),
    klasorDene: (adres, tur, kod) => sar(async () => {
      const t = await sekmeler();
      const { id: _id, ...f } = await klasorBilgisi(adres, tur, t.klasor, yazi(kod));
      return { ok: true, ...f };
    }),

    /**
     * { yeni, kod, ad, renk, durusma?, gorev?, muvekkil?, sablon?, klasorYazma?, kisiler? }: an empty or missing calendar or
     * folder leaves that place as it is. The main büro is not touched here.
     */
    kaydet: (kim, g) => sar(async () => {
      const t = await sekmeler();
      const yeni = g?.yeni === true;
      let kod = yazi(g?.kod);
      const ad = yazi(g?.ad).slice(0, 80);
      const renk = yazi(g?.renk).toLowerCase();
      let satir = buroSatiri(t.buro, kod);
      if (yeni) {
        kod = buyuk(kod);
        if (!/^[A-ZÇĞİÖŞÜ0-9]{2,8}$/.test(kod) || AYRILMIS.includes(katla(kod))) firlat("buro_kod_gecersiz");
        if (satir > 0) firlat("buro_kod_var");
        if (!ad) firlat("buro_ad_gerekli");
        if (!/^#[0-9a-f]{6}$/.test(renk)) firlat("buro_renk");
        satir = t.buro.yeniSatir();
        t.buro.yaz(satir, t.buro.sutun("KOD"), kod);
        t.buro.yaz(satir, t.buro.sutun("ANA BÜRO"), "Hayır");
      } else {
        if (satir < 1) firlat("buro_yok");
        if (satir === anaSatir(t.buro)) firlat("buro_ana");
        kod = yazi(t.buro.satirlar[satir][t.buro.sutun("KOD")]);
        if (renk && !/^#[0-9a-f]{6}$/.test(renk)) firlat("buro_renk");
      }
      if (ad) t.buro.yaz(satir, t.buro.sutun("AD"), ad);
      if (renk) t.buro.yaz(satir, t.buro.sutun("RENK"), renk);
      const klasorYazma = typeof g?.klasorYazma === "boolean" ? g.klasorYazma : yeni ? true : null;
      if (klasorYazma !== null) t.buro.yaz(satir, t.buro.sutunAc("KLASÖR YAZMA"), klasorYazma ? "VAR" : "YOK");

      const notlar = [];
      const ts = { buro: t.takvim.sutun("BÜRO"), rol: t.takvim.sutun("ROL"), id: t.takvim.sutun("TAKVİM ID"), yazma: t.takvim.sutun("YAZMA") };
      for (const [tur, rol] of Object.entries(TAKVIM_ROLLERI)) {
        if (!yazi(g?.[tur])) continue;
        const c = await takvimBilgisi(g[tur]).catch((e) => firlat(e.kod, { neden: tur }));
        const gorevMi = (x) => katla(x).includes("GOREV");
        let i = t.takvim.satirlar.findIndex((r, n) => n > 0 && katla(r[ts.buro]) === katla(kod) && gorevMi(r[ts.rol]) === (tur === "gorev"));
        if (i < 1) {
          i = t.takvim.yeniSatir();
          t.takvim.yaz(i, ts.buro, kod);
          t.takvim.yaz(i, ts.rol, rol);
        }
        // one calendar has one write rule: a second place for it takes the rule it already has
        const baska = [...t.takvim.satirlar.keys()].find((n) => n > 0 && n !== i && yazi(t.takvim.satirlar[n][ts.id]) === c.id);
        const yazilir = baska === undefined ? c.yazilir : katla(t.takvim.satirlar[baska][ts.yazma]) === "VAR";
        t.takvim.yaz(i, ts.id, c.id);
        t.takvim.yaz(i, ts.yazma, yazilir ? "VAR" : "YOK");
        if (!yazilir) notlar.push(`${tur}_salt_okunur`);
      }

      const ks = { rol: t.klasor.sutun("ROL"), buro: t.klasor.sutun("BÜRO"), id: t.klasor.sutun("KLASÖR ID"), ad: t.klasor.sutun("AD BAĞLANDIĞI ANDA"), yazma: t.klasor.sutun("YAZMA") };
      const verilen = [];
      for (const [tur, rol] of Object.entries(BURO_KLASORLERI)) {
        if (!yazi(g?.[tur])) continue;
        const f = await klasorBilgisi(g[tur], tur, t.klasor, kod).catch((e) => firlat(e.kod, { neden: tur }));
        if (verilen.includes(f.id)) firlat("buro_klasor_bagli", { neden: tur });
        verilen.push(f.id);
        let i = t.klasor.satirlar.findIndex((r, n) => n > 0 && katla(r[ks.buro]) === katla(kod) && katla(r[ks.rol]) === katla(rol));
        if (i < 1) {
          i = t.klasor.yeniSatir();
          t.klasor.yaz(i, ks.rol, rol);
          t.klasor.yaz(i, ks.buro, kod);
        }
        t.klasor.yaz(i, ks.id, f.id);
        t.klasor.yaz(i, ks.ad, f.ad);
        t.klasor.yaz(i, ks.yazma, f.yazilir ? "VAR" : "YOK");
        if (!f.yazilir) notlar.push(`${tur}_salt_okunur`);
      }

      const tum = [t.buro, t.takvim, t.klasor];
      const kisiler = Array.isArray(g?.kisiler) ? g.kisiler.map(katla) : [];
      if (kisiler.length) {
        const ekip = await sekmeAl("EKİP", ["KISA AD", "BÜRO"]);
        const anaKod = yazi(t.buro.satirlar[anaSatir(t.buro)]?.[t.buro.sutun("KOD")]);
        for (let n = 1; n < ekip.satirlar.length; n++) {
          if (!kisiler.includes(katla(ekip.satirlar[n][ekip.sutun("KISA AD")]))) continue;
          const eski = kodlari(ekip.satirlar[n][ekip.sutun("BÜRO")]);
          if (eski.some((k) => katla(k) === katla(kod))) continue;
          // a person with no büro written works in the main one: that stays when a second is added
          ekip.yaz(n, ekip.sutun("BÜRO"), [...(eski.length ? eski : [anaKod]), kod].filter(Boolean).join("+"));
        }
        tum.push(ekip);
      }
      await yazHepsini(kim, tum);
      return { ok: true, kod, notlar };
    }),

    /** Switches a büro off or on, or its folders' writing. The main büro is neither switched off nor made read-only. */
    anahtar: (kim, g) => sar(async () => {
      const t = await sekmeAl("BÜROLAR", ["KOD", "ANA BÜRO"]);
      const satir = buroSatiri(t, yazi(g?.kod));
      if (satir < 1) firlat("buro_yok");
      if (satir === anaSatir(t)) firlat("buro_ana");
      if (typeof g?.kapali === "boolean") t.yaz(satir, t.sutunAc("KAPALI"), g.kapali ? "Evet" : "Hayır");
      if (typeof g?.klasorYazma === "boolean") t.yaz(satir, t.sutunAc("KLASÖR YAZMA"), g.klasorYazma ? "VAR" : "YOK");
      await yazHepsini(kim, [t]);
      return { ok: true };
    }),
  };
}

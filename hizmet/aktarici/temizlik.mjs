// The one-time clean-up of the office's records before production use (docs/BAKIM.md §9b), agreed with the owner on
// 28.11.2026. It reads the untouched copy in `ortam/deneme`, builds the cleaned records and writes them into the
// folder `ortam/canli` AFTER the owner has emptied it by hand in Google Cloud. It removes nothing anywhere, never
// writes the source, refuses when the records differ from what was agreed, and counts as done only after the written
// folder was read back and found equal.

import { alanlarYaz, degerOku } from "./veritabani.mjs";
import { paketKarsilastir } from "./yedek.mjs";

/** `file role/tab` → the record numbers that go. Test records, shown to the owner one by one. */
export const SILINECEK = {
  "dosya/DAVALAR": ["D-9001", "D-9002", "D-9003"],
  "müvekkil/MÜVEKKİLLER": ["M-0289"],
  "duruşma/DURUŞMALAR": ["E-0112-kk"],
  "masraf:2026/MASRAF DEFTERİ": ["X-0745-kk"],
  "uygulama kayıtları/GÖREVLER": ["G-0074-kk", "G-0075-kk", "G-0076-kk"],
  "uygulama kayıtları/SÜRELER": ["E-0112-kk", "E-0113-kk", "E-0114-kk"],
  "uygulama kayıtları/BELGE KAYITLARI": ["BK-0002-kk", "BK-0003-kk"],
  "uygulama kayıtları/ÖZET": ["OZ-D-0347"],
  "uygulama kayıtları/ETKİNLİK": [
    ...[158, 162, 164, 165, 166, 167, 168, 169, 171, 172, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 191].map((n) => `H-0${n}-kk`),
    ...[411, 412, 413, 414].map((n) => `H-0${n}-7z`),
  ],
};

const TASINMIS_AD = /^KOPYA - /;
/** Is this tab left behind? Finished-hearing years (moved first), old client and helper pages, year grids. */
const atilirMi = (rol, ad) =>
  (rol === "duruşma" && /^BİTEN\b/.test(ad))
  || (rol.startsWith("masraf:") && ad !== "MASRAF DEFTERİ" && ad !== "SİLİNENLER")
  || (rol === "gelir" && /^\d{4}$/.test(ad));

const dur = (kod, ek = {}) => Object.assign(new Error(kod), { temizlik: { ok: false, kod, ...ek } });
const yazi = (v) => String(v ?? "").trim();
const dolu = (satir) => satir.some((h) => yazi(h) !== "");
const sutun = (hucre, ad) => (hucre[0] ?? []).findIndex((b) => yazi(b) === ad);
const sekme = (k, ad) => k.sekmeler.find((s) => s.ad === ad);
const kayitlarTutanMi = (s) => s.ad !== "SİLİNENLER" && s.ad !== "ETKİNLİK" && sutun(s.hucre, "KCD NO") >= 0;
const DENEME_NO = /^[DM]-9\d{3}$/;

/** The files the program really uses: the connection file and the ones its TABLOLAR tab names, with their roles. */
function kullanilanlar(dosyalar, baglantiId) {
  const bag = dosyalar.get(baglantiId);
  const t = bag && sekme(bag, "TABLOLAR");
  if (!t) throw dur("dosya_eksik", { dosya: "bağlantı" });
  const [r, d] = [sutun(t.hucre, "ROL"), sutun(t.hucre, "DOSYA ID")];
  const roller = new Map([[baglantiId, "bağlantı"]]);
  for (const satir of t.hucre.slice(1)) if (yazi(satir[d])) roller.set(yazi(satir[d]), yazi(satir[r]));
  for (const [id, rol] of roller) if (!dosyalar.has(id)) throw dur("dosya_eksik", { dosya: rol });
  return roller;
}

/** Pure: the cleaned files and what was done. Throws `.temizlik` and changes nothing when anything is not as agreed. */
export function temizle(dosyalar, baglantiId, liste = SILINECEK) {
  const roller = kullanilanlar(dosyalar, baglantiId);
  const kitaplar = new Map([...roller.keys()].map((id) => [id, structuredClone(dosyalar.get(id))]));
  const rapor = { silinen: [], tasinanDurusma: 0, atilanSekmeler: [], satirlar: [] };
  const gidenNolar = new Set(Object.entries(liste).filter(([k]) => !k.endsWith("/ETKİNLİK")).flatMap(([, v]) => v));

  // counters: the highest number ever given must not be given again (test numbers from 9000 up never count)
  const tavan = new Map();
  for (const [id, rol] of roller) {
    if (rol === "bağlantı") continue;
    for (const s of kitaplar.get(id).sekmeler) {
      const i = sutun(s.hucre, "KCD NO");
      if (i < 0 || s.ad === "SİLİNENLER") continue;
      for (const satir of s.hucre.slice(1)) {
        const m = /^(\p{Lu}{1,2})-(\d{4})(?:-[a-z0-9]+)?$/u.exec(yazi(satir[i]));
        if (m && Number(m[2]) < 9000) tavan.set(m[1], Math.max(tavan.get(m[1]) ?? 0, Number(m[2])));
      }
    }
  }

  // the agreed records, each exactly once
  for (const [anahtar, numaralar] of Object.entries(liste)) {
    const [rol, ad] = [anahtar.slice(0, anahtar.indexOf("/")), anahtar.slice(anahtar.indexOf("/") + 1)];
    const id = [...roller].find(([, r]) => r === rol)?.[0];
    const s = id && sekme(kitaplar.get(id), ad);
    if (!s) throw dur("kayit_bulunamadi", { yer: anahtar });
    const i = sutun(s.hucre, "KCD NO");
    const adet = new Map(numaralar.map((n) => [n, 0]));
    s.hucre = s.hucre.filter((satir, sira) => {
      const no = yazi(satir[i]);
      if (sira === 0 || !adet.has(no)) return true;
      adet.set(no, adet.get(no) + 1);
      return false;
    });
    for (const [no, n] of adet) {
      if (n === 0) throw dur("kayit_bulunamadi", { yer: anahtar, no });
      if (n > 1) throw dur("kayit_tekrar", { yer: anahtar, no });
      rapor.silinen.push(no);
    }
  }

  // nothing left that is test data by the program's own rule, and nothing left tied to a record that goes
  for (const [id, rol] of roller) {
    if (rol === "bağlantı") continue;
    for (const s of kitaplar.get(id).sekmeler) {
      if (atilirMi(rol, s.ad) && !/^BİTEN\b/.test(s.ad)) continue;
      const i = sutun(s.hucre, "KCD NO");
      for (const satir of s.hucre.slice(1)) {
        if (kayitlarTutanMi(s)) {
          const deneme = satir.some((h, j) => DENEME_NO.test(yazi(h)) || (/^(BÜRO|OFİS)$/.test(yazi(s.hucre[0][j])) && yazi(h) === "DENEME"));
          if (deneme) throw dur("listede_olmayan_deneme", { yer: s.ad, no: yazi(satir[i]) });
          const bagli = satir.flatMap((h) => yazi(h).match(/\b[DM]-\d{4}\b/g) ?? []).find((n) => gidenNolar.has(n));
          if (bagli) throw dur("silinene_baglanti", { yer: s.ad, no: yazi(satir[i]), bagli });
        }
        if (s.ad === "ETKİNLİK") {
          const k = yazi(satir[sutun(s.hucre, "KAYIT")]);
          if (gidenNolar.has(k)) throw dur("listede_olmayan_deneme", { yer: s.ad, no: yazi(satir[i]) });
        }
      }
    }
  }

  // one hearing list: every finished year joins DURUŞMALAR, column by column
  for (const [id, rol] of roller) {
    if (rol !== "duruşma") continue;
    const k = kitaplar.get(id);
    const ana = sekme(k, "DURUŞMALAR");
    if (!ana) throw dur("dosya_eksik", { dosya: "DURUŞMALAR" });
    const basliklar = ana.hucre[0].map(yazi);
    while (ana.hucre.length > 1 && !dolu(ana.hucre.at(-1))) ana.hucre.pop();
    for (const s of k.sekmeler.filter((x) => /^BİTEN\b/.test(x.ad))) {
      for (const satir of s.hucre.slice(1).filter(dolu)) {
        const yeni = basliklar.map(() => "");
        satir.forEach((h, j) => {
          if (yazi(h) === "") return;
          const hedef = yazi(s.hucre[0][j]) === "" ? -1 : basliklar.indexOf(yazi(s.hucre[0][j]));
          if (hedef < 0) throw dur("sutun_uymuyor", { yer: s.ad, sutun: yazi(s.hucre[0][j]) });
          yeni[hedef] = h;
        });
        ana.hucre.push(yeni);
        rapor.tasinanDurusma++;
      }
    }
    ana.satir = Math.max(ana.satir, ana.hucre.length + 100);
  }

  // plain file names, and the old pages stay behind
  const atilan = new Set();
  for (const [id, rol] of roller) {
    const k = kitaplar.get(id);
    k.ad = k.ad.replace(TASINMIS_AD, "");
    for (const s of k.sekmeler.filter((x) => atilirMi(rol, x.ad))) {
      atilan.add(`${rol}/${s.ad}`);
      rapor.atilanSekmeler.push(s.ad);
    }
    k.sekmeler = k.sekmeler.filter((s) => !atilirMi(rol, s.ad)).map((s, sira) => ({ ...s, sira }));
  }

  // the settings follow: no line for a tab that is gone, no calendar line without a calendar, counters never lower
  const bag = kitaplar.get(baglantiId);
  const sk = sekme(bag, "SEKMELER");
  if (sk) {
    const [r, a] = [sutun(sk.hucre, "DOSYA ROL"), sutun(sk.hucre, "AD")];
    sk.hucre = sk.hucre.filter((satir, i) => i === 0 || !atilan.has(`${yazi(satir[r])}/${yazi(satir[a])}`));
  }
  const tk = sekme(bag, "TAKVİMLER");
  if (tk) {
    const c = sutun(tk.hucre, "TAKVİM ID");
    tk.hucre = tk.hucre.filter((satir, i) => i === 0 || yazi(satir[c]) !== "");
  }
  const nk = sekme(bag, "NUMARALAR");
  if (nk) {
    const [t, v] = [sutun(nk.hucre, "TÜR"), sutun(nk.hucre, "TAVAN")];
    for (const satir of nk.hucre.slice(1)) {
      const en = tavan.get(yazi(satir[t]));
      if (en !== undefined && en > Number(satir[v] || 0)) satir[v] = typeof satir[v] === "string" ? String(en) : en;
    }
  }

  for (const k of kitaplar.values()) for (const s of k.sekmeler) rapor.satirlar.push({ dosya: k.ad, sekme: s.ad, satir: Math.max(0, s.hucre.filter(dolu).length - 1) });
  return { kitaplar, rapor };
}

const PARTI = 200;
const PARTI_BAYT = 4_000_000;

export function temizlik({ depo, kapi, baglanti, liste = SILINECEK, kaynak = "deneme", hedef = "canli" }) {
  const don = (kod, ek = {}) => ({ ok: false, kod, ...ek });
  const at = (s) => {
    if (!s.ok) throw dur(s.kod);
    return s;
  };

  /** Every document of one collection of a folder, id → fields. */
  async function belgeler(ortam, ad) {
    const cikti = new Map();
    let sayfa = "";
    do {
      const s = at(await kapi.belge(`ortam/${ortam}/${ad}?pageSize=100${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`));
      if (s.yok) break;
      for (const b of s.belge.documents ?? []) cikti.set(b.name.slice(b.name.lastIndexOf("/") + 1), b.fields ?? {});
      sayfa = s.belge.nextPageToken ?? "";
    } while (sayfa);
    return cikti;
  }
  const isaret = async () => {
    const s = at(await kapi.belge(`ortam/${hedef}/tabloDurum/temizlik`));
    return s.yok ? null : degerOku(s.belge.fields?.durum);
  };
  async function yaz(yazilar, yalnizYoksa = true) {
    const y = await kapi.yazdir((kok) => yazilar.map(([yol, fields]) => ({ update: { name: `${kok}/ortam/${hedef}/${yol}`, fields }, ...(yalnizYoksa ? { currentDocument: { exists: false } } : {}) })));
    if (!y.ok) throw dur(y.kod);
  }

  const sar = async (is) => {
    try {
      return await is();
    } catch (e) {
      if (e?.temizlik) return e.temizlik;
      const kod = e?.tablo?.kod;
      if (kod) return don(kod);
      throw e;
    }
  };
  const secilen = (anlik, kitaplar) => new Map([...anlik].filter(([id]) => kitaplar.has(id)));

  return {
    /** Changes nothing: what the clean-up would do, and how the live folder stands against the source. */
    onizle: () => sar(async () => {
      const asil = await depo.anlik(kaynak);
      const { kitaplar, rapor } = temizle(asil, baglanti, liste);
      const canli = await depo.anlik(hedef);
      if (canli.size === 0) return { ok: true, hedef: "bos", rapor };
      const [a, b] = [secilen(asil, kitaplar), secilen(canli, kitaplar)];
      const fark = paketKarsilastir(a, b) ?? paketKarsilastir(b, a);
      return { ok: true, hedef: fark ? "farkli" : "ayni", ...(fark ? { fark: `${fark.dosya} › ${fark.sekme}` } : {}), rapor };
    }),

    uygula: (kim) => sar(async () => {
      if ((await depo.bakimOku(kaynak)).acik !== true) return don("bakim_gerekli");
      const durum = await isaret();
      if (durum === "tamam") return don("hedef_dolu");
      if (durum !== "suruyor") {
        for (const ad of ["tablo", "tabloDosya", "gecmis"]) if ((await belgeler(hedef, ad)).size > 0) return don("hedef_dolu");
      }
      const { kitaplar, rapor } = temizle(await depo.anlik(kaynak), baglanti, liste);
      await yaz([["tabloDurum/temizlik", alanlarYaz({ durum: "suruyor", kim: String(kim ?? "") })]], false);
      // the version counter starts well above the source's: no page or server copy takes the old records for these
      const sayac = at(await kapi.belge(`ortam/${hedef}/tabloDurum/surum`));
      if (sayac.yok) {
        const eski = at(await kapi.belge(`ortam/${kaynak}/tabloDurum/surum`));
        await yaz([["tabloDurum/surum", alanlarYaz({ n: Number(degerOku(eski.belge?.fields?.n) ?? 0) + 100 })]]);
      }
      const bakim = await depo.bakimAyarla(hedef, kim, true, "elle");
      if (!bakim.ok) return don(bakim.kod);
      // the history and the backup notes come along as they lie
      const [gecmis, varOlan] = [await belgeler(kaynak, "gecmis"), await belgeler(hedef, "gecmis")];
      let parti = [];
      let bayt = 0;
      for (const [id, fields] of gecmis) {
        if (varOlan.has(id)) continue;
        const boy = Buffer.byteLength(JSON.stringify(fields)) + 400;
        if (parti.length && (parti.length >= PARTI || bayt + boy > PARTI_BAYT)) {
          await yaz(parti);
          [parti, bayt] = [[], 0];
        }
        parti.push([`gecmis/${id}`, fields]);
        bayt += boy;
      }
      if (parti.length) await yaz(parti);
      const notlar = await belgeler(kaynak, "tabloDurum");
      const yedekNotu = [...notlar].filter(([id]) => !["surum", "bakim", "temizlik"].includes(id));
      if (yedekNotu.length) await yaz(yedekNotu.map(([id, fields]) => [`tabloDurum/${id}`, fields]), false);

      const y = await depo.geriYaz(hedef, kim, kitaplar);
      if (!y.ok) return don(y.kod);
      const sonuc = await depo.anlik(hedef);
      const adlar = [...kitaplar].every(([id, k]) => sonuc.get(id)?.ad === k.ad);
      if (!adlar || sonuc.size !== kitaplar.size || paketKarsilastir(kitaplar, sonuc) || paketKarsilastir(sonuc, kitaplar)) return don("dogrulanamadi");
      await yaz([["tabloDurum/temizlik", alanlarYaz({ durum: "tamam", kim: String(kim ?? "") })]], false);
      return { ok: true, rapor };
    }),
  };
}

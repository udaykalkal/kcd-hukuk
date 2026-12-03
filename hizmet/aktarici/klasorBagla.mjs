// A yönetici links the program's own Drive folders again (backups, templates, UYAP incoming, work without a file) when
// one was moved, trashed or removed. Only these four, only to a living folder inside the program's own folder, and only
// the folder's id and name are written. Nothing in Drive is changed.
import { beklenenOzeti } from "./tabloDeposu.mjs";

export const BAGLANABILIR = ["yedekler", "uygulama şablonları", "UYAP gelen", "dosyasız çalışmalar"];

const KLASOR = "application/vnd.google-apps.folder";
const DRIVE = "https://www.googleapis.com/drive/v3/files";

const yazi = (v) => String(v ?? "").trim();
const kucuk = (v) => yazi(v).toLocaleLowerCase("tr-TR");
const buyuk = (v) => yazi(v).toLocaleUpperCase("tr-TR");
const harf = (i) => String.fromCharCode(65 + i);

/** The id in a Drive folder link, or a bare id; null for anything else. */
export function klasorKimligi(girdi) {
  const s = yazi(girdi);
  const bag = /^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{12,})(?:[?#].*)?$/.exec(s);
  if (bag) return bag[1];
  return /^[A-Za-z0-9_-]{12,}$/.test(s) ? s : null;
}

export function klasorBagla({ depo, iste, ortam, baglanti }) {
  const don = (kod) => ({ ok: false, kod });

  async function sekme(ad) {
    const r = await depo.oku(ortam, baglanti, `'${ad}'`);
    if (!r.ok) throw don(r.kod);
    return r.degerler[0] ?? [];
  }
  async function klasorSekmesi() {
    const satirlar = await sekme("KLASÖRLER");
    const bas = (satirlar[0] ?? []).map(buyuk);
    const sutun = (ad) => bas.indexOf(ad);
    const s = { rol: sutun("ROL"), buro: sutun("BÜRO"), id: sutun("KLASÖR ID"), ad: sutun("AD BAĞLANDIĞI ANDA"), yazma: sutun("YAZMA") };
    if (s.rol < 0 || s.buro < 0 || s.id < 0) throw don("sekme_yok");
    const uygulama = satirlar.slice(1).find((r) => kucuk(r[s.rol]) === "uygulama");
    if (!uygulama || !yazi(uygulama[s.id])) throw don("uygulama_klasoru_yok");
    const buro = yazi(uygulama[s.buro]);
    const satirNo = (rol) => satirlar.findIndex((r, i) => i > 0 && kucuk(r[s.rol]) === kucuk(rol) && buyuk(r[s.buro]) === buyuk(buro));
    return { satirlar, s, buro, uygulamaId: yazi(uygulama[s.id]), satirNo, genislik: bas.length };
  }
  async function bilgi(id) {
    const y = await iste(`${DRIVE}/${encodeURIComponent(id)}?fields=${encodeURIComponent("name,mimeType,trashed,parents")}&supportsAllDrives=true`);
    if (y.status === 404) return null;
    if (y.status !== 200) throw don(y.status === 401 ? "giris_yok" : "baglanti_yok");
    return y.json();
  }
  const sar = async (is) => {
    try {
      return await is();
    } catch (e) {
      if (e && typeof e.kod === "string") return don(e.kod);
      throw e;
    }
  };

  return {
    /** How each of the program's folders stands: tamam, copte, yok or bagli_degil. */
    liste: () => sar(async () => {
      const k = await klasorSekmesi();
      const klasorler = [];
      for (const rol of BAGLANABILIR) {
        const i = k.satirNo(rol);
        const id = i > 0 ? yazi(k.satirlar[i][k.s.id]) : "";
        if (!id) {
          klasorler.push({ rol, ad: "", durum: "bagli_degil" });
          continue;
        }
        const f = await bilgi(id);
        klasorler.push({ rol, ad: f?.name ?? yazi(k.satirlar[i][k.s.ad]), durum: !f ? "yok" : f.trashed ? "copte" : "tamam" });
      }
      return { ok: true, klasorler };
    }),

    bagla: (kim, rol, adres) => sar(async () => {
      if (!BAGLANABILIR.includes(rol)) return don("rol_gecersiz");
      const id = klasorKimligi(adres);
      if (!id) return don("adres_gecersiz");
      const k = await klasorSekmesi();
      const f = await bilgi(id);
      if (!f) return don("klasor_yok");
      if (f.mimeType !== KLASOR) return don("klasor_degil");
      if (f.trashed) return don("klasor_copte");
      if (id === k.uygulamaId || !(f.parents ?? []).includes(k.uygulamaId)) return don("klasor_disarida");
      const ad = yazi(f.name).slice(0, 200);
      const yazimlar = [];
      const i = k.satirNo(rol);
      const hucre = (sutun, satir, deger) => yazimlar.push({ aralik: `'KLASÖRLER'!${harf(sutun)}${satir + 1}`, degerler: [[deger]] });
      if (i > 0) {
        hucre(k.s.id, i, id);
        if (k.s.ad >= 0) hucre(k.s.ad, i, ad);
        if (k.s.yazma >= 0 && !yazi(k.satirlar[i][k.s.yazma])) hucre(k.s.yazma, i, "VAR");
      } else {
        const bos = k.satirlar.reduce((son, r, n) => (r.some((h) => yazi(h) !== "") ? n + 1 : son), 0);
        const satir = Array.from({ length: k.genislik }, () => "");
        satir[k.s.rol] = rol;
        satir[k.s.buro] = k.buro;
        satir[k.s.id] = id;
        if (k.s.ad >= 0) satir[k.s.ad] = ad;
        if (k.s.yazma >= 0) satir[k.s.yazma] = "VAR";
        yazimlar.push({ aralik: `'KLASÖRLER'!A${bos + 1}:${harf(k.genislik - 1)}${bos + 1}`, degerler: [satir] });
      }
      // the page reads the place for work without a file from the settings
      if (rol === "dosyasız çalışmalar") {
        const ayarlar = await sekme("AYARLAR");
        const n = ayarlar.findIndex((r) => yazi(r[0]) === "driveYerleri");
        let eski = {};
        try {
          eski = n >= 0 ? JSON.parse(yazi(ayarlar[n][1]) || "{}") : {};
        } catch {
          eski = {};
        }
        const satir = n >= 0 ? n + 1 : ayarlar.length + 1;
        const deger = JSON.stringify({ ...eski, dosyasiz: id });
        yazimlar.push(n >= 0 ? { aralik: `'AYARLAR'!B${satir}`, degerler: [[deger]] } : { aralik: `'AYARLAR'!A${satir}:B${satir}`, degerler: [["driveYerleri", deger]] });
      }
      // R-21: the cells are read right before the write and their fingerprint goes with it, so a row somebody changed in between is never overwritten
      const araliklar = yazimlar.map((x) => x.aralik);
      const okunan = await depo.okuCok(ortam, baglanti, araliklar);
      if (!okunan.ok) return don(okunan.kod);
      const y = await depo.yazCok(ortam, baglanti, String(kim ?? ""), yazimlar, { r: araliklar, h: beklenenOzeti(okunan.degerler) });
      return y.ok ? { ok: true, ad } : don(y.kod);
    }),
  };
}

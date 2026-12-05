// KCD aktarıcı: the drafts of a case (2.29). A signed-in member of the office saves their OWN draft (the writer is who is
// signed in, never what the page says), reads any case draft, and sees others' only while they are not archived. A save
// names the version it started from. Nothing here removes a record. No draft text, name or case is written to the log.
import { OFIS_ORTAMI } from "./veritabani.mjs";
import { TASLAK_KIMLIGI } from "./koruma.mjs";
import { yanitDurumu } from "./tabloDeposu.mjs";
import { kucuk } from "./oturum.mjs";

const KOK = "/aktarici";
const LISTE = `${KOK}/taslaklar`;
const BIR = `${KOK}/taslak/`;

export function taslakKur({ tabloDepo, yanit, govdeOku, simdi }) {
  /** One call: answers the draft routes, or `false` when the path is not theirs. */
  async function taslakIstegi({ req, res, yol, kisi, a }) {
    if (yol !== LISTE && !yol.startsWith(BIR)) return false;
    if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
    const yontem = req.method ?? "GET";
    const ortam = a.dbOrtam ?? OFIS_ORTAMI;
    const ben = kucuk(kisi);
    const hata = (s) => yanit(res, yanitDurumu(s.kod), { kod: s.kod, ...(s.surum !== undefined ? { surum: s.surum, guncel: s.guncel } : {}) });
    if (yol === LISTE) {
      if (yontem !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
      const s = await tabloDepo.taslakListe(ortam);
      if (!s.ok) return hata(s);
      return yanit(res, 200, { taslaklar: s.taslaklar.filter((t) => t.sahip === ben || !t.arsiv) });
    }
    const id = yol.slice(BIR.length);
    if (!TASLAK_KIMLIGI.test(id)) return yanit(res, 400, { kod: "istek_bozuk" });
    if (yontem === "GET") {
      const s = await tabloDepo.taslakOku(ortam, id);
      if (!s.ok) return hata(s);
      if (s.kayit.arsiv && s.kayit.sahip !== ben) return yanit(res, 404, { kod: "taslak_yok" });
      return yanit(res, 200, { id, ...s.kayit });
    }
    if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
    let g = null;
    try {
      const govde = await govdeOku(req);
      // judged before it is parsed: a draft is far below this
      if (govde.length <= 2_000_000) g = JSON.parse(govde.toString("utf8"));
    } catch {
      /* refused below */
    }
    if (!g || typeof g !== "object") return yanit(res, 400, { kod: "istek_bozuk" });
    // the page says whose draft this is: if another person signed in meanwhile (another tab), it must not become theirs
    if (g.beklenen !== undefined && kucuk(String(g.beklenen)) !== ben) return yanit(res, 403, { kod: "taslak_baskasinin" });
    const veri = { sahip: ben, dosyaNo: g.dosyaNo, ad: g.ad, guncel: new Date(simdi()).toISOString(), arsiv: g.arsiv === true, kayit: g.kayit };
    const s = await tabloDepo.taslakYaz(ortam, id, veri, g.taban);
    return s.ok ? yanit(res, 200, { surum: s.surum, guncel: s.guncel }) : hata(s);
  }
  return { taslakIstegi };
}

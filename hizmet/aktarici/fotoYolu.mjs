// KCD aktarıcı: the team photo door (17-S-05, contract C-foto). GET /aktarici/foto/<id> gives the picture kept in its own record
// to a signed-in member of this office, as bytes with their content type. Read only: nothing here writes a record.
import { OFIS_ORTAMI } from "./veritabani.mjs";
import { FOTO_KIMLIGI, fotoCoz } from "./koruma.mjs";
import { yanitDurumu } from "./tabloDeposu.mjs";

const KOK = "/aktarici";
const ON = `${KOK}/foto/`;

/** What the photo door needs from the relay: the table store and the JSON answer helper. */
export function fotoKur({ tabloDepo, yanit }) {
  /** One call: answers the photo route, or `false` when the path is not its. */
  async function fotoIstegi({ req, res, yol, kisi, a }) {
    if (yol !== `${KOK}/foto` && !yol.startsWith(ON)) return false;
    // like its neighbours: sign-in first, then the method, then the id
    if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
    if ((req.method ?? "GET") !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
    let id = "";
    try {
      id = decodeURIComponent(yol.slice(ON.length));
    } catch {
      /* an id that does not decode is no id */
    }
    if (!FOTO_KIMLIGI.test(id)) return yanit(res, 404, { kod: "foto_yok" });
    // this office's own database only: the environment the relay is set to, as every table route
    const s = await tabloDepo.fotoOku(a.dbOrtam ?? OFIS_ORTAMI, id);
    if (!s.ok) return yanit(res, s.kod === "foto_yok" ? 404 : yanitDurumu(s.kod), { kod: s.kod });
    const r = fotoCoz(s.foto);
    if (!r) return yanit(res, 404, { kod: "foto_yok" });
    res.writeHead(200, { "content-type": r.tur, "content-length": String(r.bayt.length), "cache-control": "private, max-age=300" });
    return void res.end(r.bayt);
  }
  return { fotoIstegi };
}

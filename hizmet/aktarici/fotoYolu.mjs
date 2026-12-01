// KCD aktarıcı: the team photo door (contract C-foto). GET /aktarici/foto/<id> (17-S-05) gives the picture kept in its own record
// to a signed-in member of this office, as bytes with their content type.
// 19-S-05, the writer: a picture that arrives in a write of the team table is stored as its own record and the cell gets `foto:<id>`
// (`fotoDonustur`), and an administrator's POST /aktarici/foto/tasi moves the pictures that still sit inside the team rows, one by one.
// Nothing here removes a record or a cell value without its replacement being read back first.
import { createHash } from "node:crypto";
import { OFIS_ORTAMI } from "./veritabani.mjs";
import { FOTO_KIMLIGI, fotoCoz } from "./koruma.mjs";
import { beklenenOzeti, yanitDurumu } from "./tabloDeposu.mjs";
import { olay } from "./oturum.mjs";

const KOK = "/aktarici";
const ON = `${KOK}/foto/`;
const TASI = `${KOK}/foto/tasi`;
const EKIP_SATIR = 1000;
const katla = (x) => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toUpperCase().trim();
const ekipSekmesiMi = (aralik) => {
  const i = typeof aralik === "string" ? aralik.lastIndexOf("!") : -1;
  return i > 0 && katla(aralik.slice(0, i).replace(/^'|'$/g, "")) === "EKIP";
};
/** The same picture always gets the same id, so a move that is run again (or two people with one picture) finds its record instead of making another. */
export const fotoKimligiYap = (foto) => `f${createHash("sha256").update(foto).digest("hex").slice(0, 30)}`;
const sutunHarfi = (i) => String.fromCharCode(65 + i);

/** What the photo door needs from the relay: the table store and the JSON answer helper. */
export function fotoKur({ tabloDepo, yanit, govdeOku = null, yoneticiMi = () => false }) {
  /**
   * A write into the team table: every picture in it (a data URL) becomes its own record and the value becomes `foto:<id>`. Runs after the
   * write has been judged allowed. The record is stored and read back BEFORE the write goes on; one that fails stops the whole write.
   * Returns { ok: true, yazimlar } (the same array when there was no picture) or { ok: false, kod }.
   */
  async function fotoDonustur({ ortam, dosya, yazimlar, baglanti }) {
    if (dosya !== baglanti) return { ok: true, yazimlar };
    const cikti = [];
    for (const y of yazimlar) {
      if (!y || !ekipSekmesiMi(y.aralik) || !Array.isArray(y.degerler)) {
        cikti.push(y);
        continue;
      }
      const degerler = [];
      for (const satir of y.degerler) {
        const yeni = [];
        for (const h of Array.isArray(satir) ? satir : []) {
          if (typeof h === "string" && fotoCoz(h)) {
            const id = fotoKimligiYap(h);
            const k = await tabloDepo.fotoYaz(ortam, id, h);
            if (!k.ok) return { ok: false, kod: k.kod };
            yeni.push(`foto:${id}`);
          } else yeni.push(h);
        }
        degerler.push(Array.isArray(satir) ? yeni : satir);
      }
      cikti.push({ ...y, degerler });
    }
    return { ok: true, yazimlar: cikti };
  }

  /**
   * The administrator's move (19-S-05): the pictures that still sit inside the team rows go to their own records, one row at a time. For
   * each: the record is stored and read back; the row is changed only if the cell still holds what was read (a guard on that one cell), and
   * only then. A row that fails is left as it was and reported; running it again continues where it stopped. `tasi` false only counts.
   */
  async function fotolariTasi({ ortam, baglanti, kim, tasi }) {
    const oku = async (aralik) => {
      const r = await tabloDepo.okuCok(ortam, baglanti, [aralik]);
      if (!r.ok) throw { kod: r.kod };
      return r;
    };
    const t = await oku(`'EKİP'!A1:Z${EKIP_SATIR}`);
    const satirlar = t.degerler?.[0] ?? [];
    const baslik = (satirlar[0] ?? []).map(katla);
    const sutun = baslik.findIndex((x) => x === "FOTOGRAF" || x === "FOTO");
    if (sutun < 0) throw { kod: "foto_sutunu_yok" };
    const bulunan = [];
    let gecersiz = 0;
    for (let i = 1; i < satirlar.length; i++) {
      const v = satirlar[i]?.[sutun];
      if (typeof v !== "string" || !/^data:/i.test(v)) continue;
      if (fotoCoz(v)) bulunan.push({ satir: i + 1, deger: v });
      else gecersiz++;
    }
    if (!tasi) return { ok: true, bulunan: bulunan.length, gecersiz, tasinan: 0, atlanan: 0, hatalar: [] };
    let tasinan = 0;
    let atlanan = 0;
    const hatalar = [];
    for (const { satir, deger } of bulunan) {
      const aralik = `'EKİP'!${sutunHarfi(sutun)}${satir}`;
      try {
        const id = fotoKimligiYap(deger);
        const k = await tabloDepo.fotoYaz(ortam, id, deger);
        if (!k.ok) throw { kod: k.kod };
        // the row is changed only if its cell still holds the picture that was stored, and only after the record could be read back
        const simdi = await oku(aralik);
        if (simdi.degerler?.[0]?.[0]?.[0] !== deger) {
          atlanan++;
          continue;
        }
        const y = await tabloDepo.yazCok(ortam, baglanti, kim, [{ aralik, degerler: [[`foto:${id}`]] }], { r: [aralik], h: beklenenOzeti(simdi.degerler) });
        if (!y.ok) {
          if (y.kod === "cakisma") atlanan++;
          else if (y.kod === "bakimda") throw { kod: "bakimda", dur: true };
          else throw { kod: y.kod };
        } else tasinan++;
      } catch (e) {
        hatalar.push({ satir, kod: e?.kod ?? "ulasilamadi" });
        if (e?.dur) break; // writing is frozen: the rest would only fail the same way
      }
    }
    return { ok: true, bulunan: bulunan.length, gecersiz, tasinan, atlanan, hatalar };
  }

  /** One call: answers the photo routes, or `false` when the path is not theirs. */
  async function fotoIstegi({ req, res, yol, kisi, a }) {
    if (yol === TASI) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      if (!a.baglanti || !govdeOku) return yanit(res, 409, { kod: "baglanti_yok" });
      let g = {};
      try {
        g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
      } catch {
        return yanit(res, 400, { kod: "istek_bozuk" });
      }
      try {
        const s = await fotolariTasi({ ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti, kim: kisi, tasi: g?.tasi === true });
        if (g?.tasi === true) olay("foto_tasi", kisi, { tasinan: s.tasinan, atlanan: s.atlanan, hatali: s.hatalar.length });
        return yanit(res, 200, s);
      } catch (e) {
        const kod = typeof e?.kod === "string" ? e.kod : "ulasilamadi";
        return yanit(res, yanitDurumu(kod), { kod });
      }
    }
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
  return { fotoIstegi, fotoDonustur, fotolariTasi };
}

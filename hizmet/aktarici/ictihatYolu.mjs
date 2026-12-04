// KCD aktarıcı: the case-law proxy. One machine of the office holds the decisions; this is its only door. Members search and read
// and add a decision; only the yönetici withdraws one or loads a source; the machine is switched on and off by hand
// (ictihatUyku.mjs). Moved out of aktarici.mjs unchanged (17-S-01).
import { ictihatUyku } from "./ictihatUyku.mjs";
import { olay } from "./oturum.mjs";
import { DOSYA_SINIRI } from "./drive.mjs";
import { DIS_CAGRI_SURESI, sureli } from "./sure.mjs";

const KOK = "/aktarici";
/** The most results a search may skip (the machine holds the same number: hizmet/ictihat/ictihat.py ATLA_AZAMI). */
export const ATLA_AZAMI = 500;

/** What the case-law door needs from the relay: the way out, the limits, the answer helpers and the two readers of a file's text. */
export function ictihatKur({ getir, sure = DIS_CAGRI_SURESI, kota, yanit, govdeOku, yoneticiMi, metinOku, yuklemedenMetin }) {
  const uyku = ictihatUyku({ getir });
  /** One call: answers the case-law routes, or `false` when the path is not theirs. */
  async function ictihatIstegi({ req, res, u, yol, kisi, a }) {
    // ---- case-law search: one machine of the office holds the decisions; this is its only door ----
    if (yol.startsWith(`${KOK}/ictihat/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const taban = (process.env.KCD_ICTIHAT_ADRES ?? a.ictihatAdres ?? "").replace(/\/$/, "");
      const anahtar = process.env.KCD_ICTIHAT_ANAHTARI ?? a.ictihatAnahtari ?? "";
      if (!taban || !anahtar) return yanit(res, 503, { kod: "ictihat_yok" });
      // the machine is switched ON and OFF by hand (ictihatUyku.mjs): the heartbeat and `makine` only report; only a person's
      // press on `makine/ac` or `makine/kapat` starts or stops it. Nothing else here ever touches the machine.
      if (yol === `${KOK}/ictihat/uyan`) {
        if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
        return yanit(res, 200, await uyku.durum({ taban, anahtar }));
      }
      if (yol === `${KOK}/ictihat/makine`) {
        if ((req.method ?? "GET") !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
        return yanit(res, 200, await uyku.durum({ taban, anahtar }));
      }
      if (yol === `${KOK}/ictihat/makine/ac` || yol === `${KOK}/ictihat/makine/kapat`) {
        if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
        // audit R-05: stopping the machine under people who search is the yönetici's; starting it is any member's, a few times each
        if (yol.endsWith("/kapat")) {
          if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          olay("makine_kapat", kisi, {});
          return yanit(res, 200, await uyku.durdur({ taban, anahtar }));
        }
        const acIzni = kota.makineAcIzni(kisi);
        if (!acIzni.ok) {
          olay("kota_red", kisi, { kod: acIzni.kod });
          return yanit(res, acIzni.durum, { kod: acIzni.kod, bekle: acIzni.bekle });
        }
        olay("makine_ac", kisi, {});
        return yanit(res, 200, await uyku.ac({ taban, anahtar }));
      }
      const uc = yol.slice(`${KOK}/ictihat`.length);
      const yontem = req.method ?? "GET";
      // members search and read; which sources are loaded is the owner's business
      const okuma = yontem === "GET" && ["/ara", "/karar", "/durum", "/kaynaklar"].includes(uc);
      // any member adds a decision (the relay reads a file's text and records who); only the yönetici withdraws one, loads or updates a source
      const ekleme = yontem === "POST" && uc === "/karar";
      const yonetim = yontem === "POST" && (["/indir", "/kaldir", "/guncelle"].includes(uc) || /^\/karar\/[A-Za-z0-9_:%-]{1,60}\/arsivle$/.test(uc));
      if (!okuma && !yonetim && !ekleme) return yanit(res, 404, { kod: "adres_yok" });
      // R-44: the machine asks its index for (limit + atla) candidates; the same cap as there (500) is held here, before anything is forwarded
      if (uc === "/ara" && Number(u.searchParams.get("atla") ?? 0) > ATLA_AZAMI) return yanit(res, 400, { kod: "atla_cok_buyuk" });
      if (yonetim && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      if (yonetim) olay("ictihat_yonetim", kisi, { yol: uc.replace(/\/karar\/[^/]+\/arsivle$/, "/karar/…/arsivle") });
      try {
        let govde = yonetim ? await govdeOku(req) : undefined;
        // who withdraws a decision is the signed-in person, never what the browser says (audit R-14)
        if (yonetim && /\/arsivle$/.test(uc)) govde = Buffer.from(JSON.stringify({ kim: kisi }));
        let cikarilan = "";
        if (ekleme) {
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          if (!g || typeof g !== "object" || Array.isArray(g)) return yanit(res, 400, { kod: "istek_bozuk" });
          // "düzelt" sends the replaced decision's id: the machine archives that one, so it is the yönetici's, like withdrawing it
          const yerine = g.yerine === undefined || g.yerine === "" ? "" : String(g.yerine);
          if (yerine && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          if (yerine && !/^ofis:\d{1,12}$/.test(yerine)) return yanit(res, 400, { kod: "istek_bozuk" });
          let metin = typeof g.metin === "string" ? g.metin : "";
          if (!metin.trim()) {
            if (typeof g.dosyaId === "string" && /^[A-Za-z0-9_-]{10,}$/.test(g.dosyaId)) {
              const o = await metinOku(g.dosyaId);
              if (o.kisaltildi) return yanit(res, 422, { kod: "buyuk" });
              metin = cikarilan = o.metin;
            } else if (g.dosya && typeof g.dosya.icerik === "string") {
              // the size is judged before the text is decoded into memory
              if (g.dosya.icerik.length > Math.ceil((DOSYA_SINIRI * 4) / 3) + 8) throw { kod: "buyuk" };
              metin = cikarilan = await yuklemedenMetin(Buffer.from(g.dosya.icerik, "base64"), String(g.dosya.ad ?? ""), String(g.dosya.mime ?? ""));
            }
          }
          const kunye = g.kunye && typeof g.kunye === "object" && !Array.isArray(g.kunye) ? g.kunye : {};
          govde = Buffer.from(JSON.stringify({ metin, kunye, dosyaNo: String(g.dosyaNo ?? "").slice(0, 60), ...(yerine ? { yerine } : {}), kim: kisi }));
        }
        // R-28: searching and reading a decision wait at most the deadline; the administrator's long jobs (download, update, import) keep the platform's own limits
        const uzunIs = yonetim;
        const cagir = async (signal) => {
          const yn = await getir(`${taban}${uc}${u.search}`, { method: yontem, ...(signal ? { signal } : {}), headers: { authorization: `Bearer ${anahtar}`, ...(yonetim || ekleme ? { "content-type": "application/json" } : {}) }, ...(govde && govde.length ? { body: govde } : {}) });
          return [yn, Buffer.from(await yn.arrayBuffer())];
        };
        const [y, b0] = uzunIs ? await cagir(undefined) : await sureli(sure, cagir);
        let b = b0;
        // the preview hands the text read from a file back, so the page adds exactly what it showed without reading the file again
        if (cikarilan && y.status === 200 && u.searchParams.get("onizle") === "1") {
          try {
            b = Buffer.from(JSON.stringify({ ...JSON.parse(b.toString("utf8")), metin: cikarilan }));
          } catch {
            /* sent as it came */
          }
        }
        res.writeHead(y.status === 401 ? 502 : y.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        return res.end(b);
      } catch (e) {
        if (e && e.kod === "sure_doldu") return yanit(res, 504, { kod: "ictihat_yanit_vermedi" });
        if (e && typeof e.kod === "string") return yanit(res, e.kod === "izin_yok" ? 403 : e.kod === "klasor_yok" ? 400 : e.kod === "okunamadi" || e.kod === "buyuk" ? 422 : 502, { kod: e.kod });
        // not reachable: the machine is off or still coming up; this only reports, it never starts the machine
        if (uyku.ayarli() && (await uyku.durum({})).durum !== "bilinmiyor") return yanit(res, 503, { kod: "ictihat_uyuyor" });
        return yanit(res, 502, { kod: "ictihat_ulasilamadi" });
      }
    }

    return false;
  }
  return { ictihatIstegi };
}

// KCD aktarıcı: the documents of the office's Drive folders and the calendars the office bound. Members read, list, search and
// open a text (read only); the writes are a NEW file or a NEW folder under a folder the office may write (never a replace, never a
// delete) and a calendar entry where YAZMA says VAR. Every request goes through the guarded Drive door (drive.mjs).
// Moved out of aktarici.mjs unchanged (17-S-01).
import { randomBytes } from "node:crypto";
import { takvimIstegiHazirla } from "./koruma.mjs";
import { DOSYA_SINIRI, KLASOR } from "./drive.mjs";
import { pdfSatirlariOku, pdfYap } from "./pdfYap.mjs";
import { kucuk } from "./oturum.mjs";
import { DIS_CAGRI_SURESI, sureli } from "./sure.mjs";

const KOK = "/aktarici";

/** What these routes need from the relay: the way out, the answer helpers, the office token, the maintenance check, the team list and the Drive helpers. */
export function belgeKur({ getir, sure = DIS_CAGRI_SURESI, yanit, govdeOku, erisimAl, bakimRedi, ekipOku, drive }) {
  const { DRIVE, ust, driveIste, koklerAl, takvimlerAl, bilgiAl, kokuBul, ogeYap, tirnak, metinOku, baytOku, yuklemedenMetin } = drive;
  /** One call: answers the document and calendar routes, or `false` when the path is not theirs. */
  async function belgeIstegi({ req, res, u, yol, kisi, a }) {
    // ---- documents in the office's Drive folders: signed-in members, read only here ----
    if (yol.startsWith(`${KOK}/belge/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      try {
        // the PDF of a paper the page sends, made here and sent straight back: nothing is stored, no call leaves the server
        if (yol === `${KOK}/belge/pdf`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let satirlar = null;
          try {
            satirlar = pdfSatirlariOku(JSON.parse((await govdeOku(req)).toString("utf8") || "{}")?.satirlar);
          } catch {
            satirlar = null;
          }
          if (!satirlar) return yanit(res, 400, { kod: "istek_bozuk" });
          let pdf;
          try {
            pdf = pdfYap(satirlar);
          } catch (e) {
            if (e?.kod === "pdf_harf") return yanit(res, 422, { kod: "pdf_harf", harfler: e.harfler });
            return yanit(res, 500, { kod: "pdf_yapilamadi" });
          }
          res.writeHead(200, { "content-type": "application/pdf", "content-length": pdf.length, "cache-control": "no-store" });
          return void res.end(pdf);
        }
        if ((req.method ?? "GET") !== "GET") {
          const red = await bakimRedi(res);
          if (red !== null) return red;
        }
        // the one write: a NEW file into a folder the office may write (never a replace, never a delete, never AYH)
        if (yol === `${KOK}/belge/kaydet`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          const klasor = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(String(g?.klasor ?? ""))?.[1] ?? String(g?.klasor ?? "").trim();
          const ad = String(g?.ad ?? "").replace(/[\\/\u0000-\u001f]/g, " ").trim().slice(0, 200);
          if (!/^[A-Za-z0-9_-]{10,}$/.test(klasor)) return yanit(res, 400, { kod: "klasor_yok" });
          if (!ad || typeof g?.icerik !== "string") return yanit(res, 400, { kod: "belge_bos" });
          const kok = await kokuBul(klasor);
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          if (!kok.yazma) return yanit(res, 403, { kod: "salt_okunur" });
          const bayt = Buffer.from(g.icerik, "base64");
          if (bayt.length === 0) return yanit(res, 400, { kod: "belge_bos" });
          if (bayt.length > DOSYA_SINIRI) return yanit(res, 422, { kod: "buyuk" });
          const sinir = `kcd${randomBytes(12).toString("hex")}`;
          const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(g.mime ?? "")) ? g.mime : "application/octet-stream";
          const govde = Buffer.concat([
            Buffer.from(`--${sinir}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: ad, parents: [klasor] })}\r\n--${sinir}\r\nContent-Type: ${mime}\r\n\r\n`, "utf8"),
            bayt,
            Buffer.from(`\r\n--${sinir}--`, "utf8"),
          ]);
          const y = await driveIste("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink&supportsAllDrives=true", { method: "POST", headers: { "content-type": `multipart/related; boundary=${sinir}` }, body: govde });
          if (y.status === 404) return yanit(res, 404, { kod: "klasor_bulunamadi" });
          if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
          const f = await y.json();
          return yanit(res, 200, { id: f.id, name: f.name ?? ad, mimeType: f.mimeType ?? mime, webViewLink: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view` });
        }
        // the words of a PDF the browser could not read (2.24, UYAP): Drive converts it and the converted copy stays in the
        // office's own reading cache (`yuklemedenMetin`); no case folder is written and nothing is ever deleted
        if (yol === `${KOK}/belge/oku`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          const ad = String(g?.ad ?? "").slice(0, 200);
          if (!/\.pdf$/i.test(ad) || typeof g?.icerik !== "string" || !g.icerik) return yanit(res, 400, { kod: "belge_bos" });
          // the size is judged before the text is decoded into memory
          if (g.icerik.length > Math.ceil((DOSYA_SINIRI * 4) / 3) + 8) return yanit(res, 422, { kod: "buyuk" });
          return yanit(res, 200, { metin: await yuklemedenMetin(Buffer.from(g.icerik, "base64"), ad, "application/pdf") });
        }
        // a NEW folder (and, if asked, its standard subfolders) under a folder the office may write. Asking twice for the
        // same name gives the folder that is already there: a müvekkil or dosya never gets two folders.
        if (yol === `${KOK}/belge/klasor`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          const ustId = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(String(g?.ust ?? ""))?.[1] ?? String(g?.ust ?? "").trim();
          const adTemiz = (x) => String(x ?? "").replace(/[\\/\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
          const ad = adTemiz(g?.ad);
          const altlar = Array.isArray(g?.alt) ? g.alt.map(adTemiz).filter(Boolean).slice(0, 8) : [];
          if (!/^[A-Za-z0-9_-]{10,}$/.test(ustId)) return yanit(res, 400, { kod: "klasor_yok" });
          if (!ad) return yanit(res, 400, { kod: "belge_bos" });
          const kok = await kokuBul(ustId);
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          if (!kok.yazma) return yanit(res, 403, { kod: "salt_okunur" });
          const bulYaDaAc = async (ebeveyn, isim) => {
            const q = `'${ebeveyn}' in parents and name = '${tirnak(isim)}' and mimeType = '${KLASOR}' and trashed = false`;
            const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id,name)")}&pageSize=2&supportsAllDrives=true&includeItemsFromAllDrives=true`);
            if (v.status !== 200) throw { kod: v.status === 404 ? "klasor_bulunamadi" : "baglanti_yok" };
            const var_ = ((await v.json()).files ?? [])[0];
            if (var_) return { id: var_.id, ad: var_.name ?? isim, yeni: false };
            const y = await driveIste(`${DRIVE}?fields=id,name&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: isim, mimeType: KLASOR, parents: [ebeveyn] }) });
            if (y.status !== 200) throw { kod: y.status === 404 ? "klasor_bulunamadi" : "baglanti_yok" };
            const f = await y.json();
            return { id: f.id, ad: f.name ?? isim, yeni: true };
          };
          const ana = await bulYaDaAc(ustId, ad);
          const alt = [];
          for (const isim of altlar) alt.push(await bulYaDaAc(ana.id, isim));
          return yanit(res, 200, { id: ana.id, ad: ana.ad, yeni: ana.yeni, adres: `https://drive.google.com/drive/folders/${ana.id}`, alt });
        }
        if ((req.method ?? "GET") !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
        if (yol === `${KOK}/belge/kokler`) return yanit(res, 200, { kokler: await koklerAl() });
        if (yol === `${KOK}/belge/liste`) {
          const klasor = u.searchParams.get("klasor") ?? "";
          const kok = /^[A-Za-z0-9_-]{10,}$/.test(klasor) ? await kokuBul(klasor) : null;
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          const b = (await koklerAl()).find((k) => k.id === klasor) ?? (await bilgiAl(klasor));
          // Google answers a long folder in pages: every page is read (a client root holds hundreds of folders)
          const ogeler = [];
          let sayfa = "";
          for (let n = 0; n < 10; n++) {
            const y = await driveIste(`${DRIVE}?q=${encodeURIComponent(`'${tirnak(klasor)}' in parents and trashed = false`)}&fields=${encodeURIComponent("nextPageToken,files(id,name,mimeType,size,modifiedTime)")}&orderBy=folder,name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
            if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
            const g2 = await y.json();
            ogeler.push(...(g2.files ?? []).map(ogeYap));
            sayfa = g2.nextPageToken ?? "";
            if (!sayfa) break;
          }
          for (const o of ogeler) if (!ust.has(o.id)) ust.set(o.id, { ad: o.ad, mime: o.mime, ust: klasor, boyut: o.boyut, degisti: o.degisti });
          const ustu = klasor === kok.id ? null : ((await bilgiAl(klasor))?.ust ?? null);
          return yanit(res, 200, { klasor: { id: klasor, ad: b?.ad ?? "", ust: ustu, kok: { id: kok.id, ad: kok.ad, rol: kok.rol, buro: kok.buro, yazma: kok.yazma } }, ogeler });
        }
        if (yol === `${KOK}/belge/ara`) {
          const q = (u.searchParams.get("q") ?? "").trim();
          if (q.length < 2) return yanit(res, 200, { ogeler: [] });
          const y = await driveIste(`${DRIVE}?q=${encodeURIComponent(`name contains '${tirnak(q)}' and trashed = false and mimeType != '${KLASOR}'`)}&fields=${encodeURIComponent("files(id,name,mimeType,size,modifiedTime,parents)")}&pageSize=60&supportsAllDrives=true&includeItemsFromAllDrives=true`);
          if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
          // only what lies under a bound folder is shown: the rest of the account stays invisible
          const bakilan = await Promise.all(((await y.json()).files ?? []).map(async (f) => {
            const ebeveyn = Array.isArray(f.parents) ? (f.parents[0] ?? null) : null;
            ust.set(f.id, { ad: f.name ?? "", mime: f.mimeType ?? "", ust: ebeveyn, boyut: Number(f.size ?? 0), degisti: f.modifiedTime ?? "" });
            return ebeveyn && (await kokuBul(ebeveyn)) ? { ...ogeYap(f), klasor: ebeveyn, klasorAd: (await bilgiAl(ebeveyn))?.ad ?? "" } : null;
          }));
          return yanit(res, 200, { ogeler: bakilan.filter(Boolean).slice(0, 40) });
        }
        if (yol === `${KOK}/belge/metin`) {
          const id = u.searchParams.get("id") ?? "";
          if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return yanit(res, 400, { kod: "izin_yok" });
          return yanit(res, 200, await metinOku(id));
        }
        // the file itself, for a protected template (Word, UYAP): the page fills its marked places and keeps its layout
        if (yol === `${KOK}/belge/bayt`) {
          const id = u.searchParams.get("id") ?? "";
          if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return yanit(res, 400, { kod: "izin_yok" });
          const bayt = await baytOku(id);
          res.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": "attachment", "x-content-type-options": "nosniff", "cache-control": "no-store", "content-length": String(bayt.length) });
          res.end(bayt);
          return;
        }
        return yanit(res, 404, { kod: "adres_yok" });
      } catch (e) {
        const kod = e && typeof e.kod === "string" ? e.kod : "baglanti_yok";
        return yanit(res, kod === "giris_yok" ? 401 : kod === "izin_yok" ? 403 : kod === "klasor_yok" ? 400 : kod === "okunamadi" || kod === "buyuk" ? 422 : 502, { kod });
      }
    }

    if (yol === `${KOK}/takvim` || yol.startsWith(`${KOK}/takvim/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const takvimler = await takvimlerAl();
      // the list itself, for the page: which calendars exist, for which büro and role, writable or not
      if (yol === `${KOK}/takvim`) return yanit(res, 200, { takvimler });
      const m = /^\/takvim\/v3\/calendars\/([^/]+)\/events(?:\/([A-Za-z0-9_-]{1,1024}))?$/.exec(yol.slice(KOK.length));
      if (!m) return yanit(res, 404, { kod: "adres_yok" });
      let takvimId;
      try {
        takvimId = decodeURIComponent(m[1]);
      } catch {
        return yanit(res, 404, { kod: "adres_yok" });
      }
      const tk = takvimler.find((x) => x.id === takvimId);
      if (!tk) return yanit(res, 403, { kod: "takvim_izinli_degil" });
      const yontem = (req.method ?? "GET").toUpperCase();
      const olay = m[2] ?? null;
      const yazar = yontem !== "GET";
      if (!["GET", "POST", "PATCH", "DELETE"].includes(yontem) || (yontem === "POST") !== (yazar && !olay)) return yanit(res, 405, { kod: "yontem_yok" });
      if (yazar && !tk.yazma) return yanit(res, 403, { kod: "salt_okunur" });
      if (yazar) {
        const red = await bakimRedi(res);
        if (red !== null) return red;
      }
      const t = await erisimAl();
      if (!t) return yanit(res, 401, { kod: "giris_yok" });
      const ham = yazar && yontem !== "DELETE" ? await govdeOku(req) : null;
      // audit R-09: invitations are never sent from the office account, and only the fields and query keys the page uses pass
      const izinliKisiler = new Set([...((await ekipOku()) ?? []), ...takvimler.map((x) => kucuk(x.id)), ...(a.yoneticiler ?? []).map(kucuk)]);
      const hazir = takvimIstegiHazirla({ yontem, sorgu: u.searchParams, govde: yontem === "DELETE" ? Buffer.from(JSON.stringify({ status: "cancelled" })) : ham, izinliEpostalar: izinliKisiler, ofisAlanlari: (process.env.KCD_OFIS_ALANLARI ?? "").split(",") });
      if (!hazir.ok) return yanit(res, hazir.durum, { kod: hazir.kod });
      // removing an entry is sent as "cancelled": Google keeps a cancelled entry in the calendar's bin, so it can be brought back
      const gonder = { method: yontem === "DELETE" ? "PATCH" : yontem, ...(hazir.govde ? { body: hazir.govde } : {}) };
      const hedefT = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(takvimId)}/events${olay ? `/${olay}` : ""}${hazir.sorgu}`;
      // R-27: the calendar answers within the deadline or the lawyer is told it did not
      let y;
      let b;
      try {
        [y, b] = await sureli(sure, async (signal) => {
          const yn = await getir(hedefT, { ...gonder, signal, headers: { authorization: `Bearer ${t}`, ...(gonder.body ? { "content-type": "application/json" } : {}) } });
          return [yn, Buffer.from(await yn.arrayBuffer())];
        });
      } catch (e) {
        if (e && e.kod === "sure_doldu") return yanit(res, 504, { kod: "takvim_yanit_vermedi" });
        throw e;
      }
      res.writeHead(y.status, { "content-type": y.headers.get("content-type") ?? "application/json", "cache-control": "no-store" });
      return void res.end(b);
    }

    return false;
  }
  return { belgeIstegi };
}

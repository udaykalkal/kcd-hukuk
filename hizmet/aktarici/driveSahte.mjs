// For the relay's tests only (not copied into the service image): a stand-in for Drive's file list, new-file upload and
// download. Every request first passes the relay's own two rules (no delete; only the allowed shapes), as in the service.
import { driveIstegiDenetle, silmeIstegiMi } from "./koruma.mjs";

export const YEDEK_KLASORU = "1YedekKlasoru00001";

export function driveSahte() {
  const dosyalar = new Map(); // id → { id, name, parents, icerik }
  const cagrilar = [];
  /** `durum.liste|yukle|yukleBayt|indir` = a status to answer instead; `durum.degistir(buffer)` alters what a download returns. */
  const durum = { liste: 200, yukle: 200, yukleBayt: 200, indir: 200, degistir: null, klasor: "tamam" };
  const oturumlar = new Map(); // upload session id → the details of the new file
  let n = 0;
  const cevap = (status, govde) => new Response(govde instanceof Uint8Array ? govde : JSON.stringify(govde), { status });
  const ekle = (name, icerik, klasor = YEDEK_KLASORU) => {
    const id = `drivedosya${String(++n).padStart(6, "0")}`;
    dosyalar.set(id, { id, name, parents: [klasor], icerik: Buffer.from(icerik) });
    return id;
  };
  const iste = async (adres, init = {}) => {
    if (silmeIstegiMi(adres, init)) throw { kod: "silme_yasak" };
    const izin = driveIstegiDenetle(adres, init);
    if (!izin.ok) throw { kod: izin.kod };
    const u = new URL(adres);
    const yontem = init.method ?? "GET";
    cagrilar.push({ adres, yontem });
    if (yontem === "POST" && u.pathname === "/upload/drive/v3/files" && u.searchParams.get("uploadType") !== "resumable") {
      if (durum.yukle !== 200) return cevap(durum.yukle, {});
      const sinir = Buffer.from(`\r\n--${/boundary=(\S+)/.exec(init.headers["content-type"])[1]}`);
      const b = init.body;
      const ilk = b.indexOf("\r\n\r\n") + 4;
      const ara = b.indexOf(sinir, ilk);
      const ustveri = JSON.parse(b.toString("utf8", ilk, ara));
      const ikinci = b.indexOf("\r\n\r\n", ara) + 4;
      return cevap(200, { id: ekle(ustveri.name, b.subarray(ikinci, b.lastIndexOf(sinir)), ustveri.parents[0]) });
    }
    // a resumable upload: the session is opened with the details, the bytes go into it (a NEW file only)
    if (u.pathname === "/upload/drive/v3/files" && u.searchParams.get("uploadType") === "resumable") {
      if (yontem === "POST") {
        if (durum.yukle !== 200) return cevap(durum.yukle, {});
        const kimlik = `OTURUM${String(++n).padStart(6, "0")}`;
        oturumlar.set(kimlik, JSON.parse(init.body));
        return new Response("{}", { status: 200, headers: { location: `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id&upload_id=${kimlik}` } });
      }
      const ustveri = oturumlar.get(u.searchParams.get("upload_id"));
      if (!ustveri) return cevap(404, {});
      if (durum.yukleBayt !== 200) return cevap(durum.yukleBayt, {});
      oturumlar.delete(u.searchParams.get("upload_id"));
      return cevap(200, { id: ekle(ustveri.name, init.body, ustveri.parents[0]) });
    }
    if (u.pathname === "/drive/v3/files") {
      if (durum.liste !== 200) return cevap(durum.liste, {});
      const klasor = /^'([^']+)' in parents/.exec(u.searchParams.get("q"))[1];
      return cevap(200, { files: [...dosyalar.values()].filter((f) => f.parents.includes(klasor)).map((f) => ({ id: f.id, name: f.name, size: String(f.icerik.length) })) });
    }
    // the folder's own details (is it there, is it in the trash)
    if (!u.searchParams.has("alt") && (u.searchParams.get("fields") ?? "").includes("trashed")) {
      return durum.klasor === "yok" ? cevap(404, {}) : cevap(200, { trashed: durum.klasor === "copte" });
    }
    const f = dosyalar.get(u.pathname.split("/").at(-1));
    if (durum.indir !== 200) return cevap(durum.indir, {});
    if (!f) return cevap(404, {});
    return cevap(200, durum.degistir ? durum.degistir(Buffer.from(f.icerik)) : f.icerik);
  };
  return { iste, dosyalar, cagrilar, durum, ekle, adlar: () => [...dosyalar.values()].map((f) => f.name) };
}

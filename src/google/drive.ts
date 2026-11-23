import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { hataKodu, type AracCagir } from "./sheets";
import type { Getir, GetirYanit } from "./oauth";

/** One Drive item as the plug reports it. */
export interface DriveOge {
  id: string;
  ad: string;
  mime: string;
  url: string;
}

export const KLASOR_MIME = "application/vnd.google-apps.folder";

/**
 * The Drive plug (docs/spec/belge.md §5). Folders are bound by id, never found by name (K-190). Nothing here deletes:
 * `copeAt` moves an EMPTY file or folder to the trash and refuses anything else (K-227). Every call answers `Sonuc`:
 * a missing or trashed folder is `klasor_bulunamadi`, no folder id at all is `klasor_yok`, a quota or network failure is
 * `kota` or `baglanti_yok`; none throws.
 */
export interface DrivePlug {
  yukle(g: { ad: string; ust: string; bayt: Uint8Array; mime: string }): Promise<Sonuc<DriveOge>>;
  oku(id: string): Promise<Sonuc<Uint8Array>>;
  /** Direct children of a folder, folders included. */
  listele(ust: string): Promise<Sonuc<DriveOge[]>>;
  kopyala(id: string, ust: string, ad: string): Promise<Sonuc<DriveOge>>;
  copeAt(id: string): Promise<Sonuc<void>>;
}

type Json = Record<string, unknown>;
const nesne = (x: unknown): Json => (x && typeof x === "object" && !Array.isArray(x) ? (x as Json) : {});
const metin = (x: unknown): string => (typeof x === "string" ? x : "");

/** The service answers a file as `{id, title | name, mimeType, viewUrl | webViewLink}`; both spellings are read. */
export function ogeOku(x: unknown): DriveOge | null {
  const o = nesne(nesne(x).payload ?? x);
  const id = metin(o.id);
  if (!id) return null;
  return { id, ad: metin(o.title) || metin(o.name), mime: metin(o.mimeType), url: metin(o.viewUrl) || metin(o.webViewLink) || `https://drive.google.com/file/d/${id}/view` };
}

export function bayttanBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64Bayta(t: string): Uint8Array {
  const s = atob(t);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

const bulunamadi = (e: unknown): boolean => {
  const m = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  const k = (e as { status?: unknown } | null)?.status;
  return k === 404 || /\bnot found\b|\b404\b|notFound/i.test(m);
};

/** The real adapter over the Drive connector's tools (create_file, download_file_content, search_files, copy_file, trash_file). */
export function driveBaglayici(cagir: AracCagir): DrivePlug {
  async function sar<T>(ust: string | null, is: () => Promise<T>): Promise<Sonuc<T>> {
    try {
      return tamam(await is());
    } catch (e) {
      return red(ust !== null && bulunamadi(e) ? "klasor_bulunamadi" : hataKodu(e));
    }
  }
  const oge = (x: unknown): DriveOge => {
    const o = ogeOku(x);
    if (!o) throw new Error("drive: no file id");
    return o;
  };
  return {
    async yukle(g) {
      if (!g.ust.trim()) return red("klasor_yok");
      return sar(g.ust, async () => oge(await cagir("create_file", { title: g.ad, parentId: g.ust, contentMimeType: g.mime, base64Content: bayttanBase64(g.bayt), disableConversionToGoogleType: true })));
    },
    oku: (id) =>
      sar(null, async () => {
        const y = nesne(await cagir("download_file_content", { fileId: id }));
        const t = metin(y.content) || metin(y.base64Content) || metin(nesne(y.payload).content);
        if (!t) throw new Error("drive: empty download");
        return base64Bayta(t);
      }),
    async listele(ust) {
      if (!ust.trim()) return red("klasor_yok");
      return sar(ust, async () => {
        const cikti: DriveOge[] = [];
        let sayfa = "";
        for (let i = 0; i < 20; i++) {
          const y = nesne(await cagir("search_files", { query: `parentId = '${ust.replace(/'/g, "\\'")}' and trashed = false`, pageSize: 100, ...(sayfa ? { pageToken: sayfa } : {}), excludeContentSnippets: true }));
          const g = nesne(y.payload ?? y);
          const liste = Array.isArray(g.files) ? g.files : [];
          for (const f of liste) {
            const o = ogeOku(f);
            if (o && !cikti.some((x) => x.id === o.id)) cikti.push(o);
          }
          sayfa = metin(g.nextPageToken);
          if (!sayfa) break;
        }
        return cikti;
      });
    },
    async kopyala(id, ust, ad) {
      if (!ust.trim()) return red("klasor_yok");
      return sar(ust, async () => oge(await cagir("copy_file", { fileId: id, parentId: ust, title: ad })));
    },
    async copeAt(id) {
      const m = await sar(id, async () => nesne(await cagir("get_file_metadata", { fileId: id, excludeContentSnippets: true })));
      if (!m.ok) return m;
      const o = ogeOku(m.deger);
      if (o?.mime === KLASOR_MIME) {
        const c = await this.listele(id);
        if (!c.ok) return c;
        if (c.deger.length > 0) return red("drive_bos_degil");
      } else {
        const boyut = Number(nesne(m.deger).size ?? nesne(nesne(m.deger).payload).size ?? NaN);
        if (!(boyut === 0)) return red("drive_bos_degil");
      }
      return sar(null, async () => {
        await cagir("trash_file", { fileId: id });
      });
    },
  };
}

/** The Claude artifact host: absent here, so every call answers `baglanti_yok`. */
export function driveClaude(): DrivePlug {
  const cagir: AracCagir = async (arac, girdi) => {
    const k = (globalThis as { claude?: { use?: (ad: string) => { callTool?: (s: string, a: string, g: unknown) => Promise<unknown> } } }).claude;
    const f = k?.use?.("mcp")?.callTool;
    if (typeof f !== "function") throw new Error("claude_yok");
    return f("Google Drive", arac, girdi);
  };
  return driveBaglayici(cagir);
}

type Jetonlu = () => Promise<Sonuc<string>>;
const TABAN = "https://www.googleapis.com/drive/v3/files";
const YUKLE = "https://www.googleapis.com/upload/drive/v3/files";

/** The Drive plug for the local page: REST with the signed-in person's token (scope `drive`). */
export function driveRest(jeton: Jetonlu, getir: Getir): DrivePlug {
  async function cagir(yontem: string, adres: string, govde?: string, tur = "application/json", bayt = false): Promise<Sonuc<{ y: GetirYanit; g: unknown }>> {
    const t = await jeton();
    if (!t.ok) return t;
    let y: GetirYanit;
    try {
      y = await getir(adres, { method: yontem, headers: { authorization: `Bearer ${t.deger}`, ...(govde === undefined ? {} : { "content-type": tur }) }, ...(govde === undefined ? {} : { body: govde }) });
    } catch {
      return red("baglanti_yok");
    }
    let g: unknown = null;
    if (!bayt || y.status >= 300) {
      try {
        g = await y.json();
      } catch {
        /* an empty body */
      }
    }
    if (y.status >= 200 && y.status < 300) return tamam({ y, g });
    if (y.status === 401) return red("giris_yok");
    if (y.status === 404) return red("klasor_bulunamadi");
    if (y.status === 429 || /rate.?limit|quota/i.test(JSON.stringify(nesne(nesne(g).error)))) return red("kota");
    return red("baglanti_yok");
  }
  const alan = encodeURIComponent("id,name,mimeType,webViewLink");
  const rOge = (g: unknown): DriveOge | null => ogeOku(g);
  return {
    async yukle(g) {
      if (!g.ust.trim()) return red("klasor_yok");
      const s = "kcd" + Math.random().toString(36).slice(2);
      const govde = `--${s}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ name: g.ad, parents: [g.ust] })}\r\n--${s}\r\ncontent-type: ${g.mime}\r\ncontent-transfer-encoding: base64\r\n\r\n${bayttanBase64(g.bayt)}\r\n--${s}--`;
      const r = await cagir("POST", `${YUKLE}?uploadType=multipart&fields=${alan}`, govde, `multipart/related; boundary=${s}`); // katman: baslik-degil
      if (!r.ok) return r;
      const o = rOge(r.deger.g);
      return o ? tamam(o) : red("baglanti_yok");
    },
    async oku(id) {
      const r = await cagir("GET", `${TABAN}/${encodeURIComponent(id)}?alt=media`, undefined, "application/json", true);
      if (!r.ok) return r;
      try {
        const b = await r.deger.y.arrayBuffer?.();
        return b ? tamam(new Uint8Array(b)) : red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
    async listele(ust) {
      if (!ust.trim()) return red("klasor_yok");
      const q = encodeURIComponent(`'${ust.replace(/'/g, "\\'")}' in parents and trashed = false`);
      const r = await cagir("GET", `${TABAN}?q=${q}&pageSize=1000&fields=${encodeURIComponent("files(id,name,mimeType,webViewLink)")}`);
      if (!r.ok) return r;
      const f = nesne(r.deger.g).files;
      return tamam((Array.isArray(f) ? f : []).flatMap((x) => rOge(x) ?? []));
    },
    async kopyala(id, ust, ad) {
      if (!ust.trim()) return red("klasor_yok");
      const r = await cagir("POST", `${TABAN}/${encodeURIComponent(id)}/copy?fields=${alan}`, JSON.stringify({ name: ad, parents: [ust] })); // katman: baslik-degil
      if (!r.ok) return r;
      const o = rOge(r.deger.g);
      return o ? tamam(o) : red("baglanti_yok");
    },
    async copeAt(id) {
      const m = await cagir("GET", `${TABAN}/${encodeURIComponent(id)}?fields=${encodeURIComponent("id,name,mimeType,size")}`);
      if (!m.ok) return m;
      const o = nesne(m.deger.g);
      if (o.mimeType === KLASOR_MIME) {
        const c = await this.listele(id);
        if (!c.ok) return c;
        if (c.deger.length > 0) return red("drive_bos_degil");
      } else if (Number(o.size ?? NaN) !== 0) return red("drive_bos_degil");
      const r = await cagir("PATCH", `${TABAN}/${encodeURIComponent(id)}`, JSON.stringify({ trashed: true })); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
  };
}

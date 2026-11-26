// The paper as HTML and back. The HTML the editor shows is built here from the paragraphs, never from anything pasted; HTML that
// comes in (the editor's own, or a paste from Word) is read through a whitelist: bold, italic, underline, paragraphs, line breaks,
// lists and text alignment survive, everything else (fonts, colours, sizes, classes, styles, scripts) is dropped.
import { etkinRoller, ROL_HIZASI, type Paragraf as RolParagraf, type Rol } from "./rol";
import { listeIsaretleri, parcalariDuzelt, parcaKes, parcalarDizisi, type BicimliParagraf, type Girinti, type Hiza, type ListeTuru, type Parca } from "./bicim";

export function rolSinifi(rol: string): string {
  return rol === "baslik" || rol === "bolum" ? "c" : rol === "imza" ? "r" : "";
}

const kac = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const BOSLUK = /(\[DOLDURULACAK:[^\]]+\])/g;

function metinHtml(metin: string, bosluk: boolean): string {
  if (!bosluk) return kac(metin);
  return metin
    .split(BOSLUK)
    .map((p) => (p.startsWith("[DOLDURULACAK:") ? `<mark class="gap">${kac(p)}</mark>` : kac(p)))
    .join("");
}

function parcaHtml(x: Parca, bosluk: boolean): string {
  let h = metinHtml(x.metin, bosluk);
  if (x.a) h = `<u>${h}</u>`;
  if (x.i) h = `<i>${h}</i>`;
  if (x.k) h = `<b>${h}</b>`;
  return h;
}

export interface HtmlParagraf extends BicimliParagraf {
  id?: string;
  rol?: string;
  rolSecildi?: true;
}

/** What each paragraph's role aligns it to in the saved file (the paragraph's own alignment, when it has one, is a separate attribute and wins). */
export function rolHizalari(par: readonly HtmlParagraf[]): Hiza[] {
  const roller = etkinRoller(par.map((p): RolParagraf => ({ metin: p.metin, ...(p.rol ? { rol: p.rol as Rol } : {}), ...(p.rolSecildi ? { rolSecildi: true as const } : {}) })));
  return roller.map((r) => ROL_HIZASI[r]);
}

/** The paper as HTML: one `<p>` per paragraph with its id, role and format as data attributes (the style sheet draws them). */
export function htmlOlustur(par: readonly HtmlParagraf[], secenek: { bosluk?: boolean; kimlik?: boolean; onek?: string; varsayilanHiza?: boolean } = {}): string {
  const isaret = listeIsaretleri(par);
  const roller = secenek.varsayilanHiza ? rolHizalari(par) : null;
  return par
    .map((p, i) => {
      const sinif = rolSinifi(p.rol ?? "");
      const nitelik = [
        `class="${sinif ? `bw-b ${sinif}` : "bw-b"}"`,
        ...(secenek.onek !== undefined && p.id !== undefined ? [`id="${kac(secenek.onek + p.id)}"`] : []),
        ...(secenek.kimlik !== false && p.id !== undefined ? [`data-id="${kac(p.id)}"`] : []),
        ...(p.rol !== undefined ? [`data-rol="${kac(p.rol)}"`] : []),
        ...(p.hiza ? [`data-hiza="${kac(p.hiza)}"`] : []),
        ...(roller ? [`data-rolhiza="${kac(roller[i] ?? "")}"`] : []),
        ...(p.girinti ? [`data-girinti="${kac(String(p.girinti))}"`] : []),
        ...(p.liste ? [`data-liste="${kac(p.liste)}"`, `data-no="${kac(isaret[i] ?? "")}"`] : []),
      ];
      const ic = p.metin === "" ? "<br>" : parcalarDizisi(p).map((x) => parcaHtml(x, secenek.bosluk === true)).join("");
      return `<p ${nitelik.join(" ")}>${ic}</p>`;
    })
    .join("");
}

// ---------------------------------------------------------------- reading

const YAPISTIRMA_TAVANI = 2_000_000;
const ETIKET_TAVANI = 100_000;

const VARLIK: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ccedil: "ç", Ccedil: "Ç", ouml: "ö", Ouml: "Ö", uuml: "ü", Uuml: "Ü",
  hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", sect: "§", bull: "•", middot: "·", shy: "",
};

function coz(metin: string): string {
  return metin.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (tum, ad: string) => {
    if (ad.startsWith("#")) {
      const kod = ad[1] === "x" || ad[1] === "X" ? Number.parseInt(ad.slice(2), 16) : Number.parseInt(ad.slice(1), 10);
      if (!Number.isFinite(kod) || kod <= 0 || kod > 0x10ffff) return "";
      return kod === 0xa0 ? " " : String.fromCodePoint(kod);
    }
    return VARLIK[ad] ?? tum;
  });
}

const BLOK = new Set(["p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "tr", "td", "th", "section", "article", "header", "footer", "ul", "ol", "table"]);
const BOS_ETIKET = new Set(["br", "img", "hr", "input", "meta", "link", "col", "wbr"]);
/** Elements whose content is never text of the paper. */
const ATILAN = new Set(["script", "style", "head", "title", "template", "iframe", "object", "embed", "svg", "noscript", "textarea", "select", "math", "applet", "xml"]);

function nitelikler(ham: string): Record<string, string> {
  const sonuc: Record<string, string> = {};
  for (const m of ham.matchAll(/([a-zA-Z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    sonuc[(m[1] ?? "").toLowerCase()] = coz(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return sonuc;
}

function stilDegeri(stil: string, ad: string): string {
  for (const kural of stil.split(";")) {
    const i = kural.indexOf(":");
    if (i > 0 && kural.slice(0, i).trim().toLowerCase() === ad) return kural.slice(i + 1).trim().toLowerCase();
  }
  return "";
}

function hizaDegeri(d: string): Hiza | undefined {
  return d === "left" || d === "sol" ? "sol" : d === "center" || d === "orta" ? "orta" : d === "right" || d === "sag" ? "sag" : d === "justify" || d === "iki" ? "iki" : undefined;
}

interface Cerceve {
  ad: string;
  k: boolean;
  i: boolean;
  a: boolean;
  hiza?: Hiza;
  id?: string;
  rol?: string;
}

export interface OkunanParagraf extends BicimliParagraf {
  id?: string;
  rol?: string;
}

/**
 * Reads HTML into paragraphs through the whitelist. `editor: true` reads the editor's own surface (spaces and empty paragraphs are
 * kept, `<br>` is only a placeholder, ids and roles are read); otherwise it is a paste (white space collapses, empty paragraphs and
 * the roles are dropped, `<br>` starts a new paragraph).
 */
export function htmlOku(htmlHam: string, secenek: { editor?: boolean } = {}): OkunanParagraf[] {
  // a pasted page is cut at 2 MB: the tokenizer below must never be fed an unbounded hostile clipboard (audit L-02)
  let html = htmlHam.length > YAPISTIRMA_TAVANI ? htmlHam.slice(0, YAPISTIRMA_TAVANI) : htmlHam;
  // ... and at 100,000 tags: a real page has a few thousand, a flood of `<` is the worst case of the pattern below
  let acik = -1;
  for (let n = 0; n < ETIKET_TAVANI; n++) {
    acik = html.indexOf("<", acik + 1);
    if (acik < 0) break;
  }
  if (acik >= 0) html = html.slice(0, acik);
  const editor = secenek.editor === true;
  const sonuc: OkunanParagraf[] = [];
  const yigin: Cerceve[] = [];
  let atla = 0;
  let parcalar: Parca[] = [];
  let ozellik: Omit<OkunanParagraf, "metin"> | null = null;

  const aktif = (): Cerceve => yigin[yigin.length - 1] ?? { ad: "", k: false, i: false, a: false };

  /** The format of the paragraph that starts now, from the open elements. */
  function turet(): Omit<OkunanParagraf, "metin"> {
    let hiza: Hiza | undefined;
    let id: string | undefined;
    let rol: string | undefined;
    let liste: ListeTuru | undefined;
    for (let j = yigin.length - 1; j >= 0; j--) {
      const c = yigin[j] as Cerceve;
      hiza ??= c.hiza;
      if (c.id !== undefined) id ??= c.id;
      if (c.rol !== undefined) rol ??= c.rol;
      if (c.ad === "li" && liste === undefined) {
        for (let m = j - 1; m >= 0; m--) {
          const u = yigin[m]?.ad;
          if (u === "ul" || u === "ol") {
            liste = u === "ol" ? "numara" : "madde";
            break;
          }
        }
      }
    }
    const derinlik = yigin.filter((c) => c.ad === "ul" || c.ad === "ol").length;
    const girinti = liste !== undefined ? (Math.min(3, Math.max(0, derinlik - 1)) as Girinti) : undefined;
    return { ...(hiza ? { hiza } : {}), ...(liste ? { liste } : {}), ...(girinti ? { girinti } : {}), ...(editor && id !== undefined ? { id } : {}), ...(editor && rol !== undefined ? { rol } : {}) };
  }

  function bitir(zorla: boolean) {
    const ozel = ozellik;
    ozellik = null;
    let r = parcalar;
    parcalar = [];
    if (ozel === null && r.length === 0 && !zorla) return;
    if (!editor) {
      // a paste: trim the paragraph, drop it when nothing is left
      const tum = r.map((x) => x.metin).join("");
      const bas = tum.length - tum.trimStart().length;
      const son = tum.trimEnd().length;
      r = parcaKes(r, bas, son);
      if (r.length === 0) return;
    }
    const duz = parcalariDuzelt(r);
    const metin = r.map((x) => x.metin).join("");
    if (!editor && metin === "") return;
    sonuc.push({ ...(ozel ?? turet()), metin, ...(duz ? { parcalar: duz } : {}) });
  }

  function ekle(metin: string) {
    if (atla > 0 || metin === "") return;
    let m = metin;
    if (!editor) {
      m = m.replace(/[ \t\r\n\f]+/g, " ");
      const onceki = parcalar[parcalar.length - 1]?.metin ?? "";
      if (m.startsWith(" ") && (onceki === "" || onceki.endsWith(" "))) m = m.slice(1);
      if (m === "") return;
    } else if (/^[\r\n]+$/.test(m) && parcalar.length === 0) {
      return;
    }
    if (ozellik === null) ozellik = turet();
    const c = aktif();
    parcalar.push({ metin: m, ...(c.k ? { k: true as const } : {}), ...(c.i ? { i: true as const } : {}), ...(c.a ? { a: true as const } : {}) });
  }

  const desen = /<!--[\s\S]{0,20000}?-->|<\/?([a-zA-Z][\w:-]*)((?:"[^"]{0,1000}"|'[^']{0,1000}'|[^>"']){0,1500})>|<!\[[\s\S]{0,20000}?\]>|<[!?][^>]{0,2000}>|([^<]+|<)/g;
  for (const m of html.matchAll(desen)) {
    const tum = m[0];
    const ad = (m[1] ?? "").toLowerCase();
    if (!ad) {
      if (m[3] !== undefined) ekle(coz(m[3]));
      continue;
    }
    const kapama = tum.startsWith("</");
    if (kapama) {
      const j = yigin.map((c) => c.ad).lastIndexOf(ad);
      if (ATILAN.has(ad)) {
        if (atla > 0) atla -= 1;
      } else if (j >= 0) {
        if (BLOK.has(ad)) bitir(editor && ad === "p");
        yigin.length = j;
      }
      continue;
    }
    if (atla > 0) {
      if (ATILAN.has(ad) && !tum.endsWith("/>")) atla += 1;
      continue;
    }
    if (ATILAN.has(ad)) {
      if (!tum.endsWith("/>")) atla += 1;
      continue;
    }
    if (ad === "br") {
      if (!editor) bitir(false);
      continue;
    }
    if (BOS_ETIKET.has(ad)) continue;
    const n = nitelikler(m[2] ?? "");
    const stil = n.style ?? "";
    const onceki = aktif();
    const kalin = stilDegeri(stil, "font-weight");
    const egik = stilDegeri(stil, "font-style");
    const alt = stilDegeri(stil, "text-decoration") + stilDegeri(stil, "text-decoration-line");
    const c: Cerceve = { ad, k: onceki.k, i: onceki.i, a: onceki.a };
    if (onceki.hiza) c.hiza = onceki.hiza;
    if (ad === "b" || ad === "strong") c.k = !(kalin === "normal" || kalin === "400");
    if (ad === "i" || ad === "em") c.i = !(egik === "normal");
    if (ad === "u") c.a = true;
    if (ad === "span" || ad === "font") {
      if (kalin === "bold" || kalin === "bolder" || Number(kalin) >= 600) c.k = true;
      if (egik === "italic" || egik === "oblique") c.i = true;
      if (alt.includes("underline")) c.a = true;
    }
    if (BLOK.has(ad)) {
      bitir(false);
      const h = hizaDegeri(stilDegeri(stil, "text-align")) ?? hizaDegeri((n.align ?? "").toLowerCase()) ?? hizaDegeri(n["data-hiza"] ?? "");
      if (h) c.hiza = h;
      if (editor && ad === "p") {
        if (n["data-id"] !== undefined) c.id = n["data-id"];
        if (n["data-rol"] !== undefined) c.rol = n["data-rol"];
      }
    }
    yigin.push(c);
    if (BLOK.has(ad) && ad !== "ul" && ad !== "ol" && ad !== "table") {
      ozellik = turet();
      if (editor && ad === "p") {
        if (n["data-liste"] === "madde" || n["data-liste"] === "numara") ozellik.liste = n["data-liste"];
        const g = Number(n["data-girinti"]);
        if (g >= 1 && g <= 3) ozellik.girinti = g as Girinti;
      }
    }
    if (tum.endsWith("/>")) yigin.pop();
  }
  bitir(false);
  if (editor && sonuc.length === 0) sonuc.push({ metin: "" });
  return sonuc;
}

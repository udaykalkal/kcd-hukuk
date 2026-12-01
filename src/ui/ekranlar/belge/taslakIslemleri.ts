import { metinDegistirDuz, type Taslak } from "../../../alan/belge/sorgular";

// Pure helpers over one draft (no store, no clock): the names, the paragraphs and the versions. `taslakDurum.ts` re-exports them.

type Rol = Taslak["paragraflar"][number]["rol"];
type Paragraf = Taslak["paragraflar"][number];

/** A title that is really the lawyer's request ("Bu dosya için dilekçe yaz: ..."), not the name of a paper. */
export function istekGibiMi(baslik: string): boolean {
  const t = baslik.trim();
  return t.endsWith(":") || t.endsWith(".") || t.length > 60 || t.startsWith("Bu dosya için");
}

const TR = "tr-TR";
const kucuk = (s: string) => s.toLocaleLowerCase(TR);
const basHarfBuyuk = (k: string) => k.charAt(0).toLocaleUpperCase(TR) + kucuk(k.slice(1));
const BASLIK_ANAHTARI = ["dilekçesi", "beyan", "itiraz", "cevap", "talep"];

/** The name of a paper from its text: its own title line, else its subject, else a plain default. At most 60 characters. */
export function belgeAdiOner(metin: string): string {
  const satirlar = metin.split("\n").map((s) => s.replace(/^[#*\s]+/, "").replace(/[*\s]+$/, "")).filter((s) => s !== "");
  const konuMu = (s: string) => /^konu\b/.test(kucuk(s));
  let ham = satirlar.find((s) => s.length <= 80 && !/[.:]$/.test(s) && !konuMu(s) && BASLIK_ANAHTARI.some((k) => kucuk(s).includes(k))) ?? "";
  if (!ham) ham = (satirlar.find(konuMu) ?? "").replace(/^konu\s*[:\-–]?\s*/i, "");
  if (!ham.trim()) return "Dilekçe taslağı";
  return ham.trim().split(/\s+/).map(basHarfBuyuk).join(" ").slice(0, 60).trim();
}

/** The text of a draft as one string: the open paper handed to the Agent. */
export function taslakMetni(t: Taslak): string {
  return t.paragraflar.map((p) => p.metin).join("\n\n");
}

function yeniId(t: Taslak): string {
  let n = t.paragraflar.length + 1;
  while (t.paragraflar.some((p) => p.id === `y${n}`)) n += 1;
  return `y${n}`;
}

function oneriTemiz(t: Taslak, id: string): Taslak {
  if (t.oneri?.paragrafId !== id) return t;
  const { oneri, ...kalan } = t;
  void oneri;
  return kalan;
}

/** Changes the text of one paragraph. No version is added. A pending proposal for it is dropped. */
export function metniDegistir(t: Taslak, id: string, metin: string): Taslak {
  const p = t.paragraflar.find((x) => x.id === id);
  if (!p || p.metin === metin) return t;
  // the marks of a paragraph whose text is replaced as a whole (the Agent's rewrite) are dropped
  return oneriTemiz({ ...t, paragraflar: t.paragraflar.map((x) => (x.id === id ? metinDegistirDuz(x, metin) : x)) }, id);
}

export function rolDegistir(t: Taslak, id: string, rol: Rol): Taslak {
  const p = t.paragraflar.find((x) => x.id === id);
  if (!p || p.rol === rol) return t;
  return { ...t, paragraflar: t.paragraflar.map((x) => (x.id === id ? { ...x, rol, rolSecildi: true as const } : x)) };
}

/** A new empty body paragraph after the given one (at the end when the id is unknown). */
export function paragrafEkle(t: Taslak, sonra: string): { taslak: Taslak; id: string } {
  const id = yeniId(t);
  const yeni: Paragraf = { id, rol: "govde", metin: "" };
  const i = t.paragraflar.findIndex((x) => x.id === sonra);
  const paragraflar = i < 0 ? [...t.paragraflar, yeni] : [...t.paragraflar.slice(0, i + 1), yeni, ...t.paragraflar.slice(i + 1)];
  return { taslak: { ...t, paragraflar }, id };
}

/**
 * One new body paragraph holding a passage of a court decision: the künye first, then the passage in quotes. The words
 * are the selected ones, only runs of white space are made single spaces. It goes after the given paragraph, at the end
 * when that id is unknown or not given. An empty selection changes nothing (`id` is then null).
 */
export function kararAlintisiEkle(t: Taslak, kunye: string, secilen: string, sonra?: string): { taslak: Taslak; id: string | null } {
  const parca = secilen.replace(/\s+/g, " ").trim();
  if (!parca) return { taslak: t, id: null };
  const { taslak: bos, id } = paragrafEkle(t, sonra ?? "");
  return { taslak: { ...bos, paragraflar: bos.paragraflar.map((x) => (x.id === id ? { ...x, metin: `${kunye}: \u201c${parca}\u201d` } : x)) }, id };
}

/** Removes a paragraph; the last one is never removed. */
export function paragrafSil(t: Taslak, id: string): Taslak {
  if (t.paragraflar.length <= 1 || !t.paragraflar.some((x) => x.id === id)) return t;
  return oneriTemiz({ ...t, paragraflar: t.paragraflar.filter((x) => x.id !== id) }, id);
}

/** Moves a paragraph one place up (-1) or down (1). */
export function paragrafTasi(t: Taslak, id: string, yon: -1 | 1): Taslak {
  const i = t.paragraflar.findIndex((x) => x.id === id);
  const j = i + yon;
  const a = t.paragraflar[i];
  const b = t.paragraflar[j];
  if (!a || !b) return t;
  const paragraflar = [...t.paragraflar];
  paragraflar[i] = b;
  paragraflar[j] = a;
  return { ...t, paragraflar };
}

/** The new name of the paper; an empty name changes nothing. */
export function adDegistir(t: Taslak, ad: string): Taslak {
  const yeni = ad.trim();
  return yeni === "" || yeni === t.ad ? t : { ...t, ad: yeni };
}

/** One more version, put in front of the list. */
export function surumEkle(t: Taslak, kim: string, ne: string, zaman: string): Taslak {
  const no = (t.surumler[0]?.no ?? 0) + 1;
  const icerik = { v:2 as const, ad: t.ad, paragraflar: t.paragraflar, ...(t.atiflar ? { atiflar: t.atiflar } : {}), ...(t.antet ? {antet:t.antet} : {}), ...(t.aile ? {aile:t.aile} : {}), ...(t.karsilastirma ? {karsilastirma:t.karsilastirma} : {}), ...(t.inceleme ? {inceleme:t.inceleme} : {}), ...(t.okunacaklar ? {okunacaklar:t.okunacaklar} : {}), ...(t.ekler ? {ekler:t.ekler} : {}) };
  return { ...t, surumler: [{ no, kim, ne, zaman, icerik }, ...t.surumler] };
}

/** Every `[DOLDURULACAK: ...]` gap with the paragraph it sits in. */
export function bosluklarYeri(t: Taslak): { etiket: string; paragrafId: string }[] {
  const sonuc: { etiket: string; paragrafId: string }[] = [];
  for (const p of t.paragraflar) {
    for (const m of p.metin.matchAll(/\[(?:DOLDURULACAK:\s*([^\]]+)|…|\.\.\.)\]/g)) sonuc.push({ etiket: (m[1] ?? "eksik bilgi").trim(), paragrafId: p.id });
  }
  return sonuc;
}

const YABANCI = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Thai}\p{Script=Devanagari}]/u;

/** Paragraphs that hold letters of a script a Turkish paper never uses (a model's slip), with the word. */
export function turkceDisiHarf(t: Taslak): { paragrafId: string; kelime: string }[] {
  const sonuc: { paragrafId: string; kelime: string }[] = [];
  for (const p of t.paragraflar) {
    const kelime = p.metin.split(/\s+/).find((k) => YABANCI.test(k));
    if (kelime) sonuc.push({ paragrafId: p.id, kelime: kelime.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") });
  }
  return sonuc;
}


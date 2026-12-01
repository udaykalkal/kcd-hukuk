import type { CihazMetniDeposu } from "../../../oturum/cihazMetni";
import { yasliMi } from "../../../oturum/cihazMetni";
import { kagitKur, metinDegistirDuz, type KagitDosya, type Sablon, type Taslak } from "../../../alan/belge/sorgular";
import type { SablonIcerigi } from "../../../alan/belge/sablonBelge";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import { dogrulanacakSil, dogrulanacakTemizle } from "./dogrulanacak";
import { taslakDepodanSil, taslakOku, taslakSakla } from "./taslakKalici";

let liste: Taslak[] = [];
/** Blank pages that were opened but not yet written on: held in memory only, never listed, never stored (contract C-A5). */
const bekleyen = new Map<string, { taslak: Taslak; ad: string }>();
let sira = 0;
/** When each draft was opened on this computer. The draft itself carries no clock. */
const acildi = new Map<string, number>();
const dinleyici = new Set<() => void>();

function yayin(sonraki: Taslak[]) {
  liste = sonraki;
  for (const fn of dinleyici) fn();
}

export function taslaklariDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => {
    dinleyici.delete(fn);
  };
}

export function taslaklarOku(): readonly Taslak[] {
  return liste;
}

/** A draft that exists only in this page's memory: never saved to Drive, or changed since. One already marked sunuldu is done with. */
export const kayitsizMi = (t: Taslak): boolean => !t.gonderim && (!t.drive || Boolean(t.degisti));

export function taslakBul(id: string): Taslak | undefined {
  return liste.find((t) => t.id === id) ?? bekleyen.get(id)?.taslak;
}

export function taslaklarDosya(no: string): Taslak[] {
  return liste.filter((t) => t.dosyaNo === no);
}

export function taslakAc(dosya: KagitDosya, sablon: Sablon, talimat: string, zaman: string, kim: string): Taslak {
  sira += 1;
  const taslak = kagitKur(`b${sira}`, dosya, sablon, talimat, zaman, kim);
  acildi.set(taslak.id, zaman === "" ? Date.now() : (Date.parse(zaman) || Date.now()));
  degistir([taslak, ...liste]);
  return taslak;
}

/** A draft from an office template (a file of the Şablonlar folder): its paragraphs, and the template's own pattern for the "Şablona uygun" check. */
export function taslakSablondan(dosya: KagitDosya, sablonAdi: string, icerik: SablonIcerigi, zaman: string, kim: string): Taslak {
  sira += 1;
  const taslak: Taslak = {
    id: `b${sira}`,
    dosyaNo: dosya.kayitNo,
    ad: sablonAdi.trim().slice(0, 60) || "Şablondan belge",
    sablon: "Ofis şablonu",
    talimat: "",
    paragraflar: icerik.paragraflar,
    kalip: icerik.kalip,
    surumler: [{ no: 1, kim, ne: `İlk taslak · Ofis şablonu · ${sablonAdi.trim()}`, zaman }],
  };
  acildi.set(taslak.id, zaman === "" ? Date.now() : (Date.parse(zaman) || Date.now()));
  degistir([taslak, ...liste]);
  return taslak;
}

/** An unsaved draft whose body is the given text: paragraphs are the blocks between blank lines, the first one heads the paper. */
/** The first line of the history of a draft that an answer of the Agent made. */
const AGENT_SURUMU = "Asistan yanıtı · taslak";
/** The first line of the history of a blank page: what made it is the empty page itself. */
const BOS_SAYFA_SURUMU = "Boş sayfadan başlandı";

/** The draft was made from an answer of the Agent (the window then opens on the Agent tab). */
export function agentTaslagiMi(t: Taslak): boolean {
  return t.surumler.some((s) => s.ne === AGENT_SURUMU);
}

export function taslakMetinden(baslik: string, metin: string, zaman: string, kim: string, dosyaNo = ""): Taslak {
  sira += 1;
  const ad = istekGibiMi(baslik) ? belgeAdiOner(metin) : baslik;
  const bos: KagitDosya = { tur: "dava", kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };
  const temel = kagitKur(`b${sira}`, bos, "Şablonsuz", ad, zaman, kim);
  const bloklar = metin.split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b !== "");
  const paragraflar = (bloklar.length ? bloklar : [""]).map((m, i) => ({ id: `p${i + 1}`, rol: i === 0 ? ("baslik" as const) : ("govde" as const), metin: m }));
  const { oneri: _birak, ...kalan } = temel;
  void _birak;
  const taslak: Taslak = { ...kalan, ...(dosyaNo ? { dosyaNo } : {}), paragraflar, surumler: [{ no: 1, kim, ne: AGENT_SURUMU, zaman }] };
  acildi.set(taslak.id, zaman === "" ? Date.now() : (Date.parse(zaman) || Date.now()));
  degistir([taslak, ...liste]);
  return taslak;
}

/** A negotiated counterdraft, amendment or follow-up is a linked working copy. */
export function devamTaslagi(t:Taslak,ad:string,kim:string,zaman:string):Taslak {
  sira+=1;
  const yeni:Taslak={...t,id:"b"+sira,ad:ad.trim(),oncekiBelge:{id:t.id,ad:t.ad,surum:t.surumler[0]?.no ?? 1,...(t.drive?.id?{driveId:t.drive.id}:{})},surumler:[],degisti:zaman};
  delete yeni.drive;delete yeni.gonderim;delete yeni.akis;delete yeni.oneri;
  const dal=surumEkle(yeni,kim,"Önceki belgeden yeni çalışma",zaman);
  acildi.set(dal.id,Date.now());degistir([dal,...liste]);return dal;
}
/** True while a blank page still holds nothing the lawyer typed or inserted: no text, the name it was given, nothing attached. */
function bosKaldiMi(t: Taslak, ad: string): boolean {
  return t.ad === ad && t.paragraflar.every((p) => p.metin.trim() === "") && !t.atiflar?.length && !t.oneri && !t.gonderim && !t.drive;
}

/** "01.12 13:05" in Istanbul time. */
function kisaZaman(d: Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p["day"]}.${p["month"]} ${p["hour"]}:${p["minute"]}`;
}

/**
 * A blank page for a dosya, held in memory only. It is not in the list and not on the device until the first typed character
 * or inserted text reaches `taslakYaz`; opening the editor and leaving stores nothing. An existing draft is never touched:
 * every call is a new draft with its own id. Found by `taslakBul` meanwhile (a window needs it), never by `taslaklarOku`.
 */
export function bosTaslakAc(dosyaNo: string, kim = "oturum", simdi: Date = new Date()): Taslak {
  sira += 1;
  const ad = `Adsız taslak · ${kisaZaman(simdi)}`;
  const taslak: Taslak = {
    id: `b${sira}`,
    dosyaNo,
    ad,
    sablon: "Şablonsuz",
    talimat: "",
    paragraflar: [{ id: "p1", rol: "govde", metin: "" }],
    surumler: [{ no: 1, kim, ne: BOS_SAYFA_SURUMU, zaman: simdi.toISOString() }],
  };
  bekleyen.set(taslak.id, { taslak, ad });
  return taslak;
}

export function taslakYaz(taslak: Taslak) {
  const b = bekleyen.get(taslak.id);
  if (b && !liste.some((t) => t.id === taslak.id)) {
    if (bosKaldiMi(taslak, b.ad)) {
      bekleyen.set(taslak.id, { ...b, taslak });
      return;
    }
    // the first typed character or inserted text: the draft now exists, here and on the device
    bekleyen.delete(taslak.id);
    acildi.set(taslak.id, Date.now());
    degistir([taslak, ...liste]);
    return;
  }
  degistir(liste.map((t) => (t.id === taslak.id ? taslak : t)));
}

/** Drops an unsaved in-memory draft. Sheets and Drive are not touched. */
export function taslaklariTemizle(): void {
  saklamaPlaniniBirak();
  sira = 0;
  bekleyen.clear();
  acildi.clear();
  dogrulanacakTemizle();
  yayin([]);
}

/** The person at the keyboard and the device store of their drafts (set by the shell; see `taslakKisiKoy`). */
let kisi = "";
let saklama: Storage | null = null;
let not = "";

/** The one-line note of the last Çıkış: empty when all went well. */
export function taslakNotu(): string {
  return not;
}

function cihazDeposu(): Storage | null {
  if (saklama) return saklama;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** How long after a change the drafts are written to the device (audit N-07): typed text survives a crash or a closed tab. */
export const OTOMATIK_SAKLAMA_MS = 1000;
let saklamaSaati: ReturnType<typeof setTimeout> | null = null;
/** Moves on when the memory is emptied: a save planned before that must not write the empty memory over what was kept. */
let nesil = 0;

function saklamaPlaniniBirak(): void {
  nesil += 1;
  if (saklamaSaati !== null) clearTimeout(saklamaSaati);
  saklamaSaati = null;
}

function otomatikSakla(): void {
  if (saklamaSaati !== null) clearTimeout(saklamaSaati);
  saklamaSaati = null;
  const [sahip, bu] = [kisi, nesil];
  if (!sahip) return;
  // after the stored drafts have arrived: a save before that would wipe them
  void yukleme.then(() => {
    if (kisi === sahip && nesil === bu) taslaklariSakla(new Date());
  });
}

/** A change the person made: shown now, written to this device a moment later. */
function degistir(sonraki: Taslak[]): void {
  yayin(sonraki);
  if (saklamaSaati === null) saklamaSaati = setTimeout(otomatikSakla, OTOMATIK_SAKLAMA_MS);
}

// a tab that is hidden or closed does not wait for the timer
if (typeof window !== "undefined") {
  const hemen = () => {
    if (saklamaSaati !== null) otomatikSakla();
  };
  window.addEventListener("pagehide", hemen);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hemen();
  });
}

/** The drafts worth keeping on the device: unsaved or changed ones. A draft saved to Drive and unchanged lives in Drive. */
function saklanacaklar() {
  return liste.map((t) => ({ taslak: t, acildi: acildi.get(t.id) ?? Date.now() }));
}

/** The write that is running (or the last one): Çıkış waits for it before it reads the note or leaves the page. */
let yazma: Promise<void> = Promise.resolve();
/** The load that is running: the drafts of a person who just took the keyboard. */
let yukleme: Promise<void> = Promise.resolve();

export const taslakYazmaBekle = (): Promise<void> => yazma;
export const taslakYuklemeBekle = (): Promise<void> => yukleme;

/**
 * Writes the person's drafts to this device, encrypted. The drafts are taken NOW (the memory is emptied right after) and the
 * encrypted write follows; `taslakYazmaBekle()` says when it is done. Never throws: a refusal becomes the note "Taslaklar bu
 * cihazda saklanamadı". On a shared computer nothing is written at all.
 */
function taslaklariSakla(simdi: Date): void {
  not = "";
  if (!kisi) return;
  const depo = cihazDeposu();
  if (ortakMi(depo)) return;
  const sahip = kisi;
  const paket = saklanacaklar();
  yazma = yazma
    .then(async () => {
      const s = depo ? await taslakSakla(depo, sahip, paket, simdi) : { ok: false, atilan: 0 };
      if (!s.ok) not = "neden" in s && s.neden === "sifreleme" ? "Taslaklar bu cihazda saklanamadı (bu tarayıcı şifreleyemiyor)" : "Taslaklar bu cihazda saklanamadı";
      else if (s.atilan > 0) not = `En fazla 25 taslak saklanır; en eski ${s.atilan} taslak bırakıldı.`;
    })
    .catch(() => {
      not = "Taslaklar bu cihazda saklanamadı";
    });
}

/**
 * Tells the store who is at the keyboard. A new person gets their own drafts back from this device (the memory was
 * emptied for them already by the session): they are decrypted and arrive a moment later (`taslakYuklemeBekle()`); nobody
 * (signed out) leaves the memory empty. The same person again: nothing.
 */
export function taslakKisiKoy(eposta: string, simdi: Date = new Date(), depo?: Storage): void {
  if (depo) saklama = depo;
  const yeni = eposta.trim().toLowerCase();
  if (yeni === kisi) return;
  saklamaPlaniniBirak();
  kisi = yeni;
  if (!yeni) return;
  const depoSecili = cihazDeposu();
  // a shared computer never brings drafts back (and never kept any)
  if (!depoSecili || ortakMi(depoSecili)) return;
  yukleme = yukleme
    .then(async () => {
      const { kayitlar } = await taslakOku(depoSecili, yeni, simdi);
      // the person may have changed again while the keys were opened
      if (kayitlar.length === 0 || kisi !== yeni) return;
      const kullanilan = new Set(liste.map(t => t.id));
      for (const k of kayitlar) {
        const n = /^b(\d+)$/.exec(k.taslak.id);
        if (n) sira = Math.max(sira, Number(n[1]));
      }
      const geri = kayitlar.map((k) => {
        const t = kullanilan.has(k.taslak.id) ? { ...k.taslak, id: "b"+(++sira) } : k.taslak;
        kullanilan.add(t.id);
        acildi.set(t.id, k.acildi);
        return t;
      });
      yayin([...geri, ...liste]);
    })
    .catch(() => undefined);
}

/** "Taslaklarımı bu cihazdan sil": this person's copies (and their key) on the device and in memory. Drive is never touched. */
export async function taslakSaklamayiSil(depo?: Storage): Promise<boolean> {
  const d = depo ?? cihazDeposu();
  taslaklariTemizle();
  not = "";
  return d && kisi ? await taslakDepodanSil(d, kisi) : true;
}

/** The drafts as a device-text store: Çıkış and a change of person write them under the person's key and empty the memory; 30 days drops the old. */
export const taslakDeposu: CihazMetniDeposu = {
  temizle() {
    const n = liste.length;
    taslaklariSakla(new Date());
    taslaklariTemizle();
    return n;
  },
  yasliTemizle(simdi, gun) {
    const kalan = liste.filter((t) => !yasliMi(acildi.get(t.id), simdi, gun));
    const n = liste.length - kalan.length;
    if (n > 0) {
      for (const t of liste) if (!kalan.includes(t)) acildi.delete(t.id);
      yayin(kalan);
    }
    return n;
  },
};

export function taslakSil(id: string): boolean {
  if (bekleyen.delete(id)) return true;
  if (!liste.some((t) => t.id === id)) return false;
  dogrulanacakSil(id);
  degistir(liste.filter((t) => t.id !== id));
  return true;
}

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

/** Acknowledges the uploaded paper while retaining edits made during the upload. */
export function driveKaydiTamamla(yuklenen: Taslak, simdiki: Taslak, drive: NonNullable<Taslak["drive"]>, kim: string, zaman: string): Taslak {
  const kayit = surumEkle({ ...yuklenen, surumler: simdiki.surumler }, kim, `Drive'a kaydedildi · v${drive.no} · ${drive.ad.split(".").pop()}`, zaman);
  const sonuc = { ...simdiki, surumler: kayit.surumler, drive };
  if (simdiki === yuklenen) delete sonuc.degisti;
  return sonuc;
}

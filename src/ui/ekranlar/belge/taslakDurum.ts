import type { CihazMetniDeposu } from "../../../oturum/cihazMetni";
import { yasliMi } from "../../../oturum/cihazMetni";
import { kagitKur, type KagitDosya, type Sablon, type Taslak } from "../../../alan/belge/sorgular";
import type { SablonIcerigi } from "../../../alan/belge/sablonBelge";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import { dogrulanacakGeriKoy, dogrulanacakOku, dogrulanacakSil, dogrulanacakTemizle } from "./dogrulanacak";
import { belgeAdiOner, istekGibiMi, surumEkle } from "./taslakIslemleri";
import { taslakDepodanSil, taslakOku, taslakSakla, type TaslakKaydi, type UzakIz } from "./taslakKalici";
import { degistiMi, eskiKimlik, esitle, sonGonderim, uzagaGider, yeniKimlik, type EsitDeposu, type EsitSonucu } from "./taslakEsitle";
import type { TaslakKapisi } from "../../../oturum/taslakTipleri";

let liste: Taslak[] = [];
/** Blank pages that were opened but not yet written on: held in memory only, never listed, never stored (contract C-A5). */
const bekleyen = new Map<string, { taslak: Taslak; ad: string }>();
let sira = 0;
/** When each draft was opened on this computer. The draft itself carries no clock. */
const acildi = new Map<string, number>();
/** The drafts of a case: where each stands in the office database. */
const uzaklar = new Map<string, UzakIz>();
/** Ids only, never text: deleted here and not yet archived there; removed from this computer and not to be brought back. */
let silinen = new Set<string>();
let atla: Record<string, number> = {};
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
/** The first line of the history of a draft that an answer of the Asistan made. */
const AGENT_SURUMU = "Asistan yanıtı · taslak";
/** The first line of the history of a blank page: what made it is the empty page itself. */
const BOS_SAYFA_SURUMU = "Boş sayfadan başlandı";

/** The draft was made from an answer of the Asistan (the window then opens on the Asistan tab). */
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

/** The paper just made from an answer keeps which answer it was. */
export function taslagiYanitaBagla(id: string, an: number): void {
  const t = liste.find((x) => x.id === id);
  if (t) taslakYaz({ ...t, yanit: an });
}

/** A negotiated counterdraft, amendment or follow-up is a linked working copy. */
export function devamTaslagi(t:Taslak,ad:string,kim:string,zaman:string):Taslak {
  sira+=1;
  const yeni:Taslak={...t,id:"b"+sira,ad:ad.trim(),oncekiBelge:{id:t.id,ad:t.ad,surum:t.surumler[0]?.no ?? 1,...(t.drive?.id?{driveId:t.drive.id}:{})},surumler:[],degisti:zaman};
  delete yeni.drive;delete yeni.gonderim;delete yeni.akis;delete yeni.oneri;delete yeni.yanit;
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
  esitPlaniniBirak();
  sira = 0;
  bekleyen.clear();
  acildi.clear();
  uzaklar.clear();
  // what is to be archived or not taken back stays: it belongs to the person, and `esitIziniOku` replaces it for the next one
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

function saklamaPlanla(): void {
  if (saklamaSaati === null) saklamaSaati = setTimeout(otomatikSakla, OTOMATIK_SAKLAMA_MS);
}

/** A change the person made: shown now, written to this device a moment later, sent to the office database a little after. */
function degistir(sonraki: Taslak[]): void {
  yayin(sonraki);
  saklamaPlanla();
  esitlemePlanla();
}

/** A change that came from the office database. */
function esitDegistir(sonraki: Taslak[]): void {
  yayin(sonraki);
  saklamaPlanla();
}

// a tab that is hidden or closed does not wait for the timer
if (typeof window !== "undefined") {
  const hemen = () => {
    if (saklamaSaati !== null) otomatikSakla();
    if (esitSaati !== null) void taslaklariEsitle();
  };
  window.addEventListener("pagehide", hemen);
  window.addEventListener("online", () => esitlemePlanla(0));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hemen();
    // back at this computer: what another one wrote is fetched
    else if (Date.now() - sonTur > ESITLEME_AZAMI_MS) esitlemePlanla(0);
  });
}

/** The drafts kept on the device: every open one, also one saved to Drive and unchanged (the store does not track "unchanged"; skipping a draft could lose text). */
function saklanacaklar(): TaslakKaydi[] {
  return liste.map(kaydiYap);
}

function kaydiYap(t: Taslak): TaslakKaydi {
  const kontrol = dogrulanacakOku(t.id);
  // a case draft gets its name in the database before it is first kept, so every copy of it carries the same one
  if (uzagaGider(t) && !uzaklar.has(t.id)) uzaklar.set(t.id, { kimlik: yeniKimlik(), surum: 0, iz: "" });
  const uzak = uzaklar.get(t.id);
  return { taslak: t, acildi: acildi.get(t.id) ?? Date.now(), ...(kontrol ? { kontrol } : {}), ...(uzak ? { uzak } : {}) };
}

/** The write that is running (or the last one): Çıkış waits for it before it reads the note or leaves the page. */
let yazma: Promise<void> = Promise.resolve();
/** The load that is running: the drafts of a person who just took the keyboard. */
let yukleme: Promise<void> = Promise.resolve();

/** The last send at Çıkış. */
let sonGonderme: Promise<void> = Promise.resolve();
export const taslakYazmaBekle = (): Promise<void> => Promise.all([yazma, sonGonderme]).then(() => undefined);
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
  esitPlaniniBirak();
  kisi = yeni;
  if (!yeni) return;
  esitIziniOku();
  const depoSecili = cihazDeposu();
  // a shared computer never brings drafts back from the device (and never kept any); the case drafts come from the office
  if (!depoSecili || ortakMi(depoSecili)) {
    esitlemePlanla(0);
    return;
  }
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
        if (k.kontrol) dogrulanacakGeriKoy(t.id, k.kontrol);
        const uzak = k.uzak ?? (uzagaGider(k.taslak) ? { kimlik: eskiKimlik(yeni, k.taslak), surum: 0, iz: "" } : undefined);
        if (uzak) uzaklar.set(t.id, uzak);
        return t;
      });
      yayin([...geri, ...liste]);
    })
    .catch(() => undefined)
    .then(() => {
      if (kisi === yeni) esitlemePlanla(0);
    });
}

/** "Taslaklarımı bu cihazdan sil": this person's copies (and their key) on the device and in memory. Drive is never touched. */
export async function taslakSaklamayiSil(depo?: Storage): Promise<boolean> {
  const d = depo ?? cihazDeposu();
  // the office keeps the case drafts; this computer does not take them back until they are worked on elsewhere
  const buradan = Object.fromEntries([...uzaklar.values()].filter((u) => u.surum > 0).map((u) => [u.kimlik, u.surum]));
  atla = { ...atla, ...buradan };
  taslaklariTemizle();
  esitIziniYaz();
  not = "";
  return d && kisi ? await taslakDepodanSil(d, kisi) : true;
}

/** The drafts as a device-text store: Çıkış and a change of person write them under the person's key and empty the memory; 30 days drops the old. */
export const taslakDeposu: CihazMetniDeposu = {
  temizle() {
    const n = liste.length;
    taslaklariSakla(new Date());
    sonKezGonder();
    taslaklariTemizle();
    return n;
  },
  yasliTemizle(simdi, gun) {
    const kalan = liste.filter((t) => !yasliMi(acildi.get(t.id), simdi, gun));
    const n = liste.length - kalan.length;
    if (n > 0) {
      for (const t of liste) {
        if (kalan.includes(t)) continue;
        // dropped by age from this computer; the office keeps its copy
        acildi.delete(t.id);
        uzaklar.delete(t.id);
      }
      yayin(kalan);
    }
    return n;
  },
};

export function taslakSil(id: string): boolean {
  if (bekleyen.delete(id)) return true;
  if (!liste.some((t) => t.id === id)) return false;
  dogrulanacakSil(id);
  const uzak = uzaklar.get(id);
  if (uzak) {
    silinen.add(uzak.kimlik);
    uzaklar.delete(id);
    esitIziniYaz();
  }
  degistir(liste.filter((t) => t.id !== id));
  return true;
}

// ---------- the copy in the office database (2.29, the rules are in `taslakEsitle`) ----------

/** How long after the last change a draft goes up, and the longest a change waits while typing goes on. */
export const ESITLEME_MS = 15_000;
export const ESITLEME_AZAMI_MS = 60_000;
let kapi: TaslakKapisi | null = null;
let esitSaati: ReturnType<typeof setTimeout> | null = null;
let ilkBekleyen = 0;
let sonTur = 0;
let kosan: Promise<void> | null = null;
let tekrar = false;

const esitAnahtari = (k: string) => `kcd2:taslak-esit:${k}`;

function esitIziniOku(): void {
  silinen = new Set();
  atla = {};
  const depo = cihazDeposu();
  if (!kisi || !depo || ortakMi(depo)) return;
  try {
    const o = JSON.parse(depo.getItem(esitAnahtari(kisi)) ?? "{}") as { sil?: unknown; atla?: unknown };
    if (Array.isArray(o.sil)) silinen = new Set(o.sil.filter((x): x is string => typeof x === "string"));
    if (o.atla && typeof o.atla === "object") atla = Object.fromEntries(Object.entries(o.atla).filter((x): x is [string, number] => typeof x[1] === "number"));
  } catch {
    /* damaged: nothing to remember */
  }
}

function esitIziniYaz(): void {
  const depo = cihazDeposu();
  if (!kisi || !depo || ortakMi(depo)) return;
  try {
    if (silinen.size === 0 && Object.keys(atla).length === 0) depo.removeItem(esitAnahtari(kisi));
    else depo.setItem(esitAnahtari(kisi), JSON.stringify({ sil: [...silinen], atla }));
  } catch {
    /* a full or closed store: memory still knows */
  }
}

function esitPlaniniBirak(): void {
  if (esitSaati !== null) clearTimeout(esitSaati);
  esitSaati = null;
  ilkBekleyen = 0;
}

function esitlemePlanla(ms: number = ESITLEME_MS): void {
  if (!kapi || !kisi) return;
  const simdi = Date.now();
  if (!ilkBekleyen) ilkBekleyen = simdi;
  const bekle = Math.max(0, Math.min(ms, ilkBekleyen + ESITLEME_AZAMI_MS - simdi));
  if (esitSaati !== null) clearTimeout(esitSaati);
  esitSaati = setTimeout(() => void taslaklariEsitle(), bekle);
}

const esitDeposu: EsitDeposu = {
  kayitlar: saklanacaklar,
  bul(id) {
    const t = liste.find((x) => x.id === id);
    return t ? kaydiYap(t) : undefined;
  },
  yerineKoy(id, k) {
    acildi.set(id, k.acildi);
    if (k.uzak) uzaklar.set(id, k.uzak);
    if (k.kontrol) dogrulanacakGeriKoy(id, k.kontrol);
    else dogrulanacakSil(id);
    esitDegistir(liste.map((t) => (t.id === id ? { ...k.taslak, id } : t)));
  },
  ekle(k) {
    sira += 1;
    const id = `b${sira}`;
    acildi.set(id, k.acildi);
    if (k.uzak) uzaklar.set(id, k.uzak);
    if (k.kontrol) dogrulanacakGeriKoy(id, k.kontrol);
    esitDegistir([...liste, { ...k.taslak, id }]);
  },
  cikar(id) {
    acildi.delete(id);
    uzaklar.delete(id);
    dogrulanacakSil(id);
    esitDegistir(liste.filter((t) => t.id !== id));
  },
  uzakKoy(id, uzak) {
    if (uzak) uzaklar.set(id, uzak);
    else uzaklar.delete(id);
    saklamaPlanla();
  },
  adKoy(id, ad) {
    esitDegistir(liste.map((t) => (t.id === id ? { ...t, ad } : t)));
  },
  silinenler: () => [...silinen],
  silinecek(kimlik) {
    silinen.add(kimlik);
    esitIziniYaz();
  },
  silindi(kimlik) {
    silinen.delete(kimlik);
    esitIziniYaz();
  },
  atlanan: (kimlik) => atla[kimlik],
};

/** The server that keeps the case drafts, or none (set by the shell). */
export function taslakKapisiKoy(k: TaslakKapisi | null): void {
  kapi = k;
  if (k) esitlemePlanla(0);
  else esitPlaniniBirak();
}

/** One round with the office database now (or after the one that is running). */
export function taslaklariEsitle(simdi?: Date): Promise<void> {
  if (kosan) {
    tekrar = true;
    return kosan;
  }
  kosan = (async () => {
    do {
      tekrar = false;
      await birTur(simdi);
    } while (tekrar);
  })()
    .catch(() => undefined)
    .finally(() => {
      kosan = null;
    });
  return kosan;
}

async function birTur(simdi?: Date): Promise<void> {
  esitPlaniniBirak();
  const [k, sahip] = [kapi, kisi];
  if (!k || !sahip) return;
  await yukleme;
  const bu = nesil;
  const surdur = () => kisi === sahip && nesil === bu;
  if (!surdur()) return;
  sonTur = Date.now();
  const s = await esitle(esitDeposu, { kapi: k, kisi: sahip, simdi: simdi ?? new Date(), surdur });
  if (!surdur()) return;
  esitSonucuSoyle(s);
  if (s.yeniden) esitlemePlanla(3000);
  else if (s.hata) esitlemePlanla(ESITLEME_AZAMI_MS);
}

/** Çıkış or another person: what has not gone up yet goes now, from a copy, because the memory is emptied right after. */
function sonKezGonder(): void {
  const [k, sahip] = [kapi, kisi];
  if (!k || !sahip) return;
  const kopya = saklanacaklar();
  const bekleyenSil = new Set(silinen);
  if (bekleyenSil.size === 0 && !kopya.some((x) => uzagaGider(x.taslak) && degistiMi(x))) return;
  const depo = cihazDeposu();
  const ortak = ortakMi(depo);
  const bul = (id: string) => kopya.findIndex((x) => x.taslak.id === id);
  const degis = (id: string, f: (x: TaslakKaydi) => TaslakKaydi) => {
    const i = bul(id);
    const x = kopya[i];
    if (x) kopya[i] = f(x);
  };
  const kopyaDeposu: EsitDeposu = {
    kayitlar: () => [...kopya],
    bul: (id) => kopya[bul(id)],
    yerineKoy: () => undefined,
    ekle: () => undefined,
    cikar: () => undefined,
    uzakKoy: (id, uzak) => degis(id, ({ uzak: _eski, ...x }) => (uzak ? { ...x, uzak } : x)),
    adKoy: (id, ad) => degis(id, (x) => ({ ...x, taslak: { ...x.taslak, ad } })),
    silinenler: () => [...bekleyenSil],
    silinecek: (x) => void bekleyenSil.add(x),
    silindi: (x) => void bekleyenSil.delete(x),
    atlanan: () => undefined,
  };
  const gonderilemedi = () => {
    not = ortak ? "Son değişiklikler büro kayıtlarına gönderilemedi; ortak bilgisayarda saklanmaz." : "Son değişiklikler büro kayıtlarına gönderilemedi; bu bilgisayarda duruyor.";
  };
  let bitti = false;
  const is = sonGonderim(kopyaDeposu, { kapi: k, kisi: sahip, simdi: new Date(), surdur: () => !bitti })
    .then(async (s) => {
      if (s.hata || s.buyuk.length) gonderilemedi();
      if (!ortak && depo) {
        // what was agreed is remembered, so the next sign-in does not take these for another computer's work
        await yazma;
        await taslakSakla(depo, sahip, kopya, new Date());
        if (bekleyenSil.size === 0 && Object.keys(atla).length === 0) depo.removeItem(esitAnahtari(sahip));
      }
    })
    .catch(gonderilemedi);
  // a line that does not answer never holds Çıkış for long
  sonGonderme = new Promise<void>((tamam) => {
    const saat = setTimeout(() => {
      bitti = true;
      gonderilemedi();
      tamam();
    }, SON_GONDERIM_MS);
    void is.then(() => {
      clearTimeout(saat);
      tamam();
    });
  });
}
export const SON_GONDERIM_MS = 5000;

/** The one thing the shell says about the copies: a draft changed twice, one too big, or the office not reachable. */
let esitNotu = "";
let hataSayisi = 0;
const soylenenBuyuk = new Set<string>();
const notDinleyici = new Set<() => void>();
const GONDERILEMIYOR = "Taslaklar şu an büro kayıtlarına gönderilemiyor; bu bilgisayarda duruyor, yeniden denenecek.";

function esitNotuKoy(metin: string): void {
  if (metin === esitNotu) return;
  esitNotu = metin;
  for (const fn of notDinleyici) fn();
}

function esitSonucuSoyle(s: EsitSonucu): void {
  hataSayisi = s.hata ? hataSayisi + 1 : 0;
  const buyuk = s.buyuk.find((ad) => !soylenenBuyuk.has(ad));
  if (s.cakisan.length) esitNotuKoy(`“${s.cakisan[0]}” başka bir bilgisayarda da değişmişti. İki hâli de duruyor; buradakinin adının sonunda “(bu bilgisayardaki)” yazıyor.`);
  else if (buyuk) {
    soylenenBuyuk.add(buyuk);
    esitNotuKoy(`“${buyuk}” büro kayıtlarına sığmayacak kadar büyük; yalnız bu bilgisayarda duruyor.`);
  } else if (hataSayisi >= 2) esitNotuKoy(GONDERILEMIYOR);
  else if (!s.hata && esitNotu === GONDERILEMIYOR) esitNotuKoy("");
}

export const taslakEsitNotu = (): string => esitNotu;
export function taslakEsitNotunuDinle(fn: () => void): () => void {
  notDinleyici.add(fn);
  return () => void notDinleyici.delete(fn);
}
export const taslakEsitNotunuKapat = (): void => esitNotuKoy("");

/** An own draft made from a colleague's (2.29): theirs stays as it is; the Drive file, the marks and the history are not taken over. */
export function taslakKopyaAl(kaynak: Taslak, kimden: string, kim: string, zaman: string): Taslak {
  sira += 1;
  const { drive: _d, gonderim: _g, degisti: _z, oneri: _o, akis: _a, ekler: _e, yanit: _y, ...kalan } = kaynak;
  void [_d, _g, _z, _o, _a, _e, _y];
  const yeni: Taslak = { ...kalan, id: `b${sira}`, ad: `${kaynak.ad} (kopya)`, surumler: [{ no: 1, kim, ne: `${kimden} taslağından kopya`, zaman }] };
  acildi.set(yeni.id, Date.parse(zaman) || Date.now());
  degistir([yeni, ...liste]);
  return yeni;
}

/** Acknowledges the uploaded paper while retaining edits made during the upload. */
/** The same paper on the template's new version (2.24): a new draft; the one it came from stays as it was. */
export function taslakYeniAsilla(eski: Taslak, asil: NonNullable<Taslak["asil"]>, paragraflar: Taslak["paragraflar"], kim: string, zaman: string): Taslak {
  sira += 1;
  const { drive: _d, gonderim: _g, degisti: _z, oneri: _o, inceleme: _i, yanit: _y, ...kalan } = eski;
  void [_d, _g, _z, _o, _i, _y];
  const yeni: Taslak = { ...kalan, id: `b${sira}`, asil, paragraflar, surumler: [{ no: 1, kim, ne: "Şablonun yeni hâliyle açıldı", zaman }] };
  acildi.set(yeni.id, Date.parse(zaman) || Date.now());
  degistir([yeni, ...liste]);
  return yeni;
}

export function driveKaydiTamamla(yuklenen: Taslak, simdiki: Taslak, drive: NonNullable<Taslak["drive"]>, kim: string, zaman: string): Taslak {
  const kayit = surumEkle({ ...yuklenen, surumler: simdiki.surumler }, kim, `Drive'a kaydedildi · v${drive.no} · ${drive.ad.split(".").pop()}`, zaman);
  const sonuc = { ...simdiki, surumler: kayit.surumler, drive };
  if (simdiki === yuklenen) delete sonuc.degisti;
  return sonuc;
}

export * from "./taslakIslemleri";

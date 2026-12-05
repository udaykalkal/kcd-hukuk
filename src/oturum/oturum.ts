import { istekRolu, rolKimligi, varsayilanModel } from "./asistanModeller";
import { modelButcesi } from "./modelButcesi";
import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Red, type Sonuc, type Yanit } from "../cekirdek/yanit";
import { cihazDeposu, type Depo } from "../google/depo";
import type { SheetsPlug } from "../google/sheets";
import type { Plan } from "../veri/plan";
import { yurut } from "../veri/yurutucu";
import { baglan as baglanOku, baglantiyiYenile, type Magaza } from "./baglan";
import { sablonEslemeYaz } from "./sablonEsleme";
import { bekleyenKur, oturumSonuOzeti, type BekleyenOge, type OturumSonuOzeti } from "./bekleyen";
import { bekleyenIslemleri } from "./bekleyenIslem";
import { baglamKur } from "./komut";
import { boyaBekleyenler, IYIMSER_KOMUTLAR, iyimserGeriAl, iyimserYama } from "./iyimser";
import { degisimleriBirlestir, pasifleriBirlestir, type Degisim } from "./degisim";
import type { PasifKayit } from "../alan/dosya/depo";
import { geriKur } from "./geri";
import { kirliKayitlar, takipKur, type TakvimDurumu } from "./takip";
import { takvimBaglaKur, type TakvimBaglamaDurumu, type TakvimOnizlemesi, type TakvimUygulama } from "./takvimBagla";
import type { BaglamaSecimi } from "../alan/takvim/sorguBaglama";
import type { DrivePlug } from "../google/drive";
import type { BuroKapisi } from "../google/buro";
import type { TaslakKapisi } from "../google/taslak";
import type { YedekKapisi } from "../google/yedek";
import type { TakvimPlug } from "../google/takvim";
import { bilgiOnbellekli, type BilgiDeposu } from "../google/bilgiOnbellek";
import { kararKos } from "./karar";
import { ayarYamasi, dokunulanlariYenile, type KomutYaniti } from "./komutKos";
import type { KomutAdi, KomutGirdi } from "./komutlar";
import { bugun as bugunIstanbul } from "../cekirdek/tarih";
import { cihazMetniKur, type CihazMetni } from "./cihazMetni";
import { acilisDurumu, isaretciOku, isaretciSec, profilOku, profilSil, profilYaz, type AcilisDurumu, type Isaretci, type Profil } from "./isaretci";
import { SAHTE_YAPI } from "../cekirdek/yapi";
import { hesapDosyasiOku, kisiKimlikten, kisiSec as kisiSecKarar } from "./kisi";
import type { AnahtarDurumu, AnahtarOzeti, AnahtarSaglik, AnahtarSaglikDurumu, BelgeKaynagi, BelgeKlasorIstegi, BelgeKlasorSonucu, BelgeKlasoru, BelgeKoku, BelgeMetni, BelgeOgesi, ModelGrubu, ModelSecenekleri, PdfSatiri } from "../google/aktarici";
import { sor, type ClaudeHost, type ModelYanit } from "../google/claude";
import { hazirla, type Istek } from "../gizlilik";
import { gizlenecekTutarlar } from "./gizlenecek";
import type { Kurus } from "../cekirdek/para";

export type { AnahtarDurumu, AnahtarOzeti, AnahtarSaglik, AnahtarSaglikDurumu, BelgeKlasoru, BelgeKoku, BelgeMetni, BelgeOgesi, ModelGrubu, ModelSecenekleri };

/** What a screen or a service hands over for a model request; the session adds who, when, what to hide and the office instruction. */
/** How a screen follows a model answer while it is written, and stops it. */
export interface ModelAkisi {
  parca?: (parca: string) => void;
  sinyal?: AbortSignal;
}
/** Every field of the gate's request that a caller may set; the session adds who, when, what to hide and the office instruction. */
export type ModelIstegi = Pick<Istek, "is" | "soru" | "belgeler"> & Partial<Omit<Istek, "is" | "soru" | "belgeler" | "gizlenecekTutarlar" | "simdi" | "kim" | "talimat" | "kapi">> & {
  /** The effort this call asks for when the person fixed none (a two-step draft: medium, then high). The person's own choice always wins. */
  efor?: string;
  /** The screen's own estimate of how much this question needs (`turKur`). Weaker than any choice: the relay takes it only when neither the person nor the office's role fixed an effort. Never read by the gate. */
  eforOnerisi?: "low" | "medium" | "high";
  /** A plain question of a free conversation: the provider's own web search may be used (2.22.1). Never read by the gate. */
  web?: boolean;
};

/** The person's own choice for their questions, kept on this device. Empty = the key's default. */
export interface ModelSecimi {
  model: string;
  efor: string;
  /** The key the person chose: "kendi:<id>" or "ofis:<id>". Absent = the person's first key, else the office's. */
  anahtar?: string;
}

/** The model options as the session hands them on: with a notice once when the stored key was gone and the choice moved. */
export type ModelSecenekleriOturum = ModelSecenekleri & { bildirim?: string };

/** The host's key store (the relay): a key goes in once and only its last four characters ever come back. */
export interface AnahtarKasasi {
  durum(): Promise<Sonuc<AnahtarDurumu>>;
  koy(anahtar: string, kapsam: "kendi" | "ofis", secenek?: { saglayici?: string; taban?: string; ad?: string; model?: string }): Promise<Sonuc<AnahtarOzeti | null>>;
  /** One key by its id, or (no id) every key of that owner. */
  sil(kapsam: "kendi" | "ofis", id?: string): Promise<Sonuc<void>>;
  /** "Anahtarı yenile": the key with this id gets a new secret; id, name, provider and roles stay. */
  yenile(id: string, anahtar: string, kapsam: "kendi" | "ofis"): Promise<Sonuc<AnahtarOzeti | null>>;
  /** The models of every key this person may use, and the effort levels. */
  modeller(): Promise<Sonuc<ModelSecenekleri>>;
  /** One tiny question with a choice: does it work? */
  dene(secim: { anahtar?: string; model?: string; efor?: string; ucretsiz?: boolean; kisa?: boolean }): Promise<Sonuc<{ model: string; denenemedi?: boolean }>>;
}

/** What the session needs from the outside. Screens never build this: the page does, once. */
export interface OturumKaynagi {
  depo: Depo;
  /** Who is signed in right now: the e-mail, null when nobody is, undefined when that cannot be asked (offline). */
  simdikiKisi?: () => Promise<string | null | undefined>;
  /** The Sheets source picked for this connect (proved against the connection file), or null when nobody can serve. */
  sheets: (baglantiDosyasi: string) => Promise<SheetsPlug | null>;
  simdi: () => Date;
  uuid: () => string;
  /** This device's name in the shared app database (kept in browser storage). Default "yerel". */
  cihaz?: string;
  /** New record numbers from the relay (one counter, under the file's write lock); absent or null answers mean local numbering. */
  numaraAyir?: (dosya: string, onek: string, etiket: string, adet: number, en: number) => Promise<number | null>;
  /** Opens the expense ledger of a year through the relay (`SheetsDb.masrafDefteriAc`); absent where the host has no such door. */
  masrafDefteriAc?: (yil: number) => Promise<Sonuc<{ id: string; ad: string; acildi: boolean }>>;
  /** The Calendar source, or null when nobody can serve it (the chip then says so). Optional: a page with no Calendar still works. */
  takvim?: (baglantiDosyasi: string) => Promise<TakvimPlug | null>;
  /** The Drive source, or null when nobody can serve it (documents then stay in memory). */
  drive?: (baglantiDosyasi: string) => Promise<DrivePlug | null>;
  /** Waits this many milliseconds (default: a real timer). A test passes one that returns at once. */
  bekle?: (ms: number) => Promise<void>;
  /** Forms that are open and unsaved, counted in the end-of-session dialog (K-040). */
  kirliFormlar?: () => string[];
  /** The e-mail the host has proved for whoever is at the keyboard (the relay's Google sign-in, Y-49), or null. */
  kimlik?: () => Promise<string | null>;
  /** The made-up person of the test copy, chosen as soon as the office is read. The published page never sets it. */
  denemeKisisi?: { eposta: string; sifre: string };
  /** The host already knows the file and the person: connect at open, so nobody presses "Tablolara bağlan" (Y-49). */
  otomatikBaglan?: boolean;
  /** The model source of this host (the relay adds the key), or null when there is none now. */
  model?: () => ClaudeHost | null;
  /** The host's key store, when it has one. */
  anahtarKasasi?: AnahtarKasasi;
  /** Where "Çıkış" must send the browser so the host's own sign-in ends too. */
  cikisAdresi?: string;
  /** The office's Drive folders for browsing, searching and reading documents, when the host can reach them. */
  belgeler?: BelgeKaynagi;
  /** Backup, restore and maintenance, when the host can do them (the relay, for the yönetici). */
  yedek?: YedekKapisi;
  /** "Büro ekle": only behind the relay. */
  buro?: BuroKapisi;
  /** The drafts of a case in the office database (2.29): only where a server keeps them. */
  taslak?: TaslakKapisi;
}

export type OturumAsamasi = "bos" | "okunuyor" | "bagli" | "ulasilamadi" | "baglanti_hatali" | "kaynak_yok";

export interface OturumDurumu {
  /** Null until `ac()` has looked at this device. */
  acilis: AcilisDurumu | null;
  isaretci: Isaretci | null;
  profil: Profil | null;
  asama: OturumAsamasi;
  ilerleme: { okunan: number; toplam: number } | null;
  magaza: Magaza | null;
  /** Cells that someone else changed since this session read them (kept in memory; "Tamam" on a mark removes it). */
  degisimler: readonly Degisim[];
  /** Records whose row vanished from the sheet since they were read: "Geri getir" can write them back (K-069). */
  pasifler: readonly PasifKayit[];
  /** "Google Takvim ile eşit" or "Takvim'e ulaşılamıyor": what the Calendar side of the last writes came to. */
  takvim: TakvimDurumu;
  /** The last refusal of a session operation, in plain data. Cleared by the next operation. */
  red: Red | null;
  /** This device's waiting list: changes that did not reach the sheet yet (K-039). */
  bekleyen: readonly BekleyenOge[];
  /** False when the list could not be stored in the app database: it is only in memory and closing the page must warn (D-65). */
  bekleyenKalici: boolean;
  /** The sign-in ran out while the page was open: changes wait until the same person signs in again. */
  girisGerekli: boolean;
  /** Set when Çıkış, a change of person or a disconnect was asked while changes wait: the end-of-session dialog (K-040). */
  oturumSonu: OturumSonuOzeti | null;
  /** Which operation the dialog is holding back, so "Vazgeç ve kapat" can ask for that one again. */
  oturumSonuIslem: "cikis" | "kes" | "profil" | null;
  /** This device's name in the app database. */
  cihaz: string;
  /** The host proves who is at the keyboard (the relay's Google sign-in, Y-49): no account chooser and no password box. */
  kimlikli: boolean;
  /** This host can reach a model (the key lives at the host, never in the page). */
  modelli: boolean;
  /** Where the browser goes after "Çıkış" on this host, or null. */
  cikisAdresi: string | null;
  /** The model and effort the next request uses: the person's default until they pick another on a screen. */
  modelSecimi: ModelSecimi;
  /** The person's default on this device: what a reload comes back to. */
  modelVarsayilan: ModelSecimi;
  /** This host can browse and read the office's Drive documents. */
  belgeli: boolean;
}

export interface Oturum {
  al(): OturumDurumu;
  abone(f: () => void): () => void;
  /** Page open: reads the device pointer and profile. Never connects by itself (K-027). */
  ac(): Promise<void>;
  /** "Bağlantı dosyasını seç": a pasted link or id. A changed file clears the store. */
  dosyaSec(girdi: string): Promise<void>;
  /** "Tablolara bağlan". */
  baglan(): Promise<void>;
  /** Choose who is at the keyboard (Y-27: this selects, it does not authenticate). Needs a connected store. */
  kisiSec(eposta: string, sifre: string): Promise<void>;
  /**
   * Back to the empty shell; the pointer and profile stay on the device. With changes waiting it opens the end-of-session
   * dialog first (`oturumSonu`) and does nothing until asked again with `onay` (K-040). Returns whether it went ahead.
   */
  baglantiyiKes(secenek?: { onay?: boolean }): boolean;
  profiliDegistir(secenek?: { onay?: boolean }): Promise<boolean>;
  /** "Çıkış yap": empties the shell, forgets the person on this device, clears chats and drafts (Q-08). The pointer stays. */
  cikisYap(secenek?: { onay?: boolean }): Promise<boolean>;
  /** Runs a command's plan through the executor. A wait or a conflict goes on the waiting list; a success clears it. */
  komutCalistir(plan: Plan): Promise<Yanit>;
  /**
   * A command by name: plans on the store, runs the plan, answers the executor's answer with the
   * warnings and the activity line. A refusal is plain data and writes nothing.
   */
  komut<A extends KomutAdi>(ad: A, girdi: KomutGirdi<A>): Promise<KomutYaniti>;
  /**
   * A question to the model (Asistan, "Sor"). It passes the privacy gate first: Gelir amounts and bare 11-digit numbers do
   * not go out. The answer is text for the screen; nothing is written anywhere.
   */
  asistanSor(soru: string): Promise<Sonuc<ModelYanit>>;
  /**
   * Any model request (a question, a report, a document with a template, with or without a dosya and documents). It goes
   * through the privacy gate with the office instruction, the amounts to hide and the person's model and effort.
   */
  /** `akis.parca` gets the answer piece by piece where the host can stream; `akis.sinyal` stops the request. */
  modelSor(istek: ModelIstegi, akis?: ModelAkisi): Promise<Sonuc<ModelYanit & { iz: string }>>;
  /**
   * For the shared answer line: what the relay said about the answer with this `iz` (the trace the answer carries): the model that
   * answered, the office's role name and whether it was a later candidate ("yedek model"). Null for an answer not from a role request.
   */
  yanitRolu(iz: string): { model: string; rolAdi: string; yedek: boolean } | null;
  belgeKokleri(): Promise<Sonuc<BelgeKoku[]>>;
  belgeListesi(klasor: string): Promise<Sonuc<{ klasor: BelgeKlasoru; ogeler: BelgeOgesi[] }>>;
  belgeAra(sorgu: string): Promise<Sonuc<BelgeOgesi[]>>;
  belgeMetni(id: string): Promise<Sonuc<BelgeMetni>>;
  /** The words of a PDF from this computer that the page cannot read (UYAP): read through Drive, which keeps the copy. */
  yuklemeMetni(ad: string, bayt: Uint8Array): Promise<Sonuc<string>>;
  /** Opens a folder with its subfolders under a folder the office may write (or finds the one of that name). */
  belgeKlasorAc(g: BelgeKlasorIstegi): Promise<Sonuc<BelgeKlasorSonucu>>;
  belgePdf(satirlar: readonly PdfSatiri[]): Promise<Sonuc<Uint8Array>>;
  /**
   * Maps the office's template folder in the connection file's KLASÖRLER tab (one row, replaced on a change), or forgets it
   * with `null`. Drive files are never touched. The mapping is then read back so the screens show it at once.
   */
  sablonKlasoruYaz(klasor: { id: string; ad: string } | null): Promise<Sonuc<void>>;
  /** Backup, restore and maintenance, or null where the host has none. */
  yedekKapisi(): YedekKapisi | null;
  buroKapisi(): BuroKapisi | null;
  taslakKapisi(): TaslakKapisi | null;
  anahtarDurumu(): Promise<Sonuc<AnahtarDurumu>>;
  anahtarKoy(anahtar: string, kapsam: "kendi" | "ofis", secenek?: { saglayici?: string; taban?: string; ad?: string; model?: string }): Promise<Sonuc<AnahtarOzeti | null>>;
  anahtarSil(kapsam: "kendi" | "ofis", id?: string): Promise<Sonuc<void>>;
  anahtarYenile(id: string, anahtar: string, kapsam: "kendi" | "ofis"): Promise<Sonuc<AnahtarOzeti | null>>;
  modelSecenekleri(): Promise<Sonuc<ModelSecenekleriOturum>>;
  anahtarDene(secim?: Partial<ModelSecimi> & { ucretsiz?: boolean; kisa?: boolean }): Promise<Sonuc<{ model: string; denenemedi?: boolean }>>;
  /** The dropdowns: the choice is kept on this device and used from the next question on. */
  /** Stores the person's default (and uses it at once). */
  modelSecimiYaz(secim: Partial<ModelSecimi>): Promise<void>;
  /** A choice made on a screen: used from the next request, not stored. */
  modelGecici(secim: Partial<ModelSecimi>): void;
  /** "Tamam" on a mark: the person has seen that the cell was changed by someone else. */
  degisimiKapat(anahtar: string): void;
  /** "Google Takvim'e yaz" / "Onar": every upcoming hearing is made equal in Calendar again (D-23). */
  takvimiOnar(): Promise<void>;
  /** Yönetici: the rows of TAKVİMLER and the names of the bound calendars. */
  takvimBaglamalari(): Promise<Sonuc<TakvimBaglamaDurumu>>;
  /** Yönetici: what a switch of calendars would mean, record by record. Writes nothing. */
  takvimOnizle(secim: readonly BaglamaSecimi[]): Promise<Sonuc<TakvimOnizlemesi>>;
  /** Yönetici, after the confirmation: switches the calendars; the records in `ekle` get an entry, the others are marked to get none. */
  takvimBaglamaUygula(onizleme: TakvimOnizlemesi, ekle: readonly string[]): Promise<TakvimUygulama>;
  /** The Drive plug of this connect, or null. */
  drive(): Promise<DrivePlug | null>;
  /** A new command id: made once per press by `useKomut`, so a repeated press or a retry is the same command (K-046). */
  komutNo(): string;
  /** "Geri al": runs the inverse of a command written in this session as a normal command (it conflicts per cell if someone changed them since). */
  geriAl(komutId: string): Promise<Yanit>;
  /** The page is going: the one retry timer of the waiting list is cleared. */
  kapat(): void;
  /** "Şimdi yaz" (no id: every item whose time has come, never a conflict) or "Yeniden dene" (one item, now). */
  bekleyenDene(id?: string): Promise<void>;
  /**
   * Asks who is signed in, after the sign-in ran out. The same person: what waited for it is written. Another person:
   * nothing is written; the page has to be opened again.
   */
  girisDenetle(): Promise<"tamam" | "giris_yok" | "baska_kisi" | "bilinmiyor">;
  /** True when the command with this id was written and read back in this session (also through "Benimkini yaz"). */
  yazildiMi(komutId: string): boolean;
  /** "Vazgeç": needs the second deliberate click (`onay`). Returns the refusal, or null when done. */
  bekleyenVazgec(idler: string[], onay: boolean): Promise<Red | null>;
  /** A conflict answered with my value: written over what the sheet holds now. */
  benimkiniYaz(id: string): Promise<Yanit | Red>;
  /** A conflict answered by keeping the sheet's value: the item goes. (Its activity line comes with the kayıtlar slice.) */
  tablodakiniKoru(id: string): Promise<Red | null>;
  /** "Forma dön": closes the end-of-session dialog. */
  oturumSonuIptal(): void;
  /** Where screens register their in-memory chats and drafts. The session clears them on the rules of B-31. */
  cihazMetni: CihazMetni;
  /** The clock: drops chats and drafts older than 30 days. The page calls it now and then. */
  zamanKontrolu(): number;
}

const ILK: OturumDurumu = { acilis: null, isaretci: null, profil: null, asama: "bos", ilerleme: null, magaza: null, degisimler: [], pasifler: [], takvim: { durum: "bos" }, red: null, bekleyen: [], bekleyenKalici: true, girisGerekli: false, oturumSonu: null, oturumSonuIslem: null, cihaz: "yerel", kimlikli: false, modelli: false, cikisAdresi: null, modelSecimi: { model: "", efor: "" }, modelVarsayilan: { model: "", efor: "" }, belgeli: false };

/** `c-ab12cd34` → `ab`: two characters of the device id, the tag that keeps two devices from making the same number. */
const cihazEki = (id: string): string => id.replace(/[^a-z0-9]/gi, "").slice(-2).toLowerCase() || "k1";

export function oturumKur(k: OturumKaynagi): Oturum {
  /** The last answers of role requests, by trace: what the answer line says about the role (see `yanitRolu`). */
  const rolKaydi = new Map<string, { model: string; rolAdi: string; yedek: boolean }>();
  let d: OturumDurumu = { ...ILK, cihaz: k.cihaz ?? "yerel", kimlikli: k.kimlik !== undefined, modelli: k.model !== undefined, cikisAdresi: k.cikisAdresi ?? null, belgeli: k.belgeler !== undefined };
  const cihazMetni = cihazMetniKur();
  const aboneler = new Set<() => void>();
  const yap = (y: Partial<OturumDurumu>) => {
    d = { ...d, ...y };
    for (const f of aboneler) f();
  };
  /** A newer read must not be overwritten by an older one that finishes late. */
  let nesil = 0;
  const cihaz = k.cihaz ?? "yerel";
  const bekleyen = bekleyenKur(cihazDeposu(k.depo, cihaz), cihaz);
  bekleyen.abone(() => {
    yap({ bekleyen: bekleyen.liste(), bekleyenKalici: bekleyen.kalici() });
    sonraDene();
  });
  let aktifSheets: SheetsPlug | null = null;
  /** The tab lists of the files, kept for a minute: a save does not ask for them again (docs/MIMARI.md §10). */
  const bilgiDeposu: BilgiDeposu = new Map();
  const komutPlug = (s: SheetsPlug) => bilgiOnbellekli(s, bilgiDeposu, simdiMs);
  const simdiMs = () => k.simdi().getTime();
  const kim = () => d.profil?.kisa ?? "";
  const benimOgeler = () => bekleyen.liste().filter((o) => o.cihaz === cihaz);

  /**
   * End-of-session guard (K-040): with changes waiting, ask first. Asked again with `onay`, the waiting items are given
   * up (the dialog's "Vazgeç ve kapat") and the operation goes ahead.
   */
  const sonKapi = (onay: boolean | undefined, islem: "cikis" | "kes" | "profil"): boolean => {
    const benim = benimOgeler();
    const formlar = k.kirliFormlar?.() ?? [];
    if (!onay && benim.length + formlar.length > 0) {
      yap({ oturumSonu: oturumSonuOzeti(bekleyen.liste(), formlar, kim(), cihaz, simdiMs()), oturumSonuIslem: islem });
      return false;
    }
    if (onay) for (const o of benim) void bekleyen.sil(o.id);
    yap({ oturumSonu: null, oturumSonuIslem: null });
    return true;
  };

  const sheetsAl = async (): Promise<SheetsPlug | null> => aktifSheets ?? (d.isaretci ? await k.sheets(d.isaretci.id) : null);

  const geri = geriKur();
  const takip = takipKur({
    takvim: async () => (d.isaretci && k.takvim ? await k.takvim(d.isaretci.id) : null),
    magaza: () => d.magaza,
    kimlikYaz: async (tur, kayitNo, takvimKimligi) => {
      const komutId = k.uuid();
      if (tur === "durusma") await oturumRef.komut("durusmaTakvimKimligiYaz", { komutId, kayitNo, takvimKimligi });
      else if (tur === "sure") await oturumRef.komut("sureTakvimKimligiYaz", { komutId, kayitNo, takvimKimligi });
      else await oturumRef.komut("gorevTakvimKimligiYaz", { komutId, gorev: kayitNo, takvimKimligi });
    },
    bugun: () => bugunIstanbul(k.simdi()),
  });
  /**
   * After a write: the records the plan marked dirty are reconciled with Calendar. When the store could not be read
   * again it still shows the old record, so the records only wait; `yenileTekrar`
   * reconciles them when the store is fresh.
   */
  const takipTetikle = async (plan: Plan, taze = true) => {
    const kn = d.magaza ? kirliKayitlar(d.magaza, plan.kirli) : [];
    if (!kn.length) return;
    if (taze) yap({ takvim: await takip.isle(kn) });
    else takip.isaretle(kn);
  };
  /**
   * A refused read after a write is tried again, at most five times, two seconds apart. It gives up when another read has already replaced the store: that one is newer.
   */
  const yenileTekrar = async (m: Magaza, plan: Plan): Promise<void> => {
    const bekle = k.bekle ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let deneme = 0; deneme < 5; deneme++) {
      await bekle(2000);
      if (d.magaza !== m) return;
      const sheets = await sheetsAl();
      if (!sheets) return;
      const bp = komutPlug(sheets);
      const okunan = await dokunulanlariYenile(m, plan, bp);
      const yeni = okunan ? boya(okunan) : null;
      if (d.magaza !== m) return;
      if (yeni) {
        yap({ magaza: yeni, degisimler: degisimleriBirlestir(d.degisimler, m, yeni, plan), pasifler: pasifleriBirlestir(d.pasifler, m, yeni) });
        if (takip.kirliSayisi() > 0) yap({ takvim: await takip.isle([]) });
        return;
      }
    }
  };

  /** The host proved an e-mail: that team member is the person. A stranger to EKİP stays nobody, with the reason. */
  const kimliktenSec = async (ekip: Parameters<typeof kisiKimlikten>[0]): Promise<void> => {
    const eposta = await k.kimlik?.();
    if (!eposta) return;
    const s = kisiKimlikten(ekip, eposta);
    if (!s.ok) {
      await profilSil(k.depo);
      yap({ profil: null, red: { kod: s.kod }, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: null }, 0) });
      return;
    }
    await profilYaz(k.depo, s.deger);
    if (d.profil && d.profil.eposta.toLowerCase() !== s.deger.eposta.toLowerCase()) cihazMetni.olay("profil_degisti", k.simdi());
    yap({ profil: s.deger, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: s.deger }, 0) });
  };

  let denemeSaati: ReturnType<typeof setTimeout> | null = null;
  let denemeZamani = 0;
  /**
   * One timer for the whole waiting list: it fires when the earliest wait has passed, retries, and sets itself again. It is set
   * again whenever the list changes (a new item may be due sooner), and `kapat` clears it when the page goes.
   */
  const sonraDene = (): void => {
    const sirada = bekleyen.liste().filter((o) => o.durum !== "cakisma" && o.durum !== "reddedildi");
    if (sirada.length === 0) return;
    const simdi = simdiMs();
    // a wait the budget named is honoured; anything else (network) is tried every half minute
    const enYakin = Math.min(...sirada.map((o) => o.sonraki ?? simdi + 30_000));
    const hedef = simdi + Math.max(1_000, enYakin - simdi + 250);
    if (denemeSaati !== null) {
      if (denemeZamani <= hedef) return;
      clearTimeout(denemeSaati);
    }
    denemeZamani = hedef;
    denemeSaati = setTimeout(() => {
      denemeSaati = null;
      // after an ended sign-in nothing is replayed until it is known that the same person is back
      const dene = d.girisGerekli ? oturumRef.girisDenetle().then((r) => (r === "tamam" ? oturumRef.bekleyenDene() : undefined)) : oturumRef.bekleyenDene();
      void dene.then(sonraDene, sonraDene);
    }, hedef - simdi);
  };

  const yazilanKomutlar = new Set<string>();
  /** What was just read, with the changes that still wait (not a clash, not a refusal) shown on top (plan 2.5). */
  const boya = (m: Magaza): Magaza => boyaBekleyenler(m, bekleyen.liste().filter((o) => o.durum === "bekliyor" || o.durum === "kismen").map((o) => o.plan));

  const calistir = async (plan: Plan, kaydet = true, tazeRoller: readonly string[] = []): Promise<Yanit> => {
    let m = d.magaza;
    if (!m) return { durum: "reddedildi", kod: "bagli_degil" };
    const sheets = await sheetsAl();
    if (!sheets) return { durum: "reddedildi", kod: "giris_yok" };
    const bp = komutPlug(sheets);
    const tazeDosyalar = new Set(tazeRoller.flatMap((r) => (m?.dosyalar[r]?.id ? [m.dosyalar[r]?.id ?? ""] : [])));
    const geriOkuma = new Map<string, Map<number, Deger[][]>>();
    // the common commands show their result at once and confirm after; a refusal puts the store back (5.13)
    const onceki = m;
    const iyimser = IYIMSER_KOMUTLAR.has(plan.ad) ? iyimserYama(m, plan) : null;
    if (iyimser) yap({ magaza: iyimser });
    const y = await yurut({ plan, sheets: bp, baglam: baglamKur(onceki), ...(tazeDosyalar.size ? { taze: tazeDosyalar } : {}), geriOkuma: (dosya, sekmeId, grid) => void geriOkuma.set(dosya, (geriOkuma.get(dosya) ?? new Map()).set(sekmeId, grid)) });
    if (iyimser) {
      if (y.durum === "reddedildi") {
        if (d.magaza === iyimser) yap({ magaza: onceki });
      } else m = iyimser;
    }
    if (kaydet) await bekleyen.kaydet(plan, y, simdiMs(), null);
    // a waiting change refused now was not saved: its paint comes off
    if (y.durum === "reddedildi" && d.magaza && bekleyen.liste().some((o) => o.id === plan.komutId)) yap({ magaza: iyimserGeriAl(d.magaza, plan) });
    // a write that has to wait is made again by itself when its wait has passed (found 24.11.2026: it used to sit in
    // the waiting list until somebody pressed "Şimdi yaz" or reloaded the page)
    if (y.durum === "bekliyor" || y.durum === "kismen") sonraDene();
    if (y.durum === "yazildi") {
      geri.koy(plan);
      yazilanKomutlar.add(plan.komutId.replace(/~benim$/, ""));
    }
    // a settings row that was written and read back shows on the screens at once, whether or not the reload below is answered
    if ((y.durum === "yazildi" || y.durum === "kismen") && d.magaza === m) {
      const yama = ayarYamasi(m, plan, y.durum === "kismen" ? (y.yazilanDosyalar ?? []) : undefined);
      if (yama) {
        yap({ magaza: yama });
        m = yama;
      }
    }
    let taze = true;
    if (y.durum === "yazildi" || y.durum === "kismen" || y.durum === "cakisma") {
      const okunan = await dokunulanlariYenile(m, plan, bp, geriOkuma);
      const yeni = okunan ? boya(okunan) : null;
      taze = yeni !== null || d.magaza !== m;
      if (yeni && d.magaza === m) yap({ magaza: yeni, degisimler: degisimleriBirlestir(d.degisimler, m, yeni, plan), pasifler: pasifleriBirlestir(d.pasifler, m, yeni) });
      // the read was refused (network, daily limit): the store would stay behind the database, so it is read again later
      else if (!yeni) void yenileTekrar(m, plan);
    }
    // a save that waits brings the paint of every waiting change back (a read before planning shows the bare records)
    if ((y.durum === "bekliyor" || y.durum === "kismen") && d.magaza) yap({ magaza: boya(d.magaza) });
    if ((y.durum === "bekliyor" || y.durum === "reddedildi") && y.kod === "giris_yok") yap({ girisGerekli: true });
    if (y.durum === "yazildi") await takipTetikle(plan, taze);
    return y;
  };

  const oturumRef = {} as Oturum;

  /** Giving a waiting change up takes its paint off the screen too, with or without a connection. */
  const vazgecince = (islemler: ReturnType<typeof bekleyenIslemleri>): ReturnType<typeof bekleyenIslemleri> => {
    const birak = async (idler: readonly string[], is: () => Promise<Red | null>): Promise<Red | null> => {
      const planlar = bekleyen.liste().filter((o) => idler.includes(o.id)).map((o) => o.plan).reverse();
      const r = await is();
      if (!r && d.magaza) yap({ magaza: boya(planlar.reduce(iyimserGeriAl, d.magaza)) });
      return r;
    };
    return {
      ...islemler,
      bekleyenVazgec: (idler, onay) => birak(idler, () => islemler.bekleyenVazgec(idler, onay)),
      tablodakiniKoru: (id) => birak([id], () => islemler.tablodakiniKoru(id)),
    };
  };

  /** The whole office read again, as at the start, without leaving the screen: only a read that got every record file is shown. */
  const tazeOku = async (): Promise<Sonuc<Magaza>> => {
    const i = d.isaretci;
    if (!i || !d.magaza) return red("bagli_degil");
    const bu = nesil;
    const sheets = await sheetsAl();
    if (!sheets) return red("giris_yok");
    const m = await baglanOku({ sheets: bilgiOnbellekli(sheets, bilgiDeposu, simdiMs, true), baglantiDosyasi: i.id, kurulumNo: i.kurulumNo });
    if (bu !== nesil) return red("bagli_degil");
    if (m.durum !== "bagli" || !m.baglanti) return red(m.hatalar[0]?.kod ?? "baglanti_yok");
    for (const rol of ["dosya", "durusma", "uygulama"]) {
      const f = m.dosyalar[rol];
      const hata = !f ? ("baglanti_yok" as const) : (f.hata ?? f.tablolar.find((t) => t.hata !== null)?.hata);
      if (hata) return red(hata);
    }
    yap({ magaza: boya(m) });
    return tamam(m);
  };
  const takvimBagla = takvimBaglaKur({
    magaza: () => d.magaza,
    sheets: sheetsAl,
    takvim: async () => (d.isaretci && k.takvim ? await k.takvim(d.isaretci.id) : null),
    tazeOku,
    yonetici: async () => {
      const s = await k.anahtarKasasi?.durum();
      return s?.ok === true && s.deger.yonetici === true;
    },
    bekleyenSayisi: () => bekleyen.liste().length,
    komut: (ad, girdi) => oturumRef.komut(ad, girdi as never),
    komutNo: () => k.uuid(),
    onar: async () => {
      await oturumRef.takvimiOnar();
      return d.takvim;
    },
    bugun: () => bugunIstanbul(k.simdi()),
  });
  const oturum: Oturum = {
    cihazMetni,
    zamanKontrolu: () => cihazMetni.olay("zaman", k.simdi()),
    kapat() {
      if (denemeSaati !== null) clearTimeout(denemeSaati);
      denemeSaati = null;
    },
    al: () => d,
    abone(f) {
      aboneler.add(f);
      return () => void aboneler.delete(f);
    },

    async ac() {
      // read together: a later, separate read here would let this open finish after a "Bağlantı dosyasını seç" that came
      // in meanwhile and put the old pointer back (found by the shell test, 24.11.2026)
      const [i, p, ms] = await Promise.all([isaretciOku(k.depo), profilOku(k.depo), k.depo.oku("modelSecimi")]);
      await bekleyen.yukle();
      const onceki = bekleyen.liste().filter((o) => o.oncekiOturum && o.cihaz === cihaz).length;
      cihazMetni.olay("acilis", k.simdi());
      const msd = (ms.ok ? ms.deger : null) as Partial<ModelSecimi> | null;
      yap({ acilis: acilisDurumu(i, p, onceki), isaretci: i.ok ? i.deger : null, profil: p.ok ? p.deger : null, modelSecimi: { model: typeof msd?.model === "string" ? msd.model : "", efor: typeof msd?.efor === "string" ? msd.efor : "", ...(typeof msd?.anahtar === "string" && msd.anahtar ? { anahtar: msd.anahtar } : {}) }, modelVarsayilan: { model: typeof msd?.model === "string" ? msd.model : "", efor: typeof msd?.efor === "string" ? msd.efor : "", ...(typeof msd?.anahtar === "string" && msd.anahtar ? { anahtar: msd.anahtar } : {}) } });
      if (k.otomatikBaglan && d.isaretci) await oturumRef.baglan();
    },

    async dosyaSec(girdi) {
      const s = await isaretciSec(k.depo, girdi, k.uuid, k.simdi());
      if (!s.ok) {
        yap({ red: { kod: s.kod, ...(s.p ? { p: s.p } : {}) } });
        return;
      }
      nesil++;
      const temizle: Partial<OturumDurumu> = s.deger.degisti ? { magaza: null, asama: "bos", ilerleme: null } : {};
      const p = await profilOku(k.depo);
      yap({ isaretci: s.deger.isaretci, red: null, acilis: acilisDurumu({ ok: true, deger: s.deger.isaretci }, p, 0), ...temizle });
    },

    async baglan() {
      const i = d.isaretci;
      if (!i) {
        yap({ red: { kod: "baglanti_dosya_id", p: { rol: "bağlantı" } } });
        return;
      }
      const bu = ++nesil;
      yap({ asama: "okunuyor", ilerleme: { okunan: 0, toplam: 0 }, red: null });
      const sheets = await k.sheets(i.id);
      if (!sheets) {
        if (bu === nesil) yap({ asama: "kaynak_yok", ilerleme: null, magaza: null, red: { kod: "giris_yok" } });
        return;
      }
      const m = await baglanOku({
        sheets: bilgiOnbellekli(sheets, bilgiDeposu, simdiMs, true),
        baglantiDosyasi: i.id,
        kurulumNo: i.kurulumNo,
        ilerleme: (okunan, toplam) => {
          if (bu === nesil) yap({ ilerleme: { okunan, toplam } });
        },
      });
      if (bu !== nesil) return;
      aktifSheets = m.durum === "bagli" ? sheets : null;
      yap({ asama: m.durum === "bagli" ? "bagli" : m.durum, ilerleme: null, magaza: m.durum === "bagli" ? m : null, red: m.hatalar[0] ?? null });
      if (m.durum === "bagli" && k.kimlik && m.baglanti) await kimliktenSec(m.baglanti.ekip);
      if (SAHTE_YAPI && m.durum === "bagli" && k.denemeKisisi && !d.profil) await oturumRef.kisiSec(k.denemeKisisi.eposta, k.denemeKisisi.sifre);
      // the waiting list is replayed only now that the store is connected
      if (m.durum === "bagli") await oturumRef.bekleyenDene();
    },

    async kisiSec(eposta, sifre) {
      // the e-mail/password picker and the account sheet reader exist only in the fake build and the tests (audit M-07):
      // the published page knows the person from the Google sign-in at the relay
      if (!SAHTE_YAPI) {
        yap({ red: { kod: "giris_yok" } });
        return;
      }
      const b = d.magaza?.baglanti;
      if (!b) {
        yap({ red: { kod: "kayit_yok" } });
        return;
      }
      const sheets = await k.sheets(d.isaretci?.id ?? "");
      if (!sheets) {
        yap({ red: { kod: "giris_yok" } });
        return;
      }
      const h = await hesapDosyasiOku(sheets);
      if (!h.ok) {
        yap({ red: { kod: h.kod, ...(h.p ? { p: h.p } : {}) } });
        return;
      }
      const s = kisiSecKarar(h.deger.hesaplar, b.ekip, { eposta, sifre });
      if (!s.ok) {
        yap({ red: { kod: s.kod, ...(s.p ? { p: s.p } : {}) } });
        return;
      }
      const y = await profilYaz(k.depo, s.deger);
      if (!y.ok) {
        yap({ red: { kod: y.kod } });
        return;
      }
      if (d.profil && d.profil.eposta.toLowerCase() !== s.deger.eposta.toLowerCase()) cihazMetni.olay("profil_degisti", k.simdi());
      yap({ profil: s.deger, red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: s.deger }, 0) });
    },

    async asistanSor(soru) {
      const s = await oturumRef.modelSor({ is: "cevap", soru, belgeler: [] });
      return s.ok ? tamam({ metin: s.deger.metin, model: s.deger.model }) : s;
    },
    async modelSor(istek, akis) {
      const host = k.model?.() ?? null;
      if (!host) return red("anahtar_yok");
      if (!d.profil) return red("giris_yok");
      // the office's own instruction (Ayarlar › Asistan) goes with every request, after the built-in directions
      const t = d.magaza?.baglanti?.ayarlar.ofisTalimati as { guncel?: unknown } | undefined;
      const talimat = typeof t?.guncel === "string" ? t.guncel.trim() : "";
      const s = d.modelSecimi;
      const vm = varsayilanModel(s, d.magaza ?? null);
      // the budget of document text is the chosen model's own unless the caller already worked it out (the line under the answer uses the same one)
      const { web: webIstendi, eforOnerisi, ...gateIstegi } = istek;
      const h = hazirla({ ...gateIstegi, butce: istek.butce ?? modelButcesi(vm.model), ...(talimat ? { talimat } : {}), gizlenecekTutarlar: (d.magaza ? gizlenecekTutarlar(d.magaza) : []) as Kurus[], simdi: k.simdi().toISOString(), kim: d.profil.kisa });
      if (!h.ok) return h;
      // what the gate masked comes back into the answer before any screen sees it (audit M-04), whole or piece by piece
      const parcaGeri = akis?.parca ? h.deger.geriAkis(akis.parca) : null;
      // a role is named alone: never a key or a model with it, and a "rol:..." value is never taken for a model name
      const rol = istekRolu(s, d.magaza ?? null);
      const y = await sor(h.deger.govde.istem, { modelTier: "default", ...(rol ? { rol } : vm.model && rolKimligi(vm.model) === null ? { model: vm.model } : {}), ...(s.efor || istek.efor ? { effort: s.efor || istek.efor! } : eforOnerisi ? { effortHint: eforOnerisi } : {}), ...(rol || rolKimligi(vm.model) !== null ? {} : vm.anahtar ? { anahtar: vm.anahtar } : {}), ...(parcaGeri ? { akis: parcaGeri.ver } : {}), ...(webIstendi ? { web: true } : {}) }, host, akis?.sinyal, istek.is);
      parcaGeri?.bitir();
      if (y.ok && y.deger.rolAdi) {
        rolKaydi.set(h.deger.iz, { model: y.deger.model, rolAdi: y.deger.rolAdi, yedek: y.deger.yedek === true });
        for (const eski of rolKaydi.keys()) if (rolKaydi.size > 50) rolKaydi.delete(eski);
        else break;
      }
      return y.ok ? tamam({ ...y.deger, metin: h.deger.geri(y.deger.metin), iz: h.deger.iz }) : y;
    },
    yanitRolu: (iz) => rolKaydi.get(iz) ?? null,
    belgeKokleri: async () => (k.belgeler ? k.belgeler.kokler() : red("giris_yok")),
    belgeListesi: async (klasor) => (k.belgeler ? k.belgeler.liste(klasor) : red("giris_yok")),
    belgeAra: async (sorgu) => (k.belgeler ? k.belgeler.ara(sorgu) : red("giris_yok")),
    belgeMetni: async (id) => (k.belgeler ? k.belgeler.metin(id) : red("giris_yok")),
    yuklemeMetni: async (ad, bayt) => (k.belgeler?.yuklemeMetni ? k.belgeler.yuklemeMetni(ad, bayt) : red("giris_yok")),
    belgeKlasorAc: async (g) => (k.belgeler?.klasorAc ? k.belgeler.klasorAc(g) : red("giris_yok")),
    belgePdf: async (satirlar) => (k.belgeler?.pdf ? k.belgeler.pdf(satirlar) : red("giris_yok")),
    sablonKlasoruYaz: async (klasor) => {
      const m = d.magaza;
      const bag = m?.baglanti;
      const id = m?.baglantiDosyasi?.id;
      const sheets = await sheetsAl();
      if (!m || !bag || !id || !sheets) return red("bagli_degil");
      const y = await sablonEslemeYaz(sheets, id, bag.anaBuro, klasor);
      if (!y.ok) return y;
      const yeni = await baglantiyiYenile(d.magaza ?? m, sheets, id);
      if (yeni && d.magaza) yap({ magaza: { ...d.magaza, baglanti: yeni.baglanti, baglantiSorunlari: yeni.baglantiSorunlari, ...(yeni.baglantiDosyasi ? { baglantiDosyasi: yeni.baglantiDosyasi } : {}) } });
      return tamam(undefined);
    },
    yedekKapisi: () => k.yedek ?? null,
    buroKapisi: () => k.buro ?? null,
    taslakKapisi: () => k.taslak ?? null,
    anahtarDurumu: async () => (k.anahtarKasasi ? k.anahtarKasasi.durum() : red("anahtar_yok")),
    anahtarKoy: async (anahtar, kapsam, secenek) => (k.anahtarKasasi ? k.anahtarKasasi.koy(anahtar.trim(), kapsam, secenek) : red("anahtar_yok")),
    anahtarSil: async (kapsam, id) => (k.anahtarKasasi ? k.anahtarKasasi.sil(kapsam, id) : red("anahtar_yok")),
    anahtarYenile: async (id, anahtar, kapsam) => (k.anahtarKasasi ? k.anahtarKasasi.yenile(id, anahtar.trim(), kapsam) : red("anahtar_yok")),
    async modelSecenekleri() {
      if (!k.anahtarKasasi) return red("anahtar_yok");
      const s = await k.anahtarKasasi.modeller();
      if (!s.ok) return s;
      const secili = d.modelSecimi.anahtar;
      const ilk = s.deger.gruplar[0];
      if (!secili || !ilk || s.deger.gruplar.some((g) => g.anahtar === secili)) return s;
      // the chosen key is gone: the first key and its default model take over, and the person is told once
      // (the new choice is stored, so the next read finds nothing to say)
      await oturumRef.modelSecimiYaz({ anahtar: ilk.anahtar, model: ilk.varsayilan });
      return tamam({ ...s.deger, bildirim: `Seçili anahtar kaldırılmış; ${ilk.ad || ilk.saglayici} kullanılıyor.` });
    },
    anahtarDene: async (secim) => (k.anahtarKasasi ? k.anahtarKasasi.dene({ ...d.modelSecimi, ...secim }) : red("anahtar_yok")),
    async modelSecimiYaz(secim) {
      const yeni = { ...d.modelVarsayilan, ...secim };
      yap({ modelSecimi: yeni, modelVarsayilan: yeni });
      await k.depo.yaz("modelSecimi", yeni);
    },
    modelGecici(secim) {
      yap({ modelSecimi: { ...d.modelSecimi, ...secim } });
    },

    baglantiyiKes(secenek) {
      if (!sonKapi(secenek?.onay, "kes")) return false;
      nesil++;
      aktifSheets = null;
      geri.temizle();
      yap({ asama: "bos", ilerleme: null, magaza: null, degisimler: [], pasifler: [], takvim: { durum: "bos" }, red: null });
      return true;
    },

    async profiliDegistir(secenek) {
      if (!sonKapi(secenek?.onay, "profil")) return false;
      cihazMetni.olay("profil_degisti", k.simdi());
      geri.temizle();
      await profilSil(k.depo);
      yap({ profil: null, degisimler: [], pasifler: [], red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: null }, 0) });
      return true;
    },

    async cikisYap(secenek) {
      if (!sonKapi(secenek?.onay, "cikis")) return false;
      nesil++;
      aktifSheets = null;
      cihazMetni.olay("cikis", k.simdi());
      geri.temizle();
      await profilSil(k.depo);
      yap({ profil: null, asama: "bos", ilerleme: null, magaza: null, degisimler: [], pasifler: [], red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: null }, 0) });
      return true;
    },

    komutCalistir: (plan) => calistir(plan),
    komutNo: () => k.uuid(),
    drive: async () => (d.isaretci && k.drive ? await k.drive(d.isaretci.id) : null),
    async takvimiOnar() {
      yap({ takvim: await takip.onar() });
    },
    takvimBaglamalari: () => takvimBagla.durum(),
    takvimOnizle: (secim) => takvimBagla.onizle(secim),
    takvimBaglamaUygula: (onizleme, ekle) => takvimBagla.uygula(onizleme, ekle),
    degisimiKapat: (a) => yap({ degisimler: d.degisimler.filter((x) => x.anahtar !== a) }),

    async geriAl(komutId) {
      const ters = geri.ters(komutId, k.simdi().toISOString());
      if (!ters) return { durum: "reddedildi", kod: "geri_yok" };
      return calistir(ters);
    },

    async girisDenetle() {
      if (!k.simdikiKisi) return "bilinmiyor";
      const simdiki = await k.simdikiKisi();
      if (simdiki === undefined) return "bilinmiyor";
      if (simdiki === null || (d.profil && simdiki.toLowerCase() !== d.profil.eposta.toLowerCase())) {
        yap({ girisGerekli: true });
        return simdiki === null ? "giris_yok" : "baska_kisi";
      }
      if (d.girisGerekli) {
        yap({ girisGerekli: false });
        for (const o of bekleyen.liste().filter((x) => x.neden === "giris_yok" && x.durum !== "reddedildi")) await oturumRef.bekleyenDene(o.id);
      }
      return "tamam";
    },

    komut: (ad, girdi) =>
      kararKos(
        {
          magaza: () => d.magaza,
          magazaYaz: (m) => yap({ magaza: m }),
          sheets: sheetsAl,
          onbellekli: komutPlug,
          kim,
          simdi: k.simdi,
          pasif: () => d.pasifler,
          cihazEki: () => cihazEki(cihaz),
          ...(k.numaraAyir ? { numaraAyir: k.numaraAyir } : {}),
          ...(k.masrafDefteriAc ? { masrafDefteriAc: k.masrafDefteriAc } : {}),
          rezerve: () => bekleyen.liste().flatMap((o) => o.plan.adimlar.flatMap((a) => (a.tur === "ekle" ? [String(a.kayitNo)] : []))),
          calistir,
        },
        ad,
        girdi,
      ).then((y) => {
        // a read before planning can be what finds the sign-in ended: the form keeps its text, the banner says why
        if (y.yanit.durum === "reddedildi" && y.yanit.kod === "giris_yok") yap({ girisGerekli: true });
        return y;
      }),

    yazildiMi: (komutId: string) => yazilanKomutlar.has(komutId),
    ...vazgecince(bekleyenIslemleri({ bekleyen, calistir: (p) => calistir(p), kim, cihaz, simdi: () => k.simdi(), magazaVar: () => d.magaza !== null })),

    oturumSonuIptal: () => yap({ oturumSonu: null, oturumSonuIslem: null }),

  };
  Object.assign(oturumRef, oturum);
  return oturum;
}

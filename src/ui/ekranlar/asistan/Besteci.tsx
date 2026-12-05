import { BekleSatiri } from "../../ds";
import { enterMi } from "../../ds/klavye";
import { Fragment, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import type { TurIs } from "../../../alan/asistan/sorgular";
import { Ikon } from "../../app/Ikon";
import { GorevKatmani } from "./GorevKatmani";
import type { BilgisayardanEk } from "./BilgisayardanEk";
import { KOMUTLAR, isAdi, komutAra, komutSuz, komutuCikar, yerTutucu, type Komut, type KomutKimligi } from "./komutlar";

export interface BestecideCip {
  anahtar: string;
  ad: string;
  /** The words for the remove button, "Kaldır: …". */
  kaldirEtiketi: string;
  kaldir: () => void;
}

export interface BestecideEksik {
  metin: string;
  /** The action that fixes it, drawn as one small button; absent when typing fixes it. */
  eylem?: { ad: string; calistir: () => void };
}

/** The most relevant task leads: the ones that carry a reason (a date, an hour) come first, the order the situation gave is kept otherwise. */
export function oncelikSirasi<T extends { neden: string }>(liste: readonly T[]): T[] {
  return [...liste.filter((o) => o.neden !== ""), ...liste.filter((o) => o.neden === "")];
}

export interface BesteciProps {
  yazi: string;
  onYazi: (y: string) => void;
  /** The job of this turn; "sor" is plain writing. */
  is: TurIs;
  onIs: (is: TurIs) => void;
  /** The commands that can run here (the ones that cannot are not listed). */
  komutlar: readonly KomutKimligi[];
  onAyarKomutu: (k: "model" | "maskele" | "yeni") => void;
  /** The kind of report, shown only when the job is "Rapor". */
  rapor: string;
  raporlar: readonly string[];
  onRapor: (r: string) => void;
  /** What will be read besides the text: documents, decisions, a template, computer files, the mask. Each removable. */
  cipler: readonly BestecideCip[];
  ek: BilgisayardanEk;
  /** The lines of the ＋ menu; a line that is absent is not drawn. */
  kaynakMenusu: { dosyadanSec?: () => void; dosyadanSecAd?: string; bilgisayardanEkle: boolean; ictihatEkle?: () => void };
  /** The panel the `/model` command opens, drawn above the text box. */
  panel?: ReactNode;
  onPanelKapat?: () => void;
  eksik: BestecideEksik | null;
  /** A calm note beside the send button that never blocks (a document that will be cut). */
  not?: string | undefined;
  gonderilebilir: boolean;
  gonderiliyor: boolean;
  kapali: boolean;
  gonder: () => void;
  /** The context line above the box. */
  baglam: ReactNode;
  /** What the job proposes to read from the file's folder, drawn under the context line. */
  oneri?: ReactNode;
  /** The ONE line of a chosen task (19-AS-02): its parts, the count of what will be read, and what the lawyer may untick. */
  satir: { parcalar: readonly string[]; belgeSayisi: number; /** The words of the count button, when something is read or can be unticked. */ sayiMetni: string | null; belgePaneli: ReactNode; /** What stands under the line while the list is closed: a fact about the sources (2.35). */ altNot?: string };
  /** The levels of "Belge yaz" inside the ＋ list: without or with a template, then the template. */
  yaz: { /** The choices were opened again by hand: nothing is sent on its own any more. */ onElle: () => void; sablondanAc: (b: boolean) => void; sablon: { durum: "yukleniyor" | "hazir" | "yok"; liste: readonly { id: string; ad: string }[] }; onSablon: (id: string | null) => void; sablonAdi: (ad: string) => string };
  /** Raised when the page needs the answer "Şablonsuz" or "Şablonla" before going on. */
  baslangicSor: number;
  /** Raised when the page wants the list of what will be read shown before it sends. */
  kaynakIste?: number;
  /** The question is on screen: the page forgets it, so a box drawn anew (first screen → conversation) does not ask again. */
  onBaslangicSoruldu: () => void;
  /** The box holds only a request for the templates (`sablonIstegi`): they are listed above it and nothing is sent. */
  sablonIstendi: boolean;
  /** The “Web’de ara” switch; absent where the web may never be searched (a file, an attached source, a chosen task). */
  web?: { acik: boolean; degistir: (acik: boolean) => void } | undefined;
  /** The privacy line under the box; empty once a conversation exists. */
  gizlilik: string;
  /** The full sentence, opened from "Ayrıntı" (never always on screen). */
  gizlilikAyrinti?: string | undefined;
  /** The jobs the situation makes most relevant, first first, each with its short reason (from `oneriler`; it only orders the list). */
  siralama?: readonly { is: TurIs; neden: string }[];
  /** Raised each time the box should take the caret at the end of the text. */
  odak: number;
  kutuId?: string;
  etiket: string;
}

/**
 * The one composer of the Asistan: the context line, the chips, the box and exactly three controls: ＋ (sources), / (commands) and
 * send. Plain writing sends as "Sor"; a slash word chooses the job of this one turn and leaves what was typed as it is
 * (02-ASISTAN.md section 3). The composer decides nothing about a job: it draws what `turKur` said, which the parent hands in.
 */
export function Besteci(p: BesteciProps) {
  const kutu = useRef<HTMLTextAreaElement>(null);
  const girdi = useRef<HTMLInputElement>(null);
  const kok = useRef<HTMLDivElement>(null);
  const [kutuKok, setKutuKok] = useState<HTMLDivElement | null>(null);
  const [imlec, setImlec] = useState(0);
  const [sustu, setSustu] = useState(false);
  const [odakIndeks, setOdakIndeks] = useState(0);
  const [kaynakAcik, setKaynakAcik] = useState(false);
  const [dahaFazla, setDahaFazla] = useState(false);
  // the level of the ＋ list: the main list, all the tasks, or one step of a task's own choices (kind → start → template; report kind)
  const [seviye, setSeviye] = useState<"ana" | "gorevler" | "baslangic" | "sablon" | "rapor">("ana");
  // where "‹ Geri" of those steps goes: the level they were opened from
  const [gorevUstu, setGorevUstu] = useState<"ana" | "gorevler">("ana");
  const [sablonUstu, setSablonUstu] = useState<"ana" | "baslangic">("baslangic");
  const [kaynakGoster, setKaynakGoster] = useState(false);
  const [ayrintiAcik, setAyrintiAcik] = useState(false);
  const [sablonSorgu, setSablonSorgu] = useState("");

  const anahtar = !sustu ? komutAra(p.yazi, Math.min(imlec, p.yazi.length)) : null;
  const sorgu = anahtar?.sorgu ?? "";
  const kullanilabilir = KOMUTLAR.filter((k) => p.komutlar.includes(k.kimlik));
  // ONE list for both ways of opening: ＋, or a typed "/" at the start of a word (more letters filter its tasks)
  const slashAcik = anahtar !== null && !p.kapali && (sorgu === "" || komutSuz(kullanilabilir, sorgu).length > 0);
  const sablonAcik = p.sablonIstendi && !sustu && !p.kapali && !kaynakAcik;
  const menuAcik = kaynakAcik || slashAcik || sablonAcik;
  const secimBekliyor = kaynakAcik && (seviye === "baslangic" || seviye === "sablon");
  useEffect(() => {
    if (p.baslangicSor === 0) return;
    setSustu(true);
    setKaynakAcik(true);
    setGorevUstu("gorevler");
    setSeviye("baslangic");
    p.onBaslangicSoruldu();
    // only when the page asks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.baslangicSor]);
  useEffect(() => {
    if (p.kaynakIste) setKaynakGoster(true);
  }, [p.kaynakIste]);
  const sablonListesi = p.yaz.sablon.durum === "hazir" ? p.yaz.sablon.liste : [];
  const filtre = slashAcik && !kaynakAcik ? sorgu : "";

  useEffect(() => {
    if (p.odak === 0) return;
    const k = kutu.current;
    if (!k) return;
    k.focus();
    k.setSelectionRange(k.value.length, k.value.length);
    // only when the parent asks for the caret
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.odak]);

  // a menu closes when the lawyer presses outside it
  useEffect(() => {
    if (!menuAcik) return;
    const disarida = (e: MouseEvent) => {
      const hedef = e.target as Element;
      if (kok.current && !kok.current.contains(hedef) && !hedef.closest?.(".bst-katman")) { setKaynakAcik(false); setSeviye("ana"); setSustu(true); }
    };
    document.addEventListener("mousedown", disarida);
    return () => document.removeEventListener("mousedown", disarida);
  }, [menuAcik]);

  // Escape closes the innermost layer of the box (the list, else the documents behind the count) and is told to the page as handled,
  // so a side sheet's own Escape does not also close the whole panel; the list is drawn outside the panel, so the panel cannot see it
  useEffect(() => {
    if (!menuAcik && !kaynakGoster) return;
    const tus = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const hedef = e.target as Element | null;
      const icinde = !hedef || hedef === document.body || hedef === document.documentElement || (kok.current?.contains(hedef) ?? false) || (hedef.closest?.(".bst-katman") ?? null) !== null;
      if (!icinde) return;
      e.preventDefault();
      e.stopPropagation();
      if (menuAcik) menuKapat();
      else setKaynakGoster(false);
    };
    document.addEventListener("keydown", tus, true);
    return () => document.removeEventListener("keydown", tus, true);
    // `menuKapat` only sets state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuAcik, kaynakGoster]);

  /** The typed slash word leaves the text when a line is chosen (the rest of the text stays as typed). */
  function slashiTemizle() {
    if (!anahtar) return;
    const yeni = komutuCikar(p.yazi, anahtar.bas, anahtar.son);
    p.onYazi(yeni);
    const konum = Math.min(anahtar.bas, yeni.length);
    setImlec(konum);
    requestAnimationFrame(() => { kutu.current?.focus(); kutu.current?.setSelectionRange(konum, konum); });
  }

  /** Arrows and Enter in a level below the main list; true when the key is dealt with. Nothing is marked until an arrow is used. */
  function altTus(e: KeyboardEvent<HTMLElement>): boolean {
    if (!kaynakAcik || seviye === "ana") return false;
    const n = altSecenekler.length;
    if (n > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const yon = e.key === "ArrowDown" ? 1 : -1;
      setOdakIndeks((i) => (i < 0 ? (yon > 0 ? 0 : n - 1) : (i + yon + n) % n));
      return true;
    }
    if (!enterMi(e) || e.shiftKey) return false;
    const secilen = altSecenekler[odakIndeks];
    // the choice is still open and nothing is marked: Enter sends nothing
    if (!secilen && !secimBekliyor) return false;
    e.preventDefault();
    secilen?.calistir();
    return true;
  }

  function tus(e: KeyboardEvent<HTMLElement>) {
    if (altTus(e)) return;
    if (sablonAcik) {
      const n = sablonListesi.length;
      if (n > 0 && e.key === "ArrowDown") { e.preventDefault(); setOdakIndeks((i) => (i + 1) % n); return; }
      if (n > 0 && e.key === "ArrowUp") { e.preventDefault(); setOdakIndeks((i) => (i - 1 + n) % n); return; }
      if (n > 0 && (enterMi(e) || (e.key === "Tab" && !e.nativeEvent.isComposing)) && !e.shiftKey) { e.preventDefault(); sablonSec(sablonListesi[Math.min(odakIndeks, n - 1)]?.id ?? null); return; }
      // while the templates are being read, or there are none, Enter sends nothing
      if (enterMi(e) && !e.shiftKey) { e.preventDefault(); return; }
    }
    if (slashAcik && seviye === "ana" && anaOgeler.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setOdakIndeks((i) => (i + 1) % anaOgeler.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setOdakIndeks((i) => (i - 1 + anaOgeler.length) % anaOgeler.length); return; }
      if (enterMi(e) || (e.key === "Tab" && !e.nativeEvent.isComposing)) { e.preventDefault(); anaOgeler[Math.min(odakIndeks, anaOgeler.length - 1)]?.calistir(); return; }
    }
    if (e.key === "Escape" && menuAcik) { e.preventDefault(); setSustu(true); setKaynakAcik(false); setSeviye("ana"); return; }
    // Enter sends, Shift+Enter starts a new line; an Enter that only finishes composing a letter is left alone
    if (!enterMi(e) || e.shiftKey) return;
    e.preventDefault();
    if (p.gonderilebilir) p.gonder();
  }

  function yapistir(e: ClipboardEvent<HTMLTextAreaElement>) {
    const dosyalar = Array.from(e.clipboardData.files);
    if (dosyalar.length === 0 || !p.ek.acik) return;
    e.preventDefault();
    void p.ek.al(dosyalar);
  }

  /**
   * The tasks, the most relevant first. A typed "/" lists them under the sources (at most five, then "Diğer görevler"); "＋" holds only
   * what is attached, the office's templates and the one line "Görevler", which opens them all (2.31).
   */
  const isKomutlari = kullanilabilir.filter((k) => k.kimlik !== "model" && k.kimlik !== "maskele" && k.kimlik !== "yeni");
  const onde = oncelikSirasi(p.siralama ?? []).flatMap((o) => { const k = isKomutlari.find((x) => x.kimlik === o.is); return k ? [{ k, neden: o.neden }] : []; });
  // writing a paper is always among the first lines
  const kalan = isKomutlari.filter((k) => !onde.some((o) => o.k.kimlik === k.kimlik)).sort((a, b) => Number(b.kimlik === "dilekce") - Number(a.kimlik === "dilekce"));
  const gorevler = [...onde, ...kalan.map((k) => ({ k, neden: "" })), ...kullanilabilir.filter((k) => !isKomutlari.includes(k)).map((k) => ({ k, neden: "" }))];
  const gorunenGorev = dahaFazla ? gorevler : gorevler.slice(0, 5);
  function menuKapat() {
    setKaynakAcik(false);
    setDahaFazla(false);
    setSeviye("ana");
    setSablonSorgu("");
    setSustu(true);
    requestAnimationFrame(() => kutu.current?.focus());
  }
  function gorevSec(k: Komut) {
    const yazilanKomut = !kaynakAcik;
    slashiTemizle();
    setSustu(false);
    if (k.kimlik === "model" || k.kimlik === "maskele" || k.kimlik === "yeni") { p.onAyarKomutu(k.kimlik); menuKapat(); return; }
    p.onIs(k.kimlik);
    // a task with choices of its own goes on one level down; the list closes after the last choice
    // a paper is always asked the one thing, however the job was chosen
    const ust = !yazilanKomut && seviye === "gorevler" ? "gorevler" : "ana";
    if (k.kimlik === "dilekce") { setKaynakAcik(true); setGorevUstu(ust); setSeviye("baslangic"); return; }
    if (!yazilanKomut && k.kimlik === "rapor") { setGorevUstu(ust); setSeviye("rapor"); return; }
    menuKapat();
  }
  function degistir() {
    p.yaz.onElle();
    setKaynakAcik(true);
    setGorevUstu("gorevler");
    setSeviye(p.is === "dilekce" ? "baslangic" : p.is === "rapor" ? "rapor" : "gorevler");
  }
  /** "＋" › "Ofis şablonları": the writing job, with the template chosen straight away. */
  function sablonlaraGit() {
    p.onIs("dilekce");
    p.yaz.sablondanAc(true);
    setGorevUstu("ana");
    setSablonUstu("ana");
    setSeviye("sablon");
  }
  const geri = (hedef: "ana" | "gorevler" | "baslangic") => (
    <button type="button" role="menuitem" className="btn ghost bst-oge bst-geri" onClick={() => setSeviye(hedef)}><span>‹ Geri</span></button>
  );
  const altSatirlar = () => altSecenekler.map((o, i) => (
    <button key={o.anahtar} type="button" role="menuitem" data-secili={i === odakIndeks ? "true" : "false"} className={`btn ghost bst-oge${i === odakIndeks ? " on" : ""}`} aria-current={o.secili ? "true" : undefined} onClick={o.calistir} onMouseEnter={() => setOdakIndeks(i)}>
      <span>{o.ad}</span>{o.secili ? <span className="bst-oge-alt">seçili</span> : o.sag ? <span className="bst-oge-alt">{o.sag}</span> : null}
    </button>
  ));
  const m = p.kaynakMenusu;
  type Oge = { anahtar: string; ad: string; sag: string; tur: "kaynak" | "gorev" | "daha" | "alt"; calistir: () => void };
  const kaynakGit = (f: () => void) => () => { slashiTemizle(); setKaynakAcik(false); setSeviye("ana"); f(); };
  const kaynakOgeleri: Oge[] = filtre !== "" ? [] : [
    ...(m.dosyadanSec ? [{ anahtar: "k-dosya", ad: m.dosyadanSecAd ?? "Dosyadan seç", sag: "", tur: "kaynak" as const, calistir: kaynakGit(m.dosyadanSec) }] : []),
    ...(m.bilgisayardanEkle ? [{ anahtar: "k-bilgisayar", ad: "Bilgisayardan ekle", sag: "", tur: "kaynak" as const, calistir: kaynakGit(() => girdi.current?.click()) }] : []),
    ...(m.ictihatEkle ? [{ anahtar: "k-ictihat", ad: "İçtihat ekle", sag: "", tur: "kaynak" as const, calistir: kaynakGit(m.ictihatEkle) }] : []),
  ];
  const gorevOgeleri: Oge[] = (filtre !== "" ? komutSuz(kullanilabilir, filtre).map((k) => ({ k, neden: "" })) : gorunenGorev).map(({ k, neden }) => ({ anahtar: k.kimlik, ad: k.baslik, sag: neden || `/${k.ad}`, tur: "gorev" as const, calistir: () => gorevSec(k) }));
  const dahaOgesi: Oge[] = filtre === "" && !dahaFazla && gorevler.length > 5 ? [{ anahtar: "daha", ad: "Diğer görevler ›", sag: "", tur: "daha", calistir: () => setDahaFazla(true) }] : [];
  const artiOgeleri: Oge[] = [
    ...(kullanilabilir.some((k) => k.kimlik === "dilekce") ? [{ anahtar: "sablonlar", ad: "Ofis şablonları ›", sag: "", tur: "alt" as const, calistir: sablonlaraGit }] : []),
    ...(gorevler.length > 0 ? [{ anahtar: "gorevler", ad: "Görevler ›", sag: "", tur: "alt" as const, calistir: () => setSeviye("gorevler") }] : []),
  ];
  const anaOgeler: Oge[] = kaynakAcik ? [...kaynakOgeleri, ...artiOgeleri] : [...kaynakOgeleri, ...gorevOgeleri, ...dahaOgesi];
  const ilkGorev = Math.max(0, anaOgeler.findIndex((o) => o.tur === "gorev"));
  // below the main list nothing is marked until an arrow is used; a search marks its first match
  const altSeviyede = kaynakAcik && seviye !== "ana";
  useEffect(() => { setOdakIndeks(sablonAcik ? 0 : altSeviyede ? (sablonSorgu.trim() ? 0 : -1) : ilkGorev); }, [filtre, menuAcik, seviye, dahaFazla, ilkGorev, sablonAcik, altSeviyede, sablonSorgu]);
  useEffect(() => { if (seviye !== "sablon") setSablonSorgu(""); }, [seviye]);
  function sablonSec(id: string | null) {
    p.yaz.onSablon(id);
    menuKapat();
  }
  const aranan = sablonSorgu.trim().toLocaleLowerCase("tr");
  const suzulenSablonlar = aranan ? sablonListesi.filter((s) => p.yaz.sablonAdi(s.ad).toLocaleLowerCase("tr").includes(aranan)) : sablonListesi;
  type Alt = { anahtar: string; ad: string; sag?: string; secili?: boolean; calistir: () => void };
  const altSecenekler: Alt[] = seviye === "gorevler" ? gorevler.map(({ k, neden }) => ({ anahtar: k.kimlik, ad: k.baslik, sag: neden || `/${k.ad}`, calistir: () => gorevSec(k) })) : seviye === "baslangic" ? [
    { anahtar: "sablonsuz", ad: "Şablonsuz", calistir: () => { p.yaz.sablondanAc(false); p.yaz.onSablon(null); menuKapat(); } },
    { anahtar: "sablonla", ad: "Şablonla", calistir: () => { p.yaz.sablondanAc(true); setSablonUstu("baslangic"); setSeviye("sablon"); } },
  ] : seviye === "sablon" ? suzulenSablonlar.map((s) => ({ anahtar: s.id, ad: p.yaz.sablonAdi(s.ad), calistir: () => sablonSec(s.id) }))
    : seviye === "rapor" ? p.raporlar.map((r) => ({ anahtar: r, ad: r, secili: p.rapor === r, calistir: () => { p.onRapor(r); menuKapat(); } }))
    : [];
  const sablonYok = p.yaz.sablon.durum === "yukleniyor" ? <BekleSatiri sinif="small muted bst-not-satir" metin="Şablonlar okunuyor…" />
    : p.yaz.sablon.durum === "yok" || p.yaz.sablon.liste.length === 0 ? <p className="small muted bst-not-satir" role="status">Ofis şablonu bulunamadı. Ayarlar › Ofis’ten şablon klasörünü bağlayın.</p>
    : null;

  return (
    <div className="bst-kok" ref={kok}>
      {p.baglam ? <div className="bst-baglam">{p.baglam}</div> : null}
      {p.oneri}
      <div className={`bst-kutu${p.gonderiliyor ? " bst-bekle" : ""}`} ref={setKutuKok}>
        {p.panel ? (
          <div className="bst-panel">
            {p.panel}
            <button type="button" className="btn ghost sm bst-panel-kapat" onClick={p.onPanelKapat}>Tamam</button>
          </div>
        ) : null}
        {p.is !== "sor" || p.satir.sayiMetni !== null || p.cipler.length > 0 || p.ek.ekler.length > 0 ? (
          <div className="bst-satir">
            <span className="bst-satir-ad">{p.satir.parcalar.join(" · ")}</span>
            {p.satir.sayiMetni !== null || p.cipler.length > 0 || p.ek.ekler.length > 0 ? (
              <button type="button" className="btn link" aria-expanded={kaynakGoster} onClick={() => setKaynakGoster(!kaynakGoster)}>{p.satir.sayiMetni ?? "Kaynaklar"}</button>
            ) : null}
            {p.is !== "sor" ? <button type="button" className="btn link" disabled={p.gonderiliyor} onClick={degistir}>Değiştir</button> : null}
            {p.is !== "sor" ? <button type="button" className="as2-x" aria-label={`Görevi kaldır: ${isAdi(p.is)}`} disabled={p.gonderiliyor} onClick={() => p.onIs("sor")}>×</button> : null}
          </div>
        ) : null}
        {p.satir.altNot && !kaynakGoster ? <p className="bst-satir-alt">{p.satir.altNot}</p> : null}
        {kaynakGoster ? (
          <div className="bst-kaynaklar">
            {p.satir.belgePaneli}
            {p.cipler.length > 0 || p.ek.ekler.length > 0 ? (
              <div className="bst-cipler">
                {p.cipler.map((c) => (
                  <span key={c.anahtar} className="chip">{c.ad}<button type="button" className="as2-x" aria-label={c.kaldirEtiketi} onClick={c.kaldir}>×</button></span>
                ))}
                {p.ek.ekler.map((e) => (
                  <span key={e.ad} className="chip"><span>{e.ad}</span><button type="button" className="as2-x" aria-label={`Eki kaldır: ${e.ad}`} onClick={() => p.ek.kaldir(e.ad)}>×</button></span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {p.ek.hatalar.length > 0 ? <p className="err small" role="alert">{p.ek.hatalar.join(" ")}</p> : null}
        <textarea
          ref={kutu}
          id={p.kutuId}
          className="textarea bst-yazi"
          aria-label={p.etiket}
          rows={2}
          placeholder={p.kapali && !p.gonderiliyor ? "Bu açılışta soru gitmez" : yerTutucu(p.is)}
          value={p.yazi}
          disabled={p.kapali}
          onChange={(e) => { p.onYazi(e.target.value); setImlec(e.target.selectionStart); setSustu(false); if (kaynakAcik) { setKaynakAcik(false); setSeviye("ana"); } }}
          onSelect={(e) => setImlec(e.currentTarget.selectionStart)}
          onKeyDown={tus}
          onPaste={yapistir}
        />
        {menuAcik ? (
          <GorevKatmani ankraj={kutuKok} adi={sablonAcik ? "Ofis şablonları" : "Kaynak ekle"} odakSira={odakIndeks} yazarak={sablonAcik || secimBekliyor || (slashAcik && !kaynakAcik)}>
            {sablonAcik ? (
              <>
                <p className="small muted bst-not-satir">Ofis şablonları</p>
                {sablonYok ?? sablonListesi.map((s, i) => (
                  <button key={s.id} type="button" role="menuitem" data-secili={i === odakIndeks ? "true" : "false"} className={`btn ghost bst-oge${i === odakIndeks ? " on" : ""}`} onClick={() => sablonSec(s.id)} onMouseEnter={() => setOdakIndeks(i)}><span>{p.yaz.sablonAdi(s.ad)}</span></button>
                ))}
              </>
            ) : seviye === "gorevler" ? (
              <>
                {geri("ana")}
                <hr className="bst-ayrac" />
                {altSatirlar()}
              </>
            ) : seviye === "baslangic" ? (
              <>
                {geri(gorevUstu)}
                <hr className="bst-ayrac" />
                {altSatirlar()}
              </>
            ) : seviye === "sablon" ? (
              <>
                {geri(sablonUstu)}
                {/* the list swallows presses so the box keeps its caret; the search box takes its own */}
                {sablonYok === null && sablonListesi.length > 5 ? (
                  <input type="search" className="input bst-sablon-ara" aria-label="Şablon ara" placeholder="Şablon ara" value={sablonSorgu} onChange={(e) => setSablonSorgu(e.target.value)} onKeyDown={(e) => { altTus(e); }} onMouseDown={(e) => e.stopPropagation()} />
                ) : null}
                <hr className="bst-ayrac" />
                {sablonYok ?? (suzulenSablonlar.length === 0 ? <p className="small muted bst-not-satir" role="status">Bu aramada şablon yok.</p> : altSatirlar())}
              </>
            ) : seviye === "rapor" ? (
              <>
                {geri(gorevUstu)}
                <hr className="bst-ayrac" />
                {altSatirlar()}
              </>
            ) : (
              anaOgeler.map((o, i) => {
                const secili = slashAcik && !kaynakAcik && i === odakIndeks;
                return (
                  <Fragment key={o.anahtar}>
                    {o.tur !== "kaynak" && anaOgeler[i - 1]?.tur === "kaynak" ? <hr className="bst-ayrac" /> : null}
                    <button type="button" role="menuitem" data-secili={secili ? "true" : "false"} className={`btn ghost bst-oge${secili ? " on" : ""}`} onClick={o.calistir} onMouseEnter={() => setOdakIndeks(i)}>
                      <span>{o.ad}</span>{o.sag ? <span className="bst-oge-alt">{o.sag}</span> : null}
                    </button>
                  </Fragment>
                );
              })
            )}
          </GorevKatmani>
        ) : null}
        <input ref={girdi} type="file" multiple hidden accept=".docx,.udf,.pdf,.txt" aria-label="Bilgisayardan belge ekle" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void p.ek.al(l); }} />
        <div className="bst-denetim" role="group" aria-label="Yazma denetimleri">
          <button type="button" className="btn ghost icon bst-dugme" aria-label="Kaynak ekle" aria-haspopup="menu" aria-expanded={kaynakAcik} disabled={p.kapali || (!m.dosyadanSec && !m.bilgisayardanEkle && !m.ictihatEkle && gorevler.length === 0)} onClick={() => { setSustu(true); setSeviye("ana"); setKaynakAcik(!kaynakAcik); }}><Ikon ad="plus" /></button>
          {p.web ? (
            <button type="button" className="btn ghost sm bst-web" aria-label="Web’de ara" aria-pressed={p.web.acik} disabled={p.kapali} onClick={() => p.web?.degistir(!p.web.acik)}><Ikon ad="globe" sm />Web’de ara</button>
          ) : null}
          <span className="bst-ihtiyac" role="status">
            {p.eksik ? (
              <>
                <span>{p.eksik.metin}</span>
                {p.eksik.eylem ? <button type="button" className="btn ghost sm bst-eylem" onClick={p.eksik.eylem.calistir}>{p.eksik.eylem.ad}</button> : null}
              </>
            ) : p.not && !sablonAcik && !secimBekliyor ? <span className="bst-not">{p.not}</span> : null}
          </span>
          <button type="button" className="btn icon send" aria-label="Gönder" disabled={!p.gonderilebilir || sablonAcik || secimBekliyor} onClick={p.gonder}><Ikon ad="send" /></button>
        </div>
      </div>
      {p.gizlilik ? (
        <p className="bst-gizlilik">
          <span className="bst-kilit" aria-hidden="true"><Ikon ad="lock" sm /></span>
          {p.gizlilik}
          {p.gizlilikAyrinti ? <> <button type="button" className="btn link" aria-expanded={ayrintiAcik} onClick={() => setAyrintiAcik(!ayrintiAcik)}>Ayrıntı</button></> : null}
          {ayrintiAcik && p.gizlilikAyrinti ? <span className="bst-gizlilik-ayrinti"> {p.gizlilikAyrinti}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

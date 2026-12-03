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
  /** The quiet suggestion of another job for what is typed; pressing sets the chip. */
  niyet?: { etiket: string; sec: () => void } | undefined;
  /** The ONE line of a chosen task (19-AS-02): its parts, the count of what will be read, and what the lawyer may untick. */
  satir: { parcalar: readonly string[]; belgeSayisi: number; /** The words of the count button, when something is read or can be unticked. */ sayiMetni: string | null; belgePaneli: ReactNode };
  /** The levels of "Dilekçe ya da belge yaz" inside the ＋ list: kind, then blank or template, then the template. */
  yaz: { turler: readonly { id: string; ad: string }[]; tur: string; onTur: (t: string) => void; sablondanAc: (b: boolean) => void; sablon: { durum: "yukleniyor" | "hazir" | "yok"; liste: readonly { id: string; ad: string }[] }; onSablon: (id: string | null) => void; sablonAdi: (ad: string) => string };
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
  // the level of the ＋ list: the main list, or one step of a task's own choices (kind → start → template; report kind)
  const [seviye, setSeviye] = useState<"ana" | "tur" | "baslangic" | "sablon" | "rapor">("ana");
  const [kaynakGoster, setKaynakGoster] = useState(false);
  const [ayrintiAcik, setAyrintiAcik] = useState(false);

  const anahtar = !sustu ? komutAra(p.yazi, Math.min(imlec, p.yazi.length)) : null;
  const sorgu = anahtar?.sorgu ?? "";
  const kullanilabilir = KOMUTLAR.filter((k) => p.komutlar.includes(k.kimlik));
  // ONE list for both ways of opening: ＋, or a typed "/" at the start of a word (more letters filter its tasks)
  const slashAcik = anahtar !== null && !p.kapali && (sorgu === "" || komutSuz(kullanilabilir, sorgu).length > 0);
  const menuAcik = kaynakAcik || slashAcik;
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

  function tus(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (slashAcik && seviye === "ana" && anaOgeler.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setOdakIndeks((i) => (i + 1) % anaOgeler.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setOdakIndeks((i) => (i - 1 + anaOgeler.length) % anaOgeler.length); return; }
      if ((e.key === "Enter" || e.key === "Tab") && !e.nativeEvent.isComposing) { e.preventDefault(); anaOgeler[Math.min(odakIndeks, anaOgeler.length - 1)]?.calistir(); return; }
    }
    if (e.key === "Escape" && menuAcik) { e.preventDefault(); setSustu(true); setKaynakAcik(false); setSeviye("ana"); return; }
    // Enter sends, Shift+Enter starts a new line; an Enter that only finishes composing a letter is left alone
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (p.gonderilebilir) p.gonder();
  }

  function yapistir(e: ClipboardEvent<HTMLTextAreaElement>) {
    const dosyalar = Array.from(e.clipboardData.files);
    if (dosyalar.length === 0 || !p.ek.acik) return;
    e.preventDefault();
    void p.ek.al(dosyalar);
  }

  /** The ONE list of the ＋ button: sources first, then the tasks, the most relevant first (at most five, then "Diğer görevler"). */
  const isKomutlari = kullanilabilir.filter((k) => k.kimlik !== "model" && k.kimlik !== "maskele" && k.kimlik !== "yeni");
  const onde = oncelikSirasi(p.siralama ?? []).flatMap((o) => { const k = isKomutlari.find((x) => x.kimlik === o.is); return k ? [{ k, neden: o.neden }] : []; });
  const gorevler = [...onde, ...isKomutlari.filter((k) => !onde.some((o) => o.k.kimlik === k.kimlik)).map((k) => ({ k, neden: "" })), ...kullanilabilir.filter((k) => !isKomutlari.includes(k)).map((k) => ({ k, neden: "" }))];
  const gorunenGorev = dahaFazla ? gorevler : gorevler.slice(0, 5);
  function menuKapat() {
    setKaynakAcik(false);
    setDahaFazla(false);
    setSeviye("ana");
    setSustu(true);
    requestAnimationFrame(() => kutu.current?.focus());
  }
  function gorevSec(k: Komut) {
    // a typed command only sets the job (its kind / template are chosen later with "Değiştir"); the ＋ list goes one level down
    const yazilanKomut = !kaynakAcik;
    slashiTemizle();
    setSustu(false);
    if (k.kimlik === "model" || k.kimlik === "maskele" || k.kimlik === "yeni") { p.onAyarKomutu(k.kimlik); menuKapat(); return; }
    p.onIs(k.kimlik);
    // a task with choices of its own goes on one level down; the list closes after the last choice
    if (!yazilanKomut && k.kimlik === "dilekce") { setSeviye("tur"); return; }
    if (!yazilanKomut && k.kimlik === "rapor") { setSeviye("rapor"); return; }
    menuKapat();
  }
  function degistir() {
    setKaynakAcik(true);
    setSeviye(p.is === "dilekce" ? "tur" : p.is === "rapor" ? "rapor" : "ana");
  }
  const geri = (hedef: "ana" | "tur" | "baslangic") => (
    <button type="button" role="menuitem" className="btn ghost bst-oge bst-geri" onClick={() => setSeviye(hedef)}><span>‹ Geri</span></button>
  );
  const seviyeSatiri = (ad: string, calistir: () => void, secili = false) => (
    <button key={ad} type="button" role="menuitem" className="btn ghost bst-oge" aria-current={secili ? "true" : undefined} onClick={calistir}><span>{ad}</span>{secili ? <span className="bst-oge-alt">seçili</span> : null}</button>
  );

  const m = p.kaynakMenusu;
  type Oge = { anahtar: string; ad: string; sag: string; tur: "kaynak" | "gorev" | "daha"; calistir: () => void };
  const kaynakGit = (f: () => void) => () => { slashiTemizle(); setKaynakAcik(false); setSeviye("ana"); f(); };
  const kaynakOgeleri: Oge[] = filtre !== "" ? [] : [
    ...(m.dosyadanSec ? [{ anahtar: "k-dosya", ad: m.dosyadanSecAd ?? "Dosyadan seç", sag: "", tur: "kaynak" as const, calistir: kaynakGit(m.dosyadanSec) }] : []),
    ...(m.bilgisayardanEkle ? [{ anahtar: "k-bilgisayar", ad: "Bilgisayardan ekle", sag: "", tur: "kaynak" as const, calistir: kaynakGit(() => girdi.current?.click()) }] : []),
    ...(m.ictihatEkle ? [{ anahtar: "k-ictihat", ad: "İçtihat ekle", sag: "", tur: "kaynak" as const, calistir: kaynakGit(m.ictihatEkle) }] : []),
  ];
  const gorevOgeleri: Oge[] = (filtre !== "" ? komutSuz(kullanilabilir, filtre).map((k) => ({ k, neden: "" })) : gorunenGorev).map(({ k, neden }) => ({ anahtar: k.kimlik, ad: k.baslik, sag: neden || `/${k.ad}`, tur: "gorev" as const, calistir: () => gorevSec(k) }));
  const dahaOgesi: Oge[] = filtre === "" && !dahaFazla && gorevler.length > 5 ? [{ anahtar: "daha", ad: "Diğer görevler ›", sag: "", tur: "daha", calistir: () => setDahaFazla(true) }] : [];
  const anaOgeler: Oge[] = [...kaynakOgeleri, ...gorevOgeleri, ...dahaOgesi];
  const ilkGorev = Math.max(0, anaOgeler.findIndex((o) => o.tur === "gorev"));
  useEffect(() => { setOdakIndeks(ilkGorev); }, [filtre, menuAcik, seviye, dahaFazla, ilkGorev]);

  return (
    <div className="bst-kok" ref={kok}>
      {p.baglam ? <div className="bst-baglam">{p.baglam}</div> : null}
      {p.oneri}
      {p.niyet ? <button type="button" className="btn ghost sm bst-niyet" onClick={p.niyet.sec}>Öneri: {p.niyet.etiket} olarak çalıştır</button> : null}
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
          <GorevKatmani ankraj={kutuKok} adi="Kaynak ekle" odakSira={odakIndeks} yazarak={slashAcik && !kaynakAcik}>
            {seviye === "tur" ? (
              <>
                {geri("ana")}
                <hr className="bst-ayrac" />
                {seviyeSatiri("Tür belirtmeyin", () => { p.yaz.onTur(""); setSeviye("baslangic"); }, p.yaz.tur === "")}
                {p.yaz.turler.map((t) => seviyeSatiri(t.ad, () => { p.yaz.onTur(t.id); setSeviye("baslangic"); }, p.yaz.tur === t.id))}
              </>
            ) : seviye === "baslangic" ? (
              <>
                {geri("tur")}
                <hr className="bst-ayrac" />
                {seviyeSatiri("Boş başla", () => { p.yaz.sablondanAc(false); p.yaz.onSablon(null); menuKapat(); })}
                {seviyeSatiri("Şablondan başla", () => { p.yaz.sablondanAc(true); setSeviye("sablon"); })}
              </>
            ) : seviye === "sablon" ? (
              <>
                {geri("baslangic")}
                <hr className="bst-ayrac" />
                {p.yaz.sablon.durum === "yukleniyor" ? <p className="small muted bst-not-satir">Şablonlar okunuyor…</p>
                  : p.yaz.sablon.durum === "yok" || p.yaz.sablon.liste.length === 0 ? <p className="small muted bst-not-satir" role="status">Ofis şablonu bulunamadı. Ayarlar › Ofis’ten şablon klasörünü bağlayın.</p>
                  : p.yaz.sablon.liste.map((s) => seviyeSatiri(p.yaz.sablonAdi(s.ad), () => { p.yaz.onSablon(s.id); menuKapat(); }))}
              </>
            ) : seviye === "rapor" ? (
              <>
                {geri("ana")}
                <hr className="bst-ayrac" />
                {p.raporlar.map((r) => seviyeSatiri(r, () => { p.onRapor(r); menuKapat(); }, p.rapor === r))}
              </>
            ) : (
              anaOgeler.map((o, i) => {
                const secili = slashAcik && !kaynakAcik && i === odakIndeks;
                return (
                  <Fragment key={o.anahtar}>
                    {o.tur === "gorev" && i > 0 && anaOgeler[i - 1]?.tur === "kaynak" ? <hr className="bst-ayrac" /> : null}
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
            ) : p.not ? <span className="bst-not">{p.not}</span> : null}
          </span>
          <button type="button" className="btn icon send" aria-label="Gönder" disabled={!p.gonderilebilir} onClick={p.gonder}><Ikon ad="send" /></button>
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
